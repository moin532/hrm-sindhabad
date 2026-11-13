import {
  analyticsThresholdMet,
  campaignAllowedTransition,
  canRedeem,
  normalizePrivacyMode,
  notificationDedupeKey,
  pointsBalance,
  responseEmployeeId,
  responseRate,
  suppressSmallGroup,
  surveyAllowedTransition,
  wouldGoNegative,
} from './engagement-rules';

describe('engagement-rules', () => {
  it('forces anonymous responses to null employeeId', () => {
    expect(responseEmployeeId('ANONYMOUS', 'emp-1')).toBeNull();
    expect(responseEmployeeId('CONFIDENTIAL', 'emp-1')).toBe('emp-1');
    expect(responseEmployeeId('IDENTIFIED', 'emp-1')).toBe('emp-1');
  });

  it('normalizes privacy modes', () => {
    expect(normalizePrivacyMode('anonymous')).toBe('ANONYMOUS');
    expect(normalizePrivacyMode('CONFIDENTIAL')).toBe('CONFIDENTIAL');
    expect(normalizePrivacyMode('weird')).toBe('ANONYMOUS');
  });

  it('enforces analytics thresholds', () => {
    expect(analyticsThresholdMet(4, 5)).toBe(false);
    expect(analyticsThresholdMet(5, 5)).toBe(true);
    expect(suppressSmallGroup(3, 5)).toBe(true);
  });

  it('computes response rate and ledger balance', () => {
    expect(responseRate(3, 10)).toBe(30);
    expect(responseRate(0, 0)).toBe(0);
    expect(pointsBalance([10, 5, -3])).toBe(12);
    expect(canRedeem(10, 10)).toBe(true);
    expect(canRedeem(9, 10)).toBe(false);
    expect(wouldGoNegative(5, 6)).toBe(true);
  });

  it('allows forward lifecycle transitions', () => {
    expect(campaignAllowedTransition('DRAFT', 'ACTIVE')).toBe(true);
    expect(campaignAllowedTransition('ACTIVE', 'DRAFT')).toBe(false);
    expect(surveyAllowedTransition('ACTIVE', 'CLOSED')).toBe(true);
    expect(surveyAllowedTransition('ARCHIVED', 'DRAFT')).toBe(false);
  });

  it('builds notification dedupe keys', () => {
    expect(notificationDedupeKey('survey-invite', 's1', 'e1')).toBe(
      'eng:survey-invite:s1:e1',
    );
  });
});
