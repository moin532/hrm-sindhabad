/** Pure helpers for Wave 13 engagement privacy + points ledger */

export type PrivacyMode = 'ANONYMOUS' | 'CONFIDENTIAL' | 'IDENTIFIED';

export function normalizePrivacyMode(raw: string | null | undefined): PrivacyMode {
  const v = String(raw ?? 'ANONYMOUS').toUpperCase();
  if (v === 'CONFIDENTIAL' || v === 'IDENTIFIED') return v;
  return 'ANONYMOUS';
}

/** Anonymous responses must never persist employeeId alongside answers */
export function responseEmployeeId(
  privacyMode: PrivacyMode,
  employeeId: string,
): string | null {
  return privacyMode === 'ANONYMOUS' ? null : employeeId;
}

export function analyticsThresholdMet(
  responseCount: number,
  minResponses: number,
): boolean {
  return responseCount >= Math.max(1, minResponses);
}

export function responseRate(completed: number, invited: number): number {
  if (invited <= 0) return 0;
  return Math.round((completed / invited) * 100);
}

/** Balance derived from immutable ledger deltas */
export function pointsBalance(deltas: number[]): number {
  return deltas.reduce((a, b) => a + b, 0);
}

export function canRedeem(balance: number, cost: number): boolean {
  return cost >= 0 && balance >= cost;
}

export function wouldGoNegative(balance: number, debit: number): boolean {
  return balance - Math.abs(debit) < 0;
}

/** Small-group suppression for department splits */
export function suppressSmallGroup(n: number, minN: number): boolean {
  return n < Math.max(1, minN);
}

export function campaignAllowedTransition(
  from: string,
  to: string,
): boolean {
  const order = ['DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'ARCHIVED'];
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a < 0 || b < 0) return false;
  return b >= a;
}

export function surveyAllowedTransition(from: string, to: string): boolean {
  const order = [
    'DRAFT',
    'SCHEDULED',
    'ACTIVE',
    'CLOSED',
    'ANALYZED',
    'ARCHIVED',
  ];
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a < 0 || b < 0) return false;
  return b >= a;
}

export function notificationDedupeKey(
  kind: string,
  ...parts: string[]
): string {
  return ['eng', kind, ...parts].join(':');
}
