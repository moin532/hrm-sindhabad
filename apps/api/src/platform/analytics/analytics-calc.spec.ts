import {
  attritionRate,
  classifyAttendanceStatus,
  filterAllowedFields,
  growthRate,
  linearForecast,
  safeRate,
} from './analytics-calc';

describe('analytics-calc', () => {
  it('computes rates safely', () => {
    expect(safeRate(1, 0)).toBeNull();
    expect(attritionRate(2, 20)).toBe(10);
    expect(growthRate(110, 100)).toBe(10);
  });

  it('forecasts with uncertainty labels', () => {
    const f = linearForecast([10, 12, 14, 16], 2);
    expect(f.method).toBe('LINEAR_LEAST_SQUARES');
    expect(f.projected.length).toBe(2);
    expect(f.confidence).toBe('LOW');
    expect(linearForecast([1], 3).projected).toEqual([]);
  });

  it('filters sensitive payroll fields without permission', () => {
    const r = filterAllowedFields('PAYROLL', ['gross', 'net'], ['dashboard.read']);
    expect(r.allowed).toEqual([]);
    expect(r.denied).toContain('gross');
    const ok = filterAllowedFields('PAYROLL', ['gross'], ['payroll.read']);
    expect(ok.allowed).toEqual(['gross']);
  });

  it('classifies attendance statuses for analytics', () => {
    expect(classifyAttendanceStatus('PRESENT').present).toBe(true);
    expect(classifyAttendanceStatus('LATE').present).toBe(true);
    expect(classifyAttendanceStatus('LATE').late).toBe(true);
    expect(classifyAttendanceStatus('REMOTE').present).toBe(true);
    expect(classifyAttendanceStatus('ABSENT').absent).toBe(true);
    expect(classifyAttendanceStatus('ON_LEAVE').leave).toBe(true);
    expect(classifyAttendanceStatus('SICK_LEAVE').leave).toBe(true);
  });
});
