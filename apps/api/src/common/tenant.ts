import { ForbiddenException } from '@nestjs/common';
import { AuthUser } from './decorators/current-user.decorator';

export function requireCompanyId(user: AuthUser): string {
  if (!user.companyId) {
    throw new ForbiddenException('Active company context required');
  }
  return user.companyId;
}

export function assertPermission(user: AuthUser, code: string) {
  if (!user.permissions.includes(code)) {
    throw new ForbiddenException(`Missing permission: ${code}`);
  }
}

export function hasAnyPermission(user: AuthUser, codes: string[]) {
  return codes.some((c) => user.permissions.includes(c));
}

export function assertAnyPermission(user: AuthUser, codes: string[]) {
  if (!hasAnyPermission(user, codes)) {
    throw new ForbiddenException(`Missing permission: ${codes.join(' | ')}`);
  }
}
