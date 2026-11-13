import { WorkforceService } from './workforce.service';

describe('WorkforceService', () => {
  it('exposes clock, timesheet, planning, and device import', () => {
    expect(typeof WorkforceService.prototype.clock).toBe('function');
    expect(typeof WorkforceService.prototype.upsertTimesheet).toBe('function');
    expect(typeof WorkforceService.prototype.upsertPlan).toBe('function');
    expect(typeof WorkforceService.prototype.importDeviceEvents).toBe('function');
    expect(typeof WorkforceService.prototype.dashboard).toBe('function');
    expect(typeof WorkforceService.prototype.createOvertime).toBe('function');
  });
});
