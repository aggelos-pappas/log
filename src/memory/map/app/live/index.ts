import { api, hosted } from "../api.ts";
import type { NotificationScreen } from "../screens/types.ts";
import { deckPlace, heldMost, shownDeep } from "./deck.ts";

const linesShown = 4;
export const liveCss = `.liveCards{position:fixed;right:24px;bottom:24px;z-index:4;pointer-events:none}
.liveCards>.cardSlot{position:absolute;right:0;bottom:0}
[data-live]{pointer-events:auto;cursor:pointer}
[data-live].talkCard .talkLine:nth-last-child(n+${linesShown + 1}){display:none}
[data-live].talkCard .talkLine:nth-last-child(${linesShown}) .personSpeakerPicture{visibility:visible}
[data-live][data-behind]>*{opacity:0;pointer-events:none;transition:opacity .2s ease}
[data-live][data-unseen]{pointer-events:none}
@media (max-width:640px){.liveCards{right:12px;bottom:80px}}
@media (prefers-reduced-motion:reduce){[data-live][data-behind]>*{transition:none}}`;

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
  overMap: () => boolean;
  add: (card: HTMLElement, parent: HTMLElement) => HTMLElement;
  drop: (slot: HTMLElement) => void;
  pose: (slot: HTMLElement, pose: LivePose) => void;
  ready: (slot: HTMLElement) => Promise<void>;
}

interface Pose {
  middleX: number;
  middleY: number;
  zoom: number;
  seen: number;
  opacity: number;
}

interface Held {
  id: string;
  card: HTMLElement;
  slot: HTMLElement;
  wide: number;
  tall: number;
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
const leastZoom = 0.6;
const wideStep = 54;
const narrowStep = 22;
const narrowRoom = 640;
const tallShare = 0.62;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

function flag(card: HTMLElement, name: "behind" | "unseen", on: boolean): void {
  if (on) card.dataset[name] = "";
  else delete card.dataset[name];
}

export function mountLive({ draw, overMap, add, drop, pose, ready }: LiveDeps) {
  const room = Object.assign(document.createElement("div"), { className: "liveCards" });
  room.setAttribute("role", "status");
  document.body.append(room);
  let deck: Held[] = [];
  let raised: Held | null = null;
  let raising = 0;
  let raisedFrom = "";
  let middle: number | null = null;
  let since = "";
  let timer = 0;
  let stopped = false;
  let flat = false;

  const letGo = (one: Held) => {
    window.clearTimeout(one.leaves);
    deck = deck.filter((other) => other !== one);
    if (raised === one) raised = null;
    if (!inUse()) middle = null;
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

  const inUse = () => document.querySelector("[data-live]:is(:hover,:focus-within)") !== null;

  const targets = (): Pose[] => {
    const step = window.innerWidth <= narrowRoom ? narrowStep : wideStep;
    const side = Number.parseFloat(getComputedStyle(room).right) || 0;
    for (const one of deck) {
      one.wide = one.card.offsetWidth || one.wide;
      one.tall = one.card.offsetHeight || one.tall;
    }
    const seeable = deck.slice(0, shownDeep);
    const widest = Math.max(1, ...seeable.map(({ wide }) => wide));
    const tallest = Math.max(1, ...seeable.map(({ tall }) => tall));
    const across = window.innerWidth - side * 2 - step * (seeable.length - 1);
    const shared = Math.min(1, across / widest, Math.max(leastZoom, (window.innerHeight * tallShare) / tallest));
    const front = raised ? deck.indexOf(raised) : 0;
    const faceSeen = deck[front]!.tall * shared;
    middle ??= -faceSeen / 2;
    const middleY = Math.min(middle, -faceSeen / 2);
    return deck.map((one, at) => {
      const { slot, depth, unseen } = deckPlace(at, front);
      const zoom = shared * (1 - depth * smallerBehind);
      return { middleX: (-widest * shared) / 2 - slot * step, middleY, zoom, seen: Math.min(one.tall * zoom, faceSeen * (1 - depth * shorterBehind)), opacity: unseen || one.going || !one.ready ? 0 : 1 };
    });
  };

  const place = ({ slot }: Held, { middleX, middleY, zoom, seen, opacity }: Pose, depth: number) => {
    const tall = seen / zoom;
    slot.style.height = `${tall.toFixed(2)}px`;
    slot.style.translate = `${(middleX + slot.offsetWidth / 2).toFixed(2)}px ${(middleY + tall / 2).toFixed(2)}px`;
    pose(slot, { depth, zoom, opacity });
  };

  const deal = (one: Held, then: () => void = () => undefined): void => {
    const { slot } = one;
    one.ready = false;
    void ready(slot).then(() => {
      if (one.slot !== slot) return;
      one.ready = true;
      then();
    });
  };

  const moveHome = (): void => {
    flat = overMap();
    for (const one of deck) {
      drop(one.slot);
      one.slot.remove();
      one.slot = add(one.card, room);
      deal(one);
    }
  };

  const tick = (deltaMilliseconds: number): boolean => {
    if (flat !== overMap()) moveHome();
    if (!deck.length) return false;
    const share = calm.matches ? 1 : 1 - Math.exp((-deltaMilliseconds / 1000) * settleRate);
    const wanted = targets();
    const front = raised ? deck.indexOf(raised) : 0;
    let moving = false;
    for (const [at, one] of [...deck].entries()) {
      const to = wanted[at]!;
      const { depth } = deckPlace(at, front);
      if (!one.ready || !one.now) {
        one.now = { ...to, middleX: to.middleX + (calm.matches ? 0 : comesFrom), opacity: 0 };
        place(one, one.now, depth);
        moving = true;
        continue;
      }
      const next = { ...one.now };
      for (const key of ["middleX", "middleY", "seen", "zoom", "opacity"] as const) {
        const left = to[key] - next[key];
        const still = Math.abs(left) < (key === "zoom" || key === "opacity" ? stillBelow : 0.1);
        next[key] = still ? to[key] : next[key] + left * share;
        moving ||= next[key] !== one.now[key];
      }
      one.now = next;
      place(one, next, depth);
      if (one.going && next.opacity === 0) letGo(one);
    }
    return moving;
  };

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
    card.addEventListener("pointerenter", ({ clientX, clientY }) => {
      const at = `${clientX},${clientY}`;
      window.clearTimeout(raising);
      if (at === raisedFrom) return;
      raising = window.setTimeout(() => {
        raisedFrom = at;
        raise(one);
      }, raiseMs);
    });
    card.addEventListener("pointerleave", ({ relatedTarget }) => {
      window.clearTimeout(raising);
      if (!(relatedTarget instanceof Element && relatedTarget.closest("[data-live]"))) raisedFrom = "";
    });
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
    const slot = add(card, room);
    const one: Held = { id, card, slot, wide: slot.offsetWidth, tall: slot.offsetHeight, leaves: 0, now: null, ready: false, going: false, used: false };
    deck.unshift(one);
    if (!inUse()) {
      raised = null;
      middle = null;
    }
    comesForward(one);
    mark();
    for (const old of deck.slice(heldMost)) letGo(old);
    deal(one, () => leaveLater(one));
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
