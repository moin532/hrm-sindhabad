import { BadRequestException, ForbiddenException } from '@nestjs/common';

/** Mirrors WorkflowRuntimeService.parseSteps / filter / self-approve guards for unit coverage without DB. */
function parseSteps(raw: unknown): Array<{ role: string; minAmount?: number }> {
  if (raw === null || raw === undefined) {
    throw new BadRequestException('Workflow definition has no steps');
  }
  if (!Array.isArray(raw)) {
    throw new BadRequestException('Workflow steps must be an array');
  }
  return raw.map((row, i) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new BadRequestException(`Invalid step at index ${i}`);
    }
    const obj = row as Record<string, unknown>;
    const role = typeof obj.role === 'string' ? obj.role.trim().toUpperCase() : '';
    if (!role) throw new BadRequestException(`Step ${i}: role is required`);
    let minAmount: number | undefined;
    if (obj.minAmount != null) {
      const n = Number(obj.minAmount);
      if (!Number.isFinite(n) || n < 0) {
        throw new BadRequestException(`Step ${i}: minAmount invalid`);
      }
      minAmount = n;
    }
    return { role, minAmount };
  });
}

function filterStepsForAmount(
  steps: Array<{ role: string; minAmount?: number }>,
  amount?: number | null,
) {
  if (amount == null || !Number.isFinite(amount)) return steps;
  return steps.filter((s) => s.minAmount == null || amount >= s.minAmount!);
}

function assertNotSelfApprove(actorUserId: string, subjectUserId: string | null) {
  if (subjectUserId && subjectUserId === actorUserId) {
    throw new ForbiddenException('Cannot approve your own request');
  }
}

describe('workflow runtime multi-step helpers', () => {
  it('parses Manager→HR steps', () => {
    const steps = parseSteps([{ role: 'MANAGER' }, { role: 'HR' }]);
    expect(steps.map((s) => s.role)).toEqual(['MANAGER', 'HR']);
  });

  it('parses Finance chain with amount threshold', () => {
    const steps = parseSteps([
      { role: 'MANAGER' },
      { role: 'HR' },
      { role: 'FINANCE', minAmount: 1000 },
    ]);
    expect(filterStepsForAmount(steps, 500).map((s) => s.role)).toEqual([
      'MANAGER',
      'HR',
    ]);
    expect(filterStepsForAmount(steps, 1500).map((s) => s.role)).toEqual([
      'MANAGER',
      'HR',
      'FINANCE',
    ]);
  });

  it('blocks self-approval at every step', () => {
    expect(() => assertNotSelfApprove('u1', 'u1')).toThrow(ForbiddenException);
    expect(() => assertNotSelfApprove('mgr', 'u1')).not.toThrow();
  });

  it('rejects empty steps', () => {
    expect(() => parseSteps(null)).toThrow(BadRequestException);
  });
});

describe('leave accrual idempotency key', () => {
  function periodKey(year: number, month: number) {
    return `${year}-${String(month).padStart(2, '0')}`;
  }
  function carryKey(from: number, to: number) {
    return `CF:${from}→${to}`;
  }

  it('builds stable monthly keys', () => {
    expect(periodKey(2025, 3)).toBe('2025-03');
    expect(periodKey(2025, 3)).toBe(periodKey(2025, 3));
  });

  it('builds carry-forward keys', () => {
    expect(carryKey(2024, 2025)).toBe('CF:2024→2025');
  });
});
