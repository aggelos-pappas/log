import { getState, putState } from "../../storage/state/index.ts";
import { DESKTOP_LOOKS, DESKTOP_PLACES, DESKTOP_SCOPE, type DesktopSettings } from "./types.ts";

const first: DesktopSettings = { place: "topRight", look: "system", sound: true, volume: 0.6, atLogin: false, muted: [] };

export function settingsFrom(given: unknown, held: DesktopSettings = first): DesktopSettings {
  const asked = (given && typeof given === "object" ? given : {}) as Partial<Record<keyof DesktopSettings, unknown>>;
  const volume = typeof asked.volume === "number" && Number.isFinite(asked.volume) ? Math.min(1, Math.max(0, asked.volume)) : held.volume;
  return {
    place: DESKTOP_PLACES.find((place) => place === asked.place) ?? held.place,
    look: DESKTOP_LOOKS.find((look) => look === asked.look) ?? held.look,
    sound: typeof asked.sound === "boolean" ? asked.sound : held.sound,
    volume,
    atLogin: typeof asked.atLogin === "boolean" ? asked.atLogin : held.atLogin,
    muted: Array.isArray(asked.muted) ? [...new Set(asked.muted.filter((chat): chat is string => typeof chat === "string" && chat.length > 0))].slice(0, 200) : held.muted,
  };
}

export function readSettings(): DesktopSettings {
  return settingsFrom(getState<DesktopSettings>(DESKTOP_SCOPE, "settings")?.body);
}

export function saveSettings(given: unknown): DesktopSettings {
  const next = settingsFrom(given, readSettings());
  putState(DESKTOP_SCOPE, "settings", next);
  return next;
}
