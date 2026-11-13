/** Pure scoring helpers for Wave 11 performance reviews */

export function clampScore(n: number, min = 1, max = 5) {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
}

export function weightedOverall(parts: {
  self?: number | null;
  manager?: number | null;
  peer?: number | null;
  hr?: number | null;
  weights?: { self: number; manager: number; peer: number; hr: number };
}) {
  const w = parts.weights ?? { self: 0.2, manager: 0.5, peer: 0.2, hr: 0.1 };
  let totalW = 0;
  let sum = 0;
  const add = (score: number | null | undefined, weight: number) => {
    if (score == null || !Number.isFinite(score)) return;
    sum += score * weight;
    totalW += weight;
  };
  add(parts.self, w.self);
  add(parts.manager, w.manager);
  add(parts.peer, w.peer);
  add(parts.hr, w.hr);
  if (totalW === 0) return null;
  return clampScore(sum / totalW);
}

export function ratingLabel(score: number | null | undefined) {
  if (score == null) return null;
  if (score >= 4.5) return 'EXCEPTIONAL';
  if (score >= 3.5) return 'EXCEEDS';
  if (score >= 2.5) return 'MEETS';
  if (score >= 1.5) return 'PARTIAL';
  return 'NEEDS_IMPROVEMENT';
}

export function keyResultProgress(current: number, target: number) {
  if (!target) return 0;
  return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
}

export function goalProgressFromKeyResults(
  krs: Array<{ progress: number; weight: number }>,
) {
  if (!krs.length) return 0;
  const tw = krs.reduce((s, k) => s + (k.weight || 1), 0) || 1;
  return Math.round(
    krs.reduce((s, k) => s + k.progress * (k.weight || 1), 0) / tw,
  );
}
