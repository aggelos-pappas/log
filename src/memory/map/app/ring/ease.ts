const bezier = (x1: number, y1: number, x2: number, y2: number) => (progress: number): number => {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  let low = 0;
  let high = 1;
  let at = progress;
  for (let step = 0; step < 24; step++) {
    at = (low + high) / 2;
    const x = 3 * (1 - at) * (1 - at) * at * x1 + 3 * (1 - at) * at * at * x2 + at * at * at;
    if (x < progress) low = at;
    else high = at;
  }
  return 3 * (1 - at) * (1 - at) * at * y1 + 3 * (1 - at) * at * at * y2 + at * at * at;
};

export const easeOut = bezier(0.23, 1, 0.32, 1);
export const easeInOut = bezier(0.65, 0, 0.35, 1);
export const between = (now: number, from: number, to: number): number => Math.max(0, Math.min(1, (now - from) / (to - from)));
export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
