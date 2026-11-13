import { ForbiddenException } from '@nestjs/common';
import { assertPermission, requireCompanyId } from './tenant';
import type { AuthUser } from './decorators/current-user.decorator';

function user(partial: Partial<AuthUser>): AuthUser {
  return {
    userId: 'u1',
    email: 'admin@hr360.local',
    companyId: 'company-master-key',
    permissions: ['employees.read', 'payroll.read'],
    membershipIds: ['m1'],
    ...partial,
  };
}

describe('tenant guards', () => {
  it('requireCompanyId returns active company', () => {
    expect(requireCompanyId(user({ companyId: 'c-sindabad' }))).toBe('c-sindabad');
  });

  it('requireCompanyId rejects missing company context', () => {
    expect(() => requireCompanyId(user({ companyId: null as unknown as string }))).toThrow(
      ForbiddenException,
    );
    expect(() => requireCompanyId(user({ companyId: undefined as unknown as string }))).toThrow(
      ForbiddenException,
    );
  });

  it('assertPermission allows granted codes', () => {
    expect(() => assertPermission(user({}), 'employees.read')).not.toThrow();
  });

  it('assertPermission blocks missing codes (no privilege escalation)', () => {
    expect(() =>
      assertPermission(user({ permissions: ['employees.read'] }), 'payroll.lock'),
    ).toThrow(ForbiddenException);
  });
});

describe('multi-company isolation contract', () => {
  it('Master Key membership must not imply Sindabad companyId', () => {
    const masterKeyHr = user({
      companyId: 'master-key-id',
      permissions: ['employees.read'],
    });
    expect(requireCompanyId(masterKeyHr)).toBe('master-key-id');
    expect(requireCompanyId(masterKeyHr)).not.toBe('sindabad-id');
  });
});
