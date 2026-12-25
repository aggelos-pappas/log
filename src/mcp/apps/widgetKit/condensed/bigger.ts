import type { Condensed } from "./index.ts";
import { CONDENSED_MOST_HEIGHT } from "./types.ts";

type Mode = "inline" | "fullscreen" | "pip";

interface HostApp {
  getHostContext: () => { displayMode?: string; availableDisplayModes?: string[] } | undefined;
  requestDisplayMode: (asked: { mode: Mode }) => Promise<unknown>;
}

export interface BiggerView {
  ask: () => void;
  askIfTall: () => void;
  leave: () => void;
  settle: () => void;
}

export function biggerView(app: HostApp, card: Condensed): BiggerView {
  let was = false;
  let owed = false;
  const away = (): boolean => !["inline", undefined].includes(app.getHostContext()?.displayMode);
  const request = (mode: Mode): void => void app.requestDisplayMode({ mode }).catch(() => undefined);

  function ask(): void {
    if (!away() && app.getHostContext()?.availableDisplayModes?.includes("fullscreen")) request("fullscreen");
  }

  return {
    ask,
    askIfTall: () => {
      if (document.documentElement.scrollHeight > CONDENSED_MOST_HEIGHT) ask();
    },
    leave: () => {
      if (away()) request("inline");
    },
    settle: () => {
      const now = away();
      if (now && !was) owed = card.small();
      if (!now && was) {
        owed = false;
        card.fold(true);
      }
      was = now;
      if (!owed || !card.ready()) return;
      owed = false;
      card.open();
    },
  };
}
