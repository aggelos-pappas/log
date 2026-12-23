import { api, hosted } from "../api.ts";
import type { NotificationScreen } from "../screens/types.ts";

export const liveCss = `.liveCards{position:fixed;right:24px;bottom:24px;z-index:4;display:flex;flex-direction:column-reverse;align-items:flex-end;gap:16px;pointer-events:none}
.liveCards .glassCard{pointer-events:auto;cursor:pointer}
@media (max-width:640px){.liveCards{right:8px;bottom:80px}}`;

export interface LiveDeps {
  draw: (screen: NotificationScreen) => Promise<HTMLElement>;
  add: (card: HTMLElement, parent: HTMLElement) => HTMLElement;
  drop: (slot: HTMLElement) => void;
  zoom: (slot: HTMLElement) => void;
}

const nearMs = 4000;
const hostedMs = 9000;
const staysMs = 16_000;
const mostShown = 2;

export function mountLive({ draw, add, drop, zoom }: LiveDeps) {
  const room = Object.assign(document.createElement("div"), { className: "liveCards" });
  room.setAttribute("role", "status");
  document.body.append(room);
  const shown = new Map<string, { slot: HTMLElement; leaves: number }>();
  let since = "";
  let timer = 0;
  let stopped = false;

  const remove = (id: string) => {
    const one = shown.get(id);
    if (!one) return;
    shown.delete(id);
    window.clearTimeout(one.leaves);
    drop(one.slot);
    one.slot.remove();
  };

  const leaveLater = (id: string): number => window.setTimeout(() => {
    const one = shown.get(id);
    if (!one) return;
    if (one.slot.contains(document.activeElement) || document.querySelector(`[data-live="${CSS.escape(id)}"]:is(:hover,:focus-within)`)) one.leaves = leaveLater(id);
    else remove(id);
  }, staysMs);

  const show = async (screen: NotificationScreen) => {
    const id = screen.example?.id;
    if (!id || shown.has(id)) return;
    showCard(id, await draw(screen));
  };

  const look = async () => {
    if (document.visibilityState === "visible") {
      try {
        const { now, screens } = await api<{ now: string; screens: NotificationScreen[] }>(`/api/live${since ? `?since=${encodeURIComponent(since)}` : ""}`);
        if (!since) since = now;
        for (const screen of screens) {
          await show(screen);
          if ((screen.example?.at ?? "") > since) since = screen.example!.at!;
        }
      } catch {
        since ||= new Date().toISOString();
      }
    }
    if (!stopped) timer = window.setTimeout(() => void look(), hosted() ? hostedMs : nearMs);
  };
  void look();

  const showCard = (id: string, card: HTMLElement): void => {
    if (stopped || shown.has(id)) return;
    card.dataset.live = id;
    while (shown.size >= mostShown) remove(shown.keys().next().value!);
    const slot = add(card, room);
    zoom(slot);
    shown.set(id, { slot, leaves: leaveLater(id) });
  };

  return {
    show,
    showCard,
    drop: remove,
    busy: () => shown.size > 0,
    remove: () => {
      stopped = true;
      window.clearTimeout(timer);
      for (const id of [...shown.keys()]) remove(id);
      room.remove();
    },
  };
}
