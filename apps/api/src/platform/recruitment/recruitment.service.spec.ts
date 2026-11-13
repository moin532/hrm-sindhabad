import { RecruitmentService } from './recruitment.service';

describe('RecruitmentService', () => {
  it('exposes hire conversion and offer transitions', () => {
    expect(typeof RecruitmentService.prototype.convertToEmployee).toBe(
      'function',
    );
    expect(typeof RecruitmentService.prototype.transitionOffer).toBe('function');
    expect(typeof RecruitmentService.prototype.confirmEmployee).toBe('function');
    expect(typeof RecruitmentService.prototype.pipeline).toBe('function');
  });
});
