import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';

type JwtPayload = {
  sub: string;
  email: string;
  companyId?: string | null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: {
            role: { include: { permissions: { include: { permission: true } } } },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid session');
    }

    const headerCompany = req.header('x-company-id');
    const requestedCompanyId = headerCompany || payload.companyId || null;
    const membership = requestedCompanyId
      ? user.memberships.find((m) => m.companyId === requestedCompanyId)
      : user.memberships.find((m) => m.isDefault) ?? user.memberships[0];

    if (requestedCompanyId && !membership) {
      throw new UnauthorizedException('No access to requested company');
    }

    const permissions =
      membership?.role.permissions.map((rp) => rp.permission.code) ?? [];

    return {
      userId: user.id,
      email: user.email,
      companyId: membership?.companyId ?? null,
      permissions,
      membershipIds: user.memberships.map((m) => m.companyId),
    };
  }
}
