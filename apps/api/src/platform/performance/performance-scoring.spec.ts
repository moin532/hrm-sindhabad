import {
  clampScore,
  goalProgressFromKeyResults,
  keyResultProgress,
  ratingLabel,
  weightedOverall,
} from './performance-scoring';

describe('performance-scoring', () => {
  it('computes weighted overall', () => {
    const score = weightedOverall({
      self: 4,
      manager: 3,
      peer: 5,
      hr: 4,
      weights: { self: 0.2, manager: 0.5, peer: 0.2, hr: 0.1 },
    });
    // 0.8 + 1.5 + 1.0 + 0.4 = 3.7
    expect(score).toBe(3.7);
  });

  it('maps rating labels', () => {
    expect(ratingLabel(4.6)).toBe('EXCEPTIONAL');
    expect(ratingLabel(3.0)).toBe('MEETS');
    expect(ratingLabel(1.2)).toBe('NEEDS_IMPROVEMENT');
  });

  it('aggregates key result progress', () => {
    expect(keyResultProgress(50, 100)).toBe(50);
    expect(
      goalProgressFromKeyResults([
        { progress: 100, weight: 1 },
        { progress: 50, weight: 1 },
      ]),
    ).toBe(75);
  });

  it('clamps scores', () => {
    expect(clampScore(9)).toBe(5);
    expect(clampScore(0)).toBe(1);
  });
});
