import { DEFAULT_CORNER_SMOOTHING, resolveCornerSmoothingExponent } from "@liquid-dom/core/corners";

export function cornerExponentOf(width: number, height: number, radius: number): number {
  const fits = radius > 0 ? Math.max(Math.min(width, height) / 2 / radius - 1, 0) : 0;
  return resolveCornerSmoothingExponent(Math.min(DEFAULT_CORNER_SMOOTHING, fits));
}

export const cornerShapeOf = (width: number, height: number, radius: number): string => `superellipse(${Math.log2(cornerExponentOf(width, height, radius)).toFixed(3)})`;
