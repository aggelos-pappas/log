import { api } from "../api.ts";
import { showAddress } from "../start.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { attachAsk, gatherAsks, noticeOffer, offerOf, type AskOffer } from "../asks/index.ts";
import { gatherScreen, renderNotification, renderPending, renderScreenContext } from "./notificationCard.ts";
import type { RingTurn } from "../ring/index.ts";
import type { NotificationScreen } from "./types.ts";

export const screenPlayerCss = `.screenBar{position:fixed;z-index:5;left:50%;transform:translateX(-50%);display:flex;gap:2px;max-width:calc(100vw - 32px);box-sizing:border-box;padding:4px;border-radius:999px;overflow-x:auto;scrollbar-width:none;background:var(--barFill);backdrop-filter:blur(26px) saturate(1.7);-webkit-backdrop-filter:blur(26px) saturate(1.7);box-shadow:inset 0 0 0 .75px var(--wellRing),inset 0 1px 0 rgba(255,255,255,.5),0 12px 32px rgba(13,42,76,.16);font-family:"Satoshi",sans-serif}
.screenBar[hidden]{display:none}
.screenBar button{flex:none;appearance:none;border:0;background:none;color:var(--ink);font:600 14px/20px "Satoshi",sans-serif;height:40px;padding:0 15px;border-radius:999px;cursor:pointer;white-space:nowrap}
.screenBar button:hover{background:var(--well)}
.screenBar button[aria-pressed="true"]{background:var(--barOn);box-shadow:0 1px 4px rgba(13,42,76,.18)}
.screenBar button[data-empty]{opacity:.62}
.screenBar button:focus-visible{outline:2px solid #3291FF;outline-offset:-2px}
.screenPlatforms{top:18px}
.screenKinds{bottom:18px}
.screenHow{position:fixed;z-index:5;left:50%;bottom:78px;transform:translateX(-50%);max-width:calc(100vw - 48px);font:500 14px/20px "Satoshi",sans-serif;padding:5px 12px;border-radius:999px;background:rgba(9,32,66,.62);color:#fff;text-align:center;white-space:nowrap}
.screenHow[hidden],.screenHow:empty{display:none}
.screenEntry{position:fixed;z-index:5;left:50%;bottom:24px;transform:translateX(-50%)}
.screenBar .screenLeave,.screenBar .screenLeave:hover{position:sticky;left:0;z-index:1;background:var(--leaveFill)}
.screenBack{left:12px;top:12px;transform:none}`;

const tableWords: Readonly<Record<string, string>> = { engineState: "X's feed store", interactions: "interactions", messages: "messages", events: "events" };

export interface ShownCard {
  element: HTMLElement;
  offer: AskOffer | null;
  person: string | null;
  chatId: string | null;
}

export function noticeCard(screen: NotificationScreen): ShownCard {
  const one = screen.example;
  if (!one) return { element: renderPending(screen), offer: null, person: null, chatId: null };
  const offer = noticeOffer(screen, one);
  return { element: attachAsk(renderNotification(screen, one), offer), offer, person: offer.about.person, chatId: offer.about.chatId };
}

function contextCard(screen: NotificationScreen): ShownCard | null {
  const { context, example } = screen;
  if (!context) return null;
  const offer = offerOf(context);
  return { element: attachAsk(renderScreenContext(context, example?.place ? screen.link : null), offer), offer, person: context.id, chatId: null };
}

const asksOf = (screen: NotificationScreen): AskOffer[] => [...(screen.example ? [noticeOffer(screen, screen.example)] : []), ...(screen.context ? [offerOf(screen.context)] : [])];

export async function gatherNotice(screen: NotificationScreen): Promise<void> {
  await Promise.all([gatherScreen(screen), gatherAsks(asksOf(screen))]);
}

export interface PlayerDeps {
  show: (cards: ShownCard[], turn: RingTurn, title: string) => void;
  left: () => void;
  opening: () => void;
}

function bar(className: string, label: string): HTMLElement {
  const element = document.createElement("nav");
  element.className = `screenBar ${className}`;
  element.setAttribute("aria-label", label);
  element.hidden = true;
  return element;
}

export function mountScreenPlayer({ show, left, opening }: PlayerDeps) {
  const platforms = bar("screenPlatforms", "Platforms");
  const kinds = bar("screenKinds", "Notification types");
  const how = Object.assign(document.createElement("div"), { className: "screenHow", hidden: true });
  document.body.append(platforms, kinds, how);
  const loaded = new Map<Platform, NotificationScreen[]>();
  let open = false;
  let platform: Platform = "twitter";
  let at = 0;
  let asked = 0;

  const button = (words: string, pressed: boolean, run: () => void) => {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = words;
    element.setAttribute("aria-pressed", String(pressed));
    element.addEventListener("click", run);
    return element;
  };

  const screens = async (which: Platform): Promise<NotificationScreen[]> => {
    const known = loaded.get(which);
    if (known) return known;
    const body = await api<{ screens: NotificationScreen[] }>(`/api/notifications/screens?platform=${which}`);
    loaded.set(which, body.screens);
    return body.screens;
  };

  const draw = (list: NotificationScreen[], turn: RingTurn) => {
    const screen = list[at];
    platforms.replaceChildren(leave, ...PLATFORM_BRANDS.map((brand) => button(brand.label, brand.platform === platform, () => void go(brand.platform, 0))));
    kinds.replaceChildren(...list.map((one, index) => {
      const element = button(one.kind.label, index === at, () => void go(platform, index));
      if (!one.example) element.dataset.empty = "";
      return element;
    }));
    for (const one of [platforms, kinds]) one.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    if (!screen) {
      how.textContent = "";
      show([], turn, "");
      return;
    }
    how.textContent = screen.example ? `${screen.count.toLocaleString("en")} stored in ${tableWords[screen.example.origin.table]}` : "";
    show([noticeCard(screen), contextCard(screen)].filter((one): one is ShownCard => Boolean(one)), turn, `${PLATFORM_BRANDS[placeOf(platform)]!.label} notifications: ${screen.kind.label}`);
    showAddress(`?screen=${platform}/${screen.kind.action ?? at}${document.documentElement.dataset.kitTheme === "dark" ? "&theme=dark" : ""}`);
  };

  const leave = Object.assign(document.createElement("button"), { type: "button", className: "screenLeave", textContent: "←" });
  leave.setAttribute("aria-label", "Back to all apps");
  leave.addEventListener("click", () => close());

  const placeOf = (which: Platform) => PLATFORM_BRANDS.findIndex((brand) => brand.platform === which);

  const go = async (which: Platform, index: number | string, turning?: RingTurn) => {
    const mine = ++asked;
    const cameFrom = { platform, at };
    if (!open) opening();
    open = true;
    platform = which;
    for (const one of [platforms, kinds, how]) one.hidden = false;
    try {
      const list = await screens(which);
      if (mine !== asked) return;
      at = typeof index === "number" ? (index < 0 ? list.length - 1 : index) : Math.max(0, list.findIndex((one) => one.kind.action === index));
      if (list[at]) await gatherNotice(list[at]);
      if (mine !== asked) return;
      const ahead = which === cameFrom.platform ? at - cameFrom.at : placeOf(which) - placeOf(cameFrom.platform);
      draw(list, turning ?? (ahead < 0 ? -1 : 1));
    } catch (error) {
      if (mine !== asked) return;
      how.textContent = error instanceof Error ? error.message : String(error);
    }
  };

  const step = (by: 1 | -1) => {
    const list = loaded.get(platform) ?? [];
    const next = at + by;
    if (next >= 0 && next < list.length) return void go(platform, next, by);
    const order = PLATFORM_BRANDS.map((brand) => brand.platform);
    void go(order[(order.indexOf(platform) + by + order.length) % order.length]!, by > 0 ? 0 : -1, by);
  };

  const pause = (): (() => void) => {
    const kept = { platform, at };
    asked += 1;
    open = false;
    for (const one of [platforms, kinds, how]) one.hidden = true;
    return () => void go(kept.platform, kept.at, -1);
  };

  const close = () => {
    pause();
    showAddress(location.pathname);
    left();
  };

  const keys = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  };
  window.addEventListener("keydown", keys);

  return {
    go,
    step,
    pause,
    close,
    isOpen: () => open,
    remove: () => {
      window.removeEventListener("keydown", keys);
      for (const one of [platforms, kinds, how]) one.remove();
    },
  };
}
