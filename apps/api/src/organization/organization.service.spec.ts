import { OrganizationService } from './organization.service';

describe('OrganizationService helpers', () => {
  it('exposes structure method', () => {
    expect(typeof OrganizationService.prototype.structure).toBe('function');
    expect(typeof OrganizationService.prototype.createTransfer).toBe('function');
    expect(typeof OrganizationService.prototype.decideTransfer).toBe('function');
  });
});
