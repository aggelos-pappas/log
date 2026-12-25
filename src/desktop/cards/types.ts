import type { NotificationScreen } from "../../memory/map/app/screens/types.ts";

export const DESKTOP_PLACES = ["topLeft", "topRight", "middle", "bottomLeft", "bottomRight"] as const;
export type DesktopPlace = (typeof DESKTOP_PLACES)[number];

export const DESKTOP_LOOKS = ["system", "light", "dark"] as const;
export type DesktopLook = (typeof DESKTOP_LOOKS)[number];

export interface DesktopSettings {
  place: DesktopPlace;
  look: DesktopLook;
  sound: boolean;
  volume: number;
  atLogin: boolean;
  muted: string[];
}

export interface DesktopCard {
  key: string;
  screen: NotificationScreen;
  onlyIfShown?: boolean;
}

export interface DesktopRun {
  pid: number;
  appPid: number;
  startedAt: string;
}

export const DESKTOP_SCOPE = "desktopCards";

export type DesktopSaid =
  | { say: "ready"; url: string; place: DesktopPlace; atLogin: boolean }
  | { say: "solid"; boxes: [number, number, number, number][]; held: boolean }
  | { say: "place"; place: DesktopPlace }
  | { say: "login"; on: boolean }
  | { say: "open"; addresses: string[] }
  | { say: "quit" };
