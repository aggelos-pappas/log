import { gatherScreen, renderNotification } from "../../../memory/map/app/screens/notificationCard.ts";
import { CARD_GREW } from "../../../memory/map/app/elements/wait.ts";
import { makeDraggable } from "../../../memory/map/app/drag.ts";
import { cardLight, tickLightRing } from "../../../memory/map/app/lightRing.ts";
import { cardRadius } from "../../../memory/map/app/appCard.ts";
import { dropLight, holdLight, moveLight, tickHeldLight } from "./heldLight.ts";
import { ask, holdPointer } from "./host.ts";
import type { DesktopCard } from "./types.ts";

const lifeMs = 9000;
const pictureMs = 60_000;
const fadeMs = 900;
const throwPx = 90;
const throwFar = 640;
const throwMs = 350;
const pressPx = 6;
const shownDeep = 3;
const heldMost = 6;
const gatherMs = 450;
const behindTall = 132;
const betweenMs = 460;
const raiseMs = 90;
const afterMs = 4000;
const driftX = 5;
const driftY = 7;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

interface Notice {
  key: string;
  box: HTMLElement;
  move: HTMLElement;
  link: string | null;
  appLink: string | null;
  left: number;
  pictureLeft: number;
  gone: boolean;
  seed: number;
}

function failed(card: DesktopCard, error: unknown): false {
  void ask("/trouble", { words: `the ${card.screen.platform} ${card.screen.example?.action ?? "new"} card did not draw: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}` }).catch(() => null);
  return false;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class CardStack {
  readonly element = Object.assign(document.createElement("div"), { className: "stack" });
  private notices: Notice[] = [];
  private line: Promise<void> = Promise.resolve();
  private raised: Notice | null = null;
  private raising: ReturnType<typeof setTimeout> | undefined;
  private over = false;
  private dealt = 0;
  private frame = 0;

  constructor(private readonly arrived: (step: number, again: boolean) => void) {
    this.element.addEventListener("pointerenter", () => (this.over = true));
    this.element.addEventListener("pointerleave", () => {
      this.over = false;
      for (const notice of this.notices) notice.left = Math.max(notice.left, afterMs);
    });
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      if (!this.over) for (const notice of [...this.notices]) this.age(notice, now - last);
      last = now;
    }, 200);
  }

  show(cards: readonly DesktopCard[]): Promise<void> {
    this.line = this.line.then(async () => {
      let step = 0;
      for (const card of cards) {
        if (!(await this.add(card, step).catch((error: unknown) => failed(card, error)))) continue;
        step += 1;
        await wait(betweenMs);
      }
    });
    return this.line;
  }

  private async add(card: DesktopCard, step: number): Promise<boolean> {
    const held = this.notices.find((notice) => notice.key === card.key && !notice.gone);
    if (!card.screen.example || (card.onlyIfShown && !held)) return false;
    await Promise.race([gatherScreen(card.screen), wait(gatherMs)]);
    const drawn = renderNotification(card.screen, card.screen.example);
    if (held) {
      held.move.replaceChildren(drawn);
      this.newestFirst(drawn);
      held.left = lifeMs;
      held.link = card.screen.link;
      held.appLink = card.screen.appLink;
      this.arrange();
      if (!card.onlyIfShown) this.arrived(step, true);
      return true;
    }
    const box = Object.assign(document.createElement("div"), { className: "notice" });
    const move = Object.assign(document.createElement("div"), { className: "noticeMove" });
    box.setAttribute("role", "status");
    box.dataset.solid = "";
    move.append(drawn);
    box.append(move);
    const notice: Notice = { key: card.key, box, move, link: card.screen.link, appLink: card.screen.appLink, left: lifeMs, pictureLeft: pictureMs, gone: false, seed: (this.dealt += 1) * 2.399 };
    this.notices.unshift(notice);
    if (!this.over) this.raised = null;
    this.comeForward(notice);
    this.drag(notice);
    move.addEventListener(CARD_GREW, () => this.grew(notice));
    this.element.append(box);
    this.newestFirst(drawn);
    this.arrange();
    for (const old of this.notices.slice(heldMost)) this.remove(old);
    if (!this.frame) this.frame = requestAnimationFrame((now) => this.tick(now));
    this.arrived(step, false);
    return true;
  }

  private newestFirst(card: HTMLElement): void {
    const turns = card.querySelector(".glassTurns,.glassRail");
    while (turns && turns.childElementCount > 1 && card.scrollHeight > card.clientHeight + 1) turns.firstElementChild!.remove();
  }

  private grew({ move }: Notice): void {
    const card = move.firstElementChild as HTMLElement;
    delete card.dataset.tall;
    card.style.height = "";
    this.newestFirst(card);
    this.arrange();
  }

  private arrange(): void {
    const front = Math.max(0, Math.min(shownDeep - 1, this.raised ? this.notices.indexOf(this.raised) : 0));
    this.notices.forEach((notice, at) => {
      const { box, move } = notice;
      const card = move.firstElementChild as HTMLElement;
      const depth = at < shownDeep ? Math.abs(at - front) : shownDeep;
      box.style.setProperty("--slot", String(Math.min(at, shownDeep)));
      box.style.setProperty("--depth", String(depth));
      box.dataset.depth = String(depth);
      box.dataset.unseen = String(at >= shownDeep);
      const tall = Number(card.dataset.tall ?? 0) || card.offsetHeight;
      card.dataset.tall = String(tall);
      card.style.height = `${depth === 0 ? tall : behindTall}px`;
    });
  }

  private raise(notice: Notice): void {
    if (notice.gone || this.element.querySelector(".notice[data-held]")) return;
    this.raised = notice;
    this.arrange();
  }

  private comeForward(notice: Notice): void {
    notice.box.addEventListener("pointerenter", () => {
      clearTimeout(this.raising);
      this.raising = setTimeout(() => this.raise(notice), raiseMs);
    });
    notice.box.addEventListener("pointerleave", () => clearTimeout(this.raising));
  }

  private remove(notice: Notice): void {
    notice.box.remove();
    this.notices = this.notices.filter((one) => one !== notice);
    if (this.raised === notice) this.raised = null;
    this.arrange();
  }

  private age(notice: Notice, passed: number): void {
    if (notice.pictureLeft > 0 && notice.box.querySelector("[data-loading]")) notice.pictureLeft -= passed;
    else if ((notice.left -= passed) <= 0) this.leave(notice);
  }

  private leave(notice: Notice): void {
    if (notice.gone) return;
    notice.gone = true;
    notice.box.dataset.leaving = "";
    setTimeout(() => this.remove(notice), fadeMs);
  }

  private drag(notice: Notice): void {
    const { box, move } = notice;
    const loose = makeDraggable(move, () => undefined);
    let from: { x: number; y: number } | null = null;
    let far = 0;
    let mayOpen = false;
    const cardNow = () => move.firstElementChild as HTMLElement;
    const front = () => box.dataset.depth === "0" && !notice.gone;
    box.addEventListener(
      "pointerdown",
      (event) => {
        mayOpen = event.button === 0 && front();
        if (!mayOpen) {
          event.stopPropagation();
          return this.raise(notice);
        }
        const rect = cardNow().getBoundingClientRect();
        const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];
        from = { x: event.clientX, y: event.clientY };
        far = 0;
        box.dataset.held = "";
        holdPointer(true);
        holdLight(cardNow(), x, y);
        cardLight(() => (move.isConnected ? cardNow() : null), { x: x / rect.width, y: y / rect.height }, cardRadius);
      },
      true,
    );
    box.addEventListener("pointermove", (event) => {
      if (!from) return;
      far = Math.max(far, Math.hypot(event.clientX - from.x, event.clientY - from.y));
      moveLight(event.clientX - from.x, event.clientY - from.y);
      notice.left = lifeMs;
    });
    const drop = (event: PointerEvent) => {
      if (!from) return;
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
      const away = Math.hypot(dx, dy);
      from = null;
      delete box.dataset.held;
      holdPointer(false);
      dropLight();
      if (event.type === "pointercancel" || away < throwPx) return;
      event.stopPropagation();
      loose();
      delete document.body.dataset.dragging;
      notice.gone = true;
      box.dataset.thrown = "";
      box.style.transform = `translate(${(dx * throwFar) / away}px,${(dy * throwFar) / away}px)`;
      setTimeout(() => this.remove(notice), throwMs);
    };
    box.addEventListener("pointerup", drop, true);
    box.addEventListener("pointercancel", drop, true);
    box.addEventListener("click", (event) => {
      event.preventDefault();
      if (far >= pressPx || !mayOpen || !front()) return;
      const pressed = (event.target as Element).closest<HTMLAnchorElement>("a[href]")?.href ?? notice.link;
      const app = pressed === notice.link || !pressed ? notice.appLink : null;
      if (!app && !pressed?.startsWith("https://")) return;
      void ask("/open", { url: pressed, app }).then(() => this.leave(notice));
    });
  }

  private tick(now: number): void {
    for (const { box, move, seed } of this.notices) {
      const held = "held" in box.dataset;
      const near = Number(box.dataset.depth) ? 0.45 : held ? 2 : 1;
      const x = Math.sin(now * 0.00047 * (held ? 2.2 : 1) + seed) * driftX * near;
      const y = Math.cos(now * 0.00061 * (held ? 2.2 : 1) + seed * 1.7) * driftY * near;
      const shift = { x: move.dataset.driftX ? Number(move.dataset.driftX) : x, y: move.dataset.driftY ? Number(move.dataset.driftY) : y };
      const nextX = shift.x + (x - shift.x) * 0.08;
      const nextY = shift.y + (y - shift.y) * 0.08;
      Object.assign(move.dataset, { driftX: nextX.toFixed(3), driftY: nextY.toFixed(3) });
      if (!calm.matches) move.style.translate = `${nextX.toFixed(2)}px ${nextY.toFixed(2)}px`;
    }
    tickLightRing();
    tickHeldLight(now);
    this.frame = this.notices.length ? requestAnimationFrame((next) => this.tick(next)) : 0;
  }
}
