import { BadRequestException } from '@nestjs/common';
import { assertTransition, SERVICE_TRANSITIONS } from './service-lifecycle';

describe('service lifecycle', () => {
  it('allows draft to submitted', () => {
    expect(() => assertTransition('DRAFT', 'SUBMITTED')).not.toThrow();
  });

  it('rejects completed to approved', () => {
    expect(() => assertTransition('COMPLETED', 'APPROVED')).toThrow(
      BadRequestException,
    );
  });

  it('defines transitions for every status', () => {
    const statuses = Object.keys(SERVICE_TRANSITIONS);
    expect(statuses.length).toBeGreaterThanOrEqual(15);
  });
});
