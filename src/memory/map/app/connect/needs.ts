import { api } from "../api.ts";
import { CONNECT_NEEDS_PATH } from "./types.ts";
import type { ConnectNeed } from "./types.ts";

const everyMs = 60_000;

export function watchNeeds(found: (needs: ConnectNeed[]) => void) {
  let timer = 0;
  let stopped = false;
  const look = async (): Promise<void> => {
    window.clearTimeout(timer);
    if (document.visibilityState === "visible") {
      const answer = await api<{ needs: ConnectNeed[] }>(CONNECT_NEEDS_PATH).catch(() => null);
      if (answer && !stopped) found(answer.needs);
    }
    if (!stopped) timer = window.setTimeout(() => void look(), everyMs);
  };
  void look();
  return {
    again: () => void look(),
    remove: () => {
      stopped = true;
      window.clearTimeout(timer);
    },
  };
}
