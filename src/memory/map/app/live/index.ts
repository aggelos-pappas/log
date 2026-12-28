import { api, hosted } from "../api.ts";
import type { NotificationScreen } from "../screens/types.ts";
import { deckPlace, heldMost } from "./deck.ts";

const linesShown = 4;
export const liveCss = `.liveCards{position:fixed;right:24px;bottom:24px;z-index:4;pointer-events:none}
.liveCards>.cardSlot{position:absolute;right:0;bottom:0}
[data-live]{pointer-events:auto;cursor:pointer}
[data-live].talkCard .talkLine:nth-last-child(n+${linesShown + 1}){display:none}
[data-live].talkCard .talkLine:nth-last-child(${linesShown}) .personSpeakerPicture{visibility:visible}
[data-live]>*{transition:opacity .2s ease}
[data-live][data-behind]{overflow:hidden}
[data-live][data-behind]>*{opacity:0;pointer-events:none}
[data-live][data-unseen]{pointer-events:none}
@media (max-width:640px){.liveCards{right:12px;bottom:80px}}
@media (prefers-reduced-motion:reduce){[data-live]>*{transition:none}}`;

export interface LiveDrawn {
  key: string;
  card: HTMLElement;
}

export interface LivePose {
  depth: number;
  zoom: number;
  opacity: number;
}

export interface LiveDeps {
  draw: (screen: NotificationScreen) => Promise<LiveDrawn>;
  add: (card: HTMLElement, parent: HTMLElement) => HTMLElement;
  drop: (slot: HTMLElement) => void;
  pose: (slot: HTMLElement, pose: LivePose) => void;
  ready: (slot: HTMLElement) => Promise<void>;
}

interface Pose {
  x: number;
  y: number;
  zoom: number;
  opacity: number;
}

interface Held {
  id: string;
  card: HTMLElement;
  slot: HTMLElement;
  leaves: number;
  now: Pose | null;
  ready: boolean;
  going: boolean;
  used: boolean;
}

const nearMs = 4000;
const hostedMs = 9000;
const staysMs = 16_000;
const usedStaysMs = 120_000;
const raiseMs = 90;
const settleRate = 9;
const stillBelow = 0.002;
const comesFrom = 90;
const smallerBehind = 0.05;
const shorterBehind = 0.09;
const wideStep = 54;
const narrowStep = 22;
const narrowRoom = 640;
const tallShare = 0.62;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

function flag(card: HTMLElement, name: "behind" | "unseen", on: boolean): void {
  if (on) card.dataset[name] = "";
  else delete card.dataset[name];
}

export function mountLive({ draw, add, drop, pose, ready }: LiveDeps) {
  const room = Object.assign(document.createElement("div"), { className: "liveCards" });
  room.setAttribute("role", "status");
  document.body.append(room);
  let deck: Held[] = [];
  let raised: Held | null = null;
  let raising = 0;
  let since = "";
  let timer = 0;
  let stopped = false;

  const letGo = (one: Held) => {
    window.clearTimeout(one.leaves);
    deck = deck.filter((other) => other !== one);
    if (raised === one) raised = null;
    drop(one.slot);
    one.slot.remove();
    mark();
  };

  const mark = () => {
    const front = raised ? deck.indexOf(raised) : 0;
    deck.forEach(({ card }, at) => {
      const { depth, unseen } = deckPlace(at, front);
      flag(card, "behind", depth > 0);
      flag(card, "unseen", unseen);
    });
  };

  const targets = (): Pose[] => {
    const narrow = window.innerWidth <= narrowRoom;
    const step = narrow ? narrowStep : wideStep;
    const side = Number.parseFloat(getComputedStyle(room).right) || 0;
    const across = window.innerWidth - side * 2 - step * Math.min(2, Math.max(0, deck.length - 1));
    const zoomOf = ({ slot }: Held) => Math.min(1, across / Math.max(1, slot.offsetWidth), (window.innerHeight * tallShare) / Math.max(1, slot.offsetHeight));
    const front = raised ? Math.max(0, deck.indexOf(raised)) : 0;
    const face = deck[front];
    const faceTall = face ? face.slot.offsetHeight * zoomOf(face) : 0;
    const faceWide = face ? face.slot.offsetWidth * zoomOf(face) : 0;
    return deck.map((one, at) => {
      const { slot, depth, unseen } = deckPlace(at, front);
      const wide = one.slot.offsetWidth;
      const zoom = depth === 0 ? zoomOf(one) : (faceWide / Math.max(1, wide)) * (1 - depth * smallerBehind);
      const height = depth === 0 ? "" : `${Math.round((faceTall * (1 - depth * shorterBehind)) / Math.max(0.1, zoom))}px`;
      if (one.card.style.height !== height) one.card.style.height = height;
      const tall = one.slot.offsetHeight;
      return { x: (wide - faceWide) / 2 - slot * step, y: (tall - faceTall) / 2, zoom, opacity: unseen || one.going || !one.ready ? 0 : 1 };
    });
  };

  const tick = (deltaMilliseconds: number): boolean => {
    if (!deck.length) return false;
    const share = calm.matches ? 1 : 1 - Math.exp((-deltaMilliseconds / 1000) * settleRate);
    const front = raised ? deck.indexOf(raised) : 0;
    let moving = false;
    const wanted = targets();
    for (const [at, one] of [...deck].entries()) {
      const to = wanted[at]!;
      const from = one.now ?? { ...to, x: to.x + (calm.matches ? 0 : comesFrom), opacity: 0 };
      if (!one.ready) {
        one.now = from;
        pose(one.slot, { depth: deckPlace(at, front).depth, zoom: from.zoom, opacity: 0 });
        continue;
      }
      const next = { ...from };
      for (const key of ["x", "y", "zoom", "opacity"] as const) {
        const left = to[key] - from[key];
        const still = Math.abs(left) < (key === "x" || key === "y" ? 0.1 : stillBelow);
        next[key] = still ? to[key] : from[key] + left * share;
        moving ||= from[key] !== next[key];
      }
      one.now = next;
      one.slot.style.translate = `${next.x.toFixed(2)}px ${next.y.toFixed(2)}px`;
      pose(one.slot, { depth: deckPlace(at, front).depth, zoom: next.zoom, opacity: next.opacity });
      if (one.going && next.opacity === 0) letGo(one);
    }
    return moving;
  };

  const inUse = () => document.querySelector("[data-live]:is(:hover,:focus-within)") !== null;
  const leaveLater = (one: Held): void => {
    window.clearTimeout(one.leaves);
    one.leaves = window.setTimeout(() => {
      if (inUse()) leaveLater(one);
      else one.going = true;
    }, one.used ? usedStaysMs : staysMs);
  };

  const raise = (one: Held) => {
    if (document.body.dataset.dragging !== undefined || !deck.includes(one)) return;
    raised = one;
    mark();
  };

  const comesForward = (one: Held) => {
    const { card } = one;
    card.addEventListener("pointerenter", () => {
      window.clearTimeout(raising);
      raising = window.setTimeout(() => raise(one), raiseMs);
    });
    card.addEventListener("pointerleave", () => window.clearTimeout(raising));
    card.addEventListener("pointerdown", (event) => {
      if (event.target instanceof Element && event.target.closest(".cardAsk")) one.used = true;
    });
    card.addEventListener("click", (event) => {
      if (!("behind" in card.dataset)) return;
      event.stopPropagation();
      event.preventDefault();
      raise(one);
    }, { capture: true });
  };

  const showCard = (id: string, card: HTMLElement): void => {
    if (stopped) return;
    const before = deck.find((one) => one.id === id);
    if (before) letGo(before);
    card.dataset.live = id;
    const one: Held = { id, card, slot: add(card, room), leaves: 0, now: null, ready: false, going: false, used: false };
    deck.unshift(one);
    if (!inUse()) raised = null;
    comesForward(one);
    mark();
    for (const old of deck.slice(heldMost)) letGo(old);
    void ready(one.slot).then(() => {
      one.ready = true;
      leaveLater(one);
    });
  };

  const show = async (screen: NotificationScreen) => {
    if (!screen.example?.id) return;
    const { key, card } = await draw(screen);
    showCard(key, card);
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

  return {
    show,
    showCard,
    tick,
    drop: (id: string) => {
      const one = deck.find((held) => held.id === id);
      if (one) letGo(one);
    },
    busy: () => deck.length > 0,
    remove: () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(raising);
      for (const one of [...deck]) letGo(one);
      room.remove();
    },
  };
}
