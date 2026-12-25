import { PLATFORM_BRANDS, type PlatformBrand } from "../../../../memory/map/app/platformBrands.ts";
import type { CondensedBadge, CondensedFace } from "../../widgetKit/condensed/types.ts";

export const brandOf = (platform: string): PlatformBrand | undefined => PLATFORM_BRANDS.find((one) => one.platform === platform);

export function appIcon(platform: string): CondensedBadge | null {
  const brand = brandOf(platform);
  return brand ? { background: brand.background, viewBox: brand.icon.viewBox, path: brand.icon.path } : null;
}

export function appFace(platform: string): CondensedFace | null {
  const app = appIcon(platform);
  return app ? { app } : null;
}

const wordOf = (value: unknown): string => (typeof value === "string" ? value.toLowerCase() : "");

export function platformAsked(given: Record<string, unknown>): PlatformBrand | null {
  const listed = [given.from, given.cards].flatMap((list) => (Array.isArray(list) ? (list as unknown[]) : []));
  const named = [given, ...listed].map((one) => wordOf((one as { platform?: unknown } | null)?.platform)).filter(Boolean);
  const chat = wordOf(given.chat).split(":")[0] ?? "";
  const only = new Set(named.length ? named : [chat]);
  return only.size === 1 ? (brandOf([...only][0]!) ?? null) : null;
}
