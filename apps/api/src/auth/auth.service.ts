import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../common/mail.service';

@Injectable()
export class AuthService {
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
   * Always returns the same shape (anti-enumeration). Sends reset email when user exists.
   */
  async forgotPassword(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullNameEn: true, isActive: true },
    });

    if (user?.isActive) {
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
        'If an account exists for that email, a password reset link has been sent.',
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

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { passwordHash },
    });
    await this.prisma.session.deleteMany({ where: { userId: payload.sub } });

    return { ok: true, message: 'Password updated. You can sign in now.' };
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
