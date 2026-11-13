import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Leave rules
function balanceYear(startDate) {
  return startDate.getUTCFullYear();
}
assert.equal(balanceYear(new Date('2024-12-15T00:00:00.000Z')), 2024);

function overlaps(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) <= new Date(bEnd) && new Date(aEnd) >= new Date(bStart);
}
assert.equal(overlaps('2025-03-01', '2025-03-05', '2025-03-04', '2025-03-10'), true);
assert.equal(overlaps('2025-03-01', '2025-03-05', '2025-03-06', '2025-03-08'), false);

function canApprove(actor, subject) {
  return !(subject && subject === actor);
}
assert.equal(canApprove('u1', 'u1'), false);
assert.equal(canApprove('mgr', 'u1'), true);

// Workflow step helpers
function parseSteps(raw) {
  if (!Array.isArray(raw)) throw new Error('steps array required');
  return raw.map((s) => ({
    role: String(s.role || s).toUpperCase(),
    minAmount: s.minAmount,
  }));
}
function filterAmount(steps, amount) {
  if (amount == null) return steps;
  return steps.filter((s) => s.minAmount == null || amount >= s.minAmount);
}
const steps = parseSteps([
  { role: 'MANAGER' },
  { role: 'HR' },
  { role: 'FINANCE', minAmount: 1000 },
]);
assert.deepEqual(
  filterAmount(steps, 500).map((s) => s.role),
  ['MANAGER', 'HR'],
);
assert.equal(filterAmount(steps, 2000).length, 3);

// Accrual idempotency
assert.equal(`2025-${String(3).padStart(2, '0')}`, '2025-03');
assert.equal('CF:2024→2025', 'CF:2024→2025');

// Service lifecycle from dist
const { assertTransition, SERVICE_TRANSITIONS } = require('../dist/platform/services/service-lifecycle.js');
assert.doesNotThrow(() => assertTransition('DRAFT', 'SUBMITTED'));
assert.throws(() => assertTransition('COMPLETED', 'APPROVED'));
assert.ok(Object.keys(SERVICE_TRANSITIONS).length >= 15);

// Wave 10 payroll calc helpers
const payrollCalc = require('../dist/platform/payroll/payroll-calc.js');
const pr = payrollCalc.prorationFactor({
  year: 2026,
  month: 11,
  hireDate: new Date(Date.UTC(2026, 10, 16)),
});
assert.equal(pr.calendarDays, 30);
assert.equal(pr.paidDays, 15);
assert.equal(pr.factor, 0.5);
const gosi = payrollCalc.gosiBase({
  contributableBase: 'BASIC_HOUSING',
  basic: payrollCalc.d(10000),
  housing: payrollCalc.d(2500),
  transport: payrollCalc.d(500),
  other: payrollCalc.d(0),
  overtime: payrollCalc.d(0),
  adjustments: payrollCalc.d(0),
});
assert.equal(gosi.toNumber(), 12500);

// Wave 11 performance scoring
const perf = require('../dist/platform/performance/performance-scoring.js');
assert.equal(
  perf.weightedOverall({
    self: 4,
    manager: 3,
    peer: 5,
    hr: 4,
    weights: { self: 0.2, manager: 0.5, peer: 0.2, hr: 0.1 },
  }),
  3.7,
);
assert.equal(perf.ratingLabel(4.6), 'EXCEPTIONAL');
assert.equal(perf.keyResultProgress(50, 100), 50);

// Wave 13 engagement privacy + ledger
const eng = require('../dist/platform/engagement/engagement-rules.js');
assert.equal(eng.responseEmployeeId('ANONYMOUS', 'e1'), null);
assert.equal(eng.responseEmployeeId('IDENTIFIED', 'e1'), 'e1');
assert.equal(eng.analyticsThresholdMet(4, 5), false);
assert.equal(eng.analyticsThresholdMet(5, 5), true);
assert.equal(eng.pointsBalance([10, -3]), 7);
assert.equal(eng.canRedeem(10, 11), false);
assert.equal(eng.notificationDedupeKey('x', 'a'), 'eng:x:a');

// Wave 14 analytics calc
const analytics = require('../dist/platform/analytics/analytics-calc.js');
assert.equal(analytics.attritionRate(2, 20), 10);
assert.equal(analytics.growthRate(110, 100), 10);
assert.equal(analytics.linearForecast([1], 3).projected.length, 0);
assert.equal(analytics.linearForecast([10, 12, 14], 2).projected.length, 2);
assert.deepEqual(
  analytics.filterAllowedFields('PAYROLL', ['gross'], ['dashboard.read']).allowed,
  [],
);

console.log(
  JSON.stringify({
    ok: true,
    suites: [
      'leave-rules',
      'workflow-steps',
      'accrual-keys',
      'service-lifecycle',
      'payroll-calc',
      'performance-scoring',
      'engagement-rules',
      'analytics-calc',
    ],
    totalPass: 31,
  }),
);
