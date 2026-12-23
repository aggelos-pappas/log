export interface Pace {
  level: number;
  long: number;
  calm: number;
  wait: number;
}

export function nextLevel(level: number, long: number, calm: number, wait: number): number {
  if (long >= 5 && level < 3) return level + 1;
  if (calm >= wait && level > 0) return level - 1;
  return level;
}

export function nextLong(long: number, tenths: number): number {
  if (tenths > 2500) return long;
  if (tenths > 220) return long < 6 ? long + 1 : 6;
  return long > 0 ? long - 1 : 0;
}

export function nextCalm(calm: number, tenths: number): number {
  if (tenths > 220) return 0;
  return calm < 2400 ? calm + 1 : 2400;
}

export function nextWait(wait: number, before: number, after: number): number {
  if (after <= before) return wait;
  return wait >= 1200 ? 2400 : wait * 2;
}

export function buildsAnother(missing: number, built: number, spent: number, budget: number): boolean {
  if (built >= missing) return false;
  return built === 0 || spent < budget;
}

const densities = [2, 1.5, 1.25, 1] as const;

export const firstPace: Pace = { level: 0, long: 0, calm: 0, wait: 300 };

export function paced(pace: Pace, milliseconds: number): Pace {
  const tenths = Math.round(milliseconds * 10);
  const long = nextLong(pace.long, tenths);
  const calm = nextCalm(pace.calm, tenths);
  const level = nextLevel(pace.level, long, calm, pace.wait);
  if (level === pace.level) return { level, long, calm, wait: pace.wait };
  return { level, long: 0, calm: 0, wait: nextWait(pace.wait, pace.level, level) };
}

export const densityOf = (pace: Pace): number => Math.min(window.devicePixelRatio, densities[pace.level]);
