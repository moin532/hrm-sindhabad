import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../common/mail.service';

/** Tiny in-memory rate limiter (per process) for public sign-up endpoints. */
const RATE_HITS = new Map<string, number[]>();
function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (RATE_HITS.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    RATE_HITS.set(key, recent);
    return true;
  }
  recent.push(now);
  RATE_HITS.set(key, recent);
  return false;
}

const SIGNUP_EMPLOYEE_MODULES = ['self_service', 'dashboard', 'knowledge'];
const SIGNUP_EMPLOYEE_CODES = [
  'leave.read',
  'leave.create',
  'services.request.create',
  'services.request.read',
  'attendance.read',
];

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async login(email: string, password: string, companyId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: {
        memberships: {
          where: { status: 'ACTIVE', company: { isActive: true } },
          include: {
            company: true,
            role: { include: { permissions: { include: { permission: true } } } },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.emailVerificationRequired) {
      throw new ForbiddenException(
        'Please verify your email address first. Open the link we sent to your inbox.',
      );
    }

    const membership = this.resolveMembership(user.memberships, companyId);

    /** Terminated / suspended employees cannot sign in. */
    const linkedEmployee = await this.prisma.employee.findFirst({
      where: {
        userId: user.id,
        companyId: membership.companyId,
      },
      select: { id: true, status: true, deletedAt: true, employeeNumber: true },
    });
    if (
      linkedEmployee &&
      (linkedEmployee.deletedAt ||
        ['TERMINATED', 'SUSPENDED', 'ARCHIVED'].includes(linkedEmployee.status))
    ) {
      throw new UnauthorizedException(
        'This account is disabled — the employee is terminated or suspended and cannot log in',
      );
    }

    const tokens = await this.issueTokens(user.id, user.email, membership.companyId);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.prisma.auditEvent.create({
      data: {
        userId: user.id,
        companyId: membership.companyId,
        action: 'LOGIN',
        summary: `User ${user.email} signed in`,
        entityType: 'User',
        entityId: user.id,
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullNameEn: user.fullNameEn,
        fullNameAr: user.fullNameAr,
      },
      activeCompany: {
        id: membership.company.id,
        code: membership.company.code,
        nameEn: membership.company.nameEn,
        nameAr: membership.company.nameAr,
        logoUrl: membership.company.logoUrl,
      },
      companies: user.memberships.map((m) => ({
        id: m.company.id,
        code: m.company.code,
        nameEn: m.company.nameEn,
        nameAr: m.company.nameAr,
        role: m.role.code,
        isDefault: m.isDefault,
      })),
      permissions: membership.role.permissions.map((p) => p.permission.code),
    };
  }

  async switchCompany(userId: string, companyId: string) {
    const membership = await this.prisma.companyMembership.findUnique({
      where: { userId_companyId: { userId, companyId } },
      include: {
        company: true,
        role: { include: { permissions: { include: { permission: true } } } },
        user: true,
      },
    });

    if (!membership || membership.status !== 'ACTIVE' || !membership.company.isActive) {
      throw new BadRequestException('Not a member of this company');
    }

    const linkedEmployee = await this.prisma.employee.findFirst({
      where: { userId, companyId },
      select: { status: true, deletedAt: true },
    });
    if (
      linkedEmployee &&
      (linkedEmployee.deletedAt ||
        ['TERMINATED', 'SUSPENDED', 'ARCHIVED'].includes(linkedEmployee.status))
    ) {
      throw new BadRequestException(
        'This account is disabled for that company — employee is not active',
      );
    }

    const tokens = await this.issueTokens(
      membership.userId,
      membership.user.email,
      companyId,
    );

    await this.prisma.auditEvent.create({
      data: {
        userId,
        companyId,
        action: 'SWITCH_COMPANY',
        summary: `Switched active company to ${membership.company.code}`,
        entityType: 'Company',
        entityId: companyId,
      },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      activeCompany: {
        id: membership.company.id,
        code: membership.company.code,
        nameEn: membership.company.nameEn,
        nameAr: membership.company.nameAr,
        logoUrl: membership.company.logoUrl,
      },
      permissions: membership.role.permissions.map((p) => p.permission.code),
    };
  }

  /**
   * True when this user may receive login / password-reset emails.
   * Admins with no employee row are allowed; linked employees must be ACTIVE.
   */
  private async canReceiveAuthEmail(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true },
    });
    if (!user?.isActive) return false;

    const employees = await this.prisma.employee.findMany({
      where: { userId, deletedAt: null },
      select: { status: true, companyId: true },
    });
    // Platform / HR users with no employee profile may still reset.
    if (!employees.length) return true;

    // At least one ACTIVE employee link required (same spirit as login).
    return employees.some((e) => e.status === 'ACTIVE');
  }

  /**
   * Always returns the same shape (anti-enumeration).
   * Emails only when the account is active and the linked employee (if any) is ACTIVE.
   */
  async forgotPassword(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullNameEn: true, isActive: true },
    });

    if (user?.isActive && (await this.canReceiveAuthEmail(user.id))) {
      const secret = this.config.get<string>('JWT_ACCESS_SECRET')!;
      const token = await this.jwt.signAsync(
        { sub: user.id, email: user.email, purpose: 'password_reset' },
        { secret, expiresIn: '1h' },
      );
      const resetUrl = `${this.mail.appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
      void this.mail.sendPasswordReset({
        to: user.email,
        fullName: user.fullNameEn,
        resetUrl,
      });
    }

    return {
      ok: true,
      message:
        'If an active account exists for that email, a password reset link has been sent.',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }
    let payload: { sub?: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.get<string>('JWT_ACCESS_SECRET')!,
      });
    } catch {
      throw new BadRequestException('Invalid or expired reset link');
    }
    if (payload.purpose !== 'password_reset' || !payload.sub) {
      throw new BadRequestException('Invalid reset token');
    }

    if (!(await this.canReceiveAuthEmail(payload.sub))) {
      throw new BadRequestException(
        'This account is disabled — password reset is only available for active employees',
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { passwordHash },
    });
    await this.prisma.session.deleteMany({ where: { userId: payload.sub } });

    return { ok: true, message: 'Password updated. You can sign in now.' };
  }

  /* ── Self-service company sign-up ─────────────────────────────────── */

  private async sendVerificationEmail(
    user: { id: string; email: string; fullNameEn: string },
    companyName: string,
  ) {
    const secret = this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
    const token = await this.jwt.signAsync(
      { sub: user.id, email: user.email, purpose: 'email_verify' },
      { secret, expiresIn: '24h' },
    );
    const verifyUrl = `${this.mail.appUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    void this.mail
      .sendEmailVerification({
        to: user.email,
        fullName: user.fullNameEn,
        companyName,
        verifyUrl,
      })
      .then((r) => {
        if (!r.ok) this.logger.warn(`Verification email not sent to ${user.email}: ${r.error ?? 'unknown'}`);
      });
  }

  private async uniqueCompanyCode(companyName: string): Promise<string> {
    const base =
      companyName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '')
        .slice(0, 10) || 'CO';
    for (let i = 0; i < 8; i++) {
      const code = `${base}-${randomBytes(2).toString('hex').toUpperCase()}`;
      const exists = await this.prisma.company.findUnique({ where: { code }, select: { id: true } });
      if (!exists) return code;
    }
    throw new BadRequestException('Could not allocate a company code, please try again');
  }

  async signup(
    input: {
      companyName: string;
      companyNameAr?: string;
      fullName: string;
      email: string;
      password: string;
    },
    ip: string,
  ) {
    if (rateLimited(`signup:${ip}`, 5, 60 * 60 * 1000)) {
      throw new BadRequestException('Too many sign-up attempts from this network. Try again later.');
    }
    const email = input.email.toLowerCase().trim();
    const companyName = input.companyName.trim();
    if (companyName.length < 2) throw new BadRequestException('Company name is required');
    if (input.password.length < 8) throw new BadRequestException('Password must be at least 8 characters');

    const existing = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new BadRequestException('An account with this email already exists. Please sign in instead.');
    }

    const code = await this.uniqueCompanyCode(companyName);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const allPerms = await this.prisma.permission.findMany({ select: { id: true, code: true, module: true } });
    const employeePermIds = allPerms
      .filter((p) => SIGNUP_EMPLOYEE_MODULES.includes(p.module) || SIGNUP_EMPLOYEE_CODES.includes(p.code))
      .map((p) => p.id);

    const created = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          code,
          nameEn: companyName,
          nameAr: input.companyNameAr?.trim() || companyName,
          tradeNameEn: companyName,
          tradeNameAr: input.companyNameAr?.trim() || companyName,
          email,
          isActive: true,
        },
      });

      const adminRole = await tx.role.create({
        data: {
          companyId: company.id,
          code: 'ADMIN',
          nameEn: 'Administrator',
          nameAr: 'مدير النظام',
          description: 'Full access to this company.',
          isSystem: true,
        },
      });
      await tx.rolePermission.createMany({
        data: allPerms.map((p) => ({ roleId: adminRole.id, permissionId: p.id })),
        skipDuplicates: true,
      });

      const employeeRole = await tx.role.create({
        data: {
          companyId: company.id,
          code: 'EMPLOYEE',
          nameEn: 'Employee',
          nameAr: 'موظف',
          description: 'Self-service access only.',
          isSystem: true,
        },
      });
      await tx.rolePermission.createMany({
        data: employeePermIds.map((permissionId) => ({ roleId: employeeRole.id, permissionId })),
        skipDuplicates: true,
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullNameEn: input.fullName.trim(),
          emailVerificationRequired: true,
        },
      });

      await tx.companyMembership.create({
        data: {
          userId: user.id,
          companyId: company.id,
          roleId: adminRole.id,
          isDefault: true,
          status: 'ACTIVE',
        },
      });

      await tx.auditEvent.create({
        data: {
          userId: user.id,
          companyId: company.id,
          action: 'CREATE',
          entityType: 'Company',
          entityId: company.id,
          summary: `Company ${companyName} (${code}) created via self sign-up by ${email}`,
        },
      });

      return { user, company };
    });

    await this.sendVerificationEmail(
      { id: created.user.id, email, fullNameEn: created.user.fullNameEn },
      created.company.nameEn,
    );

    return {
      ok: true,
      email,
      companyCode: created.company.code,
      message: 'Your company account is created. Check your inbox and confirm your email to sign in.',
    };
  }

  async verifyEmail(token: string) {
    let payload: { sub?: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new BadRequestException('This verification link is invalid or has expired. Request a new one.');
    }
    if (payload.purpose !== 'email_verify' || !payload.sub) {
      throw new BadRequestException('Invalid verification link');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, emailVerificationRequired: true },
    });
    if (!user) throw new BadRequestException('Invalid verification link');
    if (!user.emailVerificationRequired) {
      return { ok: true, alreadyVerified: true, message: 'Your email is already confirmed. You can sign in.' };
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerificationRequired: false },
    });
    return { ok: true, alreadyVerified: false, message: 'Email confirmed. You can sign in now.' };
  }

  async resendVerification(emailRaw: string, ip: string) {
    const email = emailRaw.toLowerCase().trim();
    const generic = {
      ok: true,
      message: 'If an unconfirmed account exists for that email, a new link has been sent.',
    };
    if (rateLimited(`resend:${ip}`, 10, 60 * 60 * 1000) || rateLimited(`resend-email:${email}`, 3, 60 * 60 * 1000)) {
      return generic;
    }
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullNameEn: true, emailVerificationRequired: true, isActive: true },
    });
    if (user?.isActive && user.emailVerificationRequired) {
      const membership = await this.prisma.companyMembership.findFirst({
        where: { userId: user.id },
        include: { company: { select: { nameEn: true } } },
      });
      await this.sendVerificationEmail(user, membership?.company.nameEn ?? 'Electi HR');
    }
    return generic;
  }

  async me(userId: string, companyId: string | null) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'ACTIVE', company: { isActive: true } },
          include: {
            company: true,
            role: { include: { permissions: { include: { permission: true } } } },
          },
        },
      },
    });

    const membership = this.resolveMembership(user.memberships, companyId ?? undefined);

    return {
      id: user.id,
      email: user.email,
      fullNameEn: user.fullNameEn,
      fullNameAr: user.fullNameAr,
      activeCompany: {
        id: membership.company.id,
        code: membership.company.code,
        nameEn: membership.company.nameEn,
        nameAr: membership.company.nameAr,
        logoUrl: membership.company.logoUrl,
      },
      companies: user.memberships.map((m) => ({
        id: m.company.id,
        code: m.company.code,
        nameEn: m.company.nameEn,
        nameAr: m.company.nameAr,
        role: m.role.code,
        isDefault: m.isDefault,
      })),
      permissions: membership.role.permissions.map((p) => p.permission.code),
    };
  }

  private resolveMembership<
    T extends {
      companyId: string;
      isDefault: boolean;
      company: unknown;
      role: unknown;
    },
  >(memberships: T[], companyId?: string): T {
    if (!memberships.length) {
      throw new UnauthorizedException('User has no company memberships');
    }
    if (companyId) {
      const match = memberships.find((m) => m.companyId === companyId);
      if (!match) {
        throw new UnauthorizedException('No access to requested company');
      }
      return match;
    }
    return memberships.find((m) => m.isDefault) ?? memberships[0];
  }

  async refresh(refreshToken: string) {
    const refreshTokenHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');
    const session = await this.prisma.session.findFirst({
      where: {
        refreshTokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          include: {
            memberships: {
              where: { status: 'ACTIVE', company: { isActive: true } },
              include: {
                company: true,
                role: {
                  include: { permissions: { include: { permission: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!session || !session.user.isActive) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Rotate: revoke old session
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const membership = this.resolveMembership(
      session.user.memberships,
      session.activeCompanyId ?? undefined,
    );
    const tokens = await this.issueTokens(
      session.user.id,
      session.user.email,
      membership.companyId,
    );

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: session.user.id,
        email: session.user.email,
        fullNameEn: session.user.fullNameEn,
        fullNameAr: session.user.fullNameAr,
      },
      activeCompany: {
        id: membership.company.id,
        code: membership.company.code,
        nameEn: membership.company.nameEn,
        nameAr: membership.company.nameAr,
        logoUrl: membership.company.logoUrl,
      },
      companies: session.user.memberships.map((m) => ({
        id: m.company.id,
        code: m.company.code,
        nameEn: m.company.nameEn,
        nameAr: m.company.nameAr,
        role: m.role.code,
        isDefault: m.isDefault,
      })),
      permissions: membership.role.permissions.map((p) => p.permission.code),
    };
  }

  private async issueTokens(
    userId: string,
    email: string,
    companyId: string | null,
  ) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email, companyId },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: (this.config.get<string>('JWT_ACCESS_TTL') ?? '15m') as `${number}m`,
      },
    );

    const refreshRaw = randomBytes(48).toString('hex');
    const refreshTokenHash = createHash('sha256').update(refreshRaw).digest('hex');
    const ttlDays = 7;
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash,
        activeCompanyId: companyId,
        expiresAt,
      },
    });

    return { accessToken, refreshToken: refreshRaw };
  }
}
