import { codeSource } from "./codes.ts";
import type { KnownName } from "./types.ts";

export const known = new Map<string, KnownName | null>();

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const steps: readonly [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
const timeStyles: Readonly<Record<string, Intl.DateTimeFormatOptions>> = {
  t: { timeStyle: "short" },
  T: { timeStyle: "medium" },
  d: { dateStyle: "short" },
  D: { dateStyle: "long" },
  f: { dateStyle: "long", timeStyle: "short" },
  F: { dateStyle: "full", timeStyle: "short" },
};

export function timeText(seconds: number, style: string): string {
  const at = new Date(seconds * 1000);
  if (Number.isNaN(at.getTime())) return "a time";
  if (style !== "R") return new Intl.DateTimeFormat("en", timeStyles[style] ?? timeStyles.f).format(at);
  const away = seconds - Date.now() / 1000;
  const [unit, size] = steps.find(([, one]) => Math.abs(away) >= one) ?? steps[steps.length - 1]!;
  return relative.format(Math.round(away / size), unit);
}

export function plainWords(text: string): string {
  return text.replace(new RegExp(codeSource, "g"), (...found) => {
    const groups = found[found.length - 1] as Record<string, string | undefined>;
    if (groups.mark) return `${groups.mark === "#" ? "#" : "@"}${groups.label || known.get(groups.id!)?.label || (groups.mark === "#" ? "channel" : "someone")}`;
    if (groups.emoji) return `:${groups.emoji}:`;
    if (groups.when) return timeText(Number(groups.when), groups.style ?? "f");
    return groups.command ? `/${groups.command}` : "";
  });
}
