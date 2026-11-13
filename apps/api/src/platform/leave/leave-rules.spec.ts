describe('leave balance year helper', () => {
  function balanceYear(startDate: Date) {
    return startDate.getUTCFullYear();
  }

  it('uses leave start date year, not always current year', () => {
    expect(balanceYear(new Date('2024-12-15T00:00:00.000Z'))).toBe(2024);
    expect(balanceYear(new Date('2025-01-02T00:00:00.000Z'))).toBe(2025);
  });
});

describe('leave overlap window', () => {
  function overlaps(
    aStart: string,
    aEnd: string,
    bStart: string,
    bEnd: string,
  ) {
    const as = new Date(aStart);
    const ae = new Date(aEnd);
    const bs = new Date(bStart);
    const be = new Date(bEnd);
    return as <= be && ae >= bs;
  }

  it('detects overlapping ranges', () => {
    expect(overlaps('2025-03-01', '2025-03-05', '2025-03-04', '2025-03-10')).toBe(
      true,
    );
  });

  it('allows adjacent non-overlapping ranges', () => {
    expect(overlaps('2025-03-01', '2025-03-05', '2025-03-06', '2025-03-08')).toBe(
      false,
    );
  });
});

describe('self-approve guard', () => {
  function canApprove(actorUserId: string, subjectUserId: string | null) {
    if (subjectUserId && subjectUserId === actorUserId) return false;
    return true;
  }

  it('blocks self approval', () => {
    expect(canApprove('u1', 'u1')).toBe(false);
  });

  it('allows manager approval', () => {
    expect(canApprove('mgr', 'u1')).toBe(true);
  });
});
