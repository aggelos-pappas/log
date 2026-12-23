import { between, mark, softStep } from "./globe.ts";
import { fallOff, follow, mix, nextToward, placesFor, rimFrom, ringAt, spherized } from "./sphereLens.ts";
import { buildsAnother } from "./pace.ts";
import type { LensPlaces, Ring, Spring } from "./sphereLens.ts";
import type { Point } from "./types.ts";

export interface CardLensDeps {
  cardOf: (item: number) => HTMLElement;
  dotOf: (item: number) => Point & { size: number };
  open: (item: number) => void;
}

interface LensCard {
  element: HTMLElement;
  width: number;
  height: number;
  x: number;
  y: number;
  grown: number;
  scale: number;
  delay: number;
  born: number;
  depth: string;
}

const safe = { top: 92, bottom: 104 };
const fill = 0.92;
const railRoom = 84;
const narrow = 760;
const fullHeight = 440;
const sideRoom = (): number => (innerWidth > narrow ? 40 : 14);
const cardsApart = 118;
const smallCard = 88;
const focusCard = { width: 392, height: 330 };
const smallestShare = 0.45;
const farDim = 0.5;
const nearLight = 0.96;
const farLight = 0.5;
const lightReach = 2.4;
const pointerReach = 24;
const takeOver = 14;
const keepFocus = 0.7;
const inRate = 15;
const comeSeconds = 0.72;
const comeSpread = 0.34;
const goSeconds = 0.44;
const wheelStep = 46;
const wheelRest = 90;
const cardsMost = 54;
const buildMs = 3;
const restingMost = 24;
const bornFrom = -3;
const dragFrom = 5;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const spring = (): Spring => ({ at: 0, speed: 0 });

export class CardLens {
  readonly layer = Object.assign(document.createElement("div"), { className: "lensLayer", hidden: true });
  come = 0;
  private members: readonly number[] = [];
  private set: LensPlaces = { places: [], apart: cardsApart, wide: false };
  private ring: Ring = { x: 0, y: 0, acrossX: 1, acrossY: 1 };
  private readonly cards = new Map<number, LensCard>();
  private readonly resting = new Map<number, LensCard>();
  private leaving = false;
  private focus = 0;
  private readonly eyeX = spring();
  private readonly eyeY = spring();
  private readonly depth = spring();
  private readonly panX = spring();
  private readonly panY = spring();
  private readonly nudgeX = spring();
  private readonly nudgeY = spring();
  private pan: Point = { x: 0, y: 0 };
  private reach = 0;
  private pointer: (Point & { fresh: boolean; from: Point }) | null = null;
  private drag: { id: number; from: Point; pan: Point; moved: boolean } | null = null;
  private wheel = { x: 0, y: 0, steppedAt: 0, at: 0 };
  private restless = true;
  private keptFor = "";
  private missing = false;

  constructor(private readonly deps: CardLensDeps) {
    this.layer.addEventListener("pointerdown", this.down);
    this.layer.addEventListener("pointermove", this.move);
    this.layer.addEventListener("pointerup", this.up);
    this.layer.addEventListener("pointercancel", this.up);
    this.layer.addEventListener("pointerleave", () => {
      if (!this.drag) this.pointer = null;
    });
  }

  get isOpen(): boolean {
    return this.members.length > 0 && !this.leaving;
  }

  get busy(): boolean {
    return this.members.length > 0;
  }

  get cardCount(): number {
    return this.cards.size;
  }

  get focused(): number | null {
    return this.isOpen ? (this.members[this.focus] ?? null) : null;
  }

  show(members: readonly number[]): void {
    this.clear();
    this.members = members;
    this.leaving = false;
    this.layer.hidden = false;
    this.focus = 0;
    this.pan = { x: 0, y: 0 };
    for (const one of [this.panX, this.panY, this.nudgeX, this.nudgeY]) Object.assign(one, spring());
    this.measure();
    Object.assign(this.eyeX, { at: this.set.places[0]?.x ?? 0, speed: 0 });
    Object.assign(this.eyeY, { at: this.set.places[0]?.y ?? 0, speed: 0 });
    Object.assign(this.depth, { at: focusCard.width / smallCard - 1, speed: 0 });
    this.restless = true;
    this.keptFor = "";
  }

  leave(atOnce = false): void {
    if (!this.members.length) return;
    this.leaving = true;
    this.pointer = null;
    this.drag = null;
    if (atOnce || calm.matches) this.clear();
  }

  clear(): void {
    this.layer.replaceChildren();
    this.cards.clear();
    this.resting.clear();
    this.members = [];
    this.come = 0;
    this.leaving = false;
    this.layer.hidden = true;
    delete this.layer.dataset.dragging;
  }

  measure(): void {
    const half = (innerHeight - safe.top - safe.bottom) / 2;
    this.ring = { x: innerWidth / 2, y: safe.top + half, acrossX: Math.max(150, Math.min((innerWidth / 2) * fill, innerWidth / 2 - (innerWidth > narrow ? railRoom : 8))), acrossY: Math.max(140, half) };
    this.set = placesFor(this.members.length, this.ring, cardsApart);
    const farthest = this.set.places.reduce((most, place) => Math.max(most, ringAt(this.ring, this.ring.x + place.x, this.ring.y + place.y)), 0);
    this.reach = this.set.wide ? Math.max(0, farthest ** (1 / 4.2) - 0.4) : 0;
    this.restless = true;
  }

  private look(at: number, by: "pointer" | "step"): void {
    const place = this.set.places[at];
    if (!place || at === this.focus) return;
    this.focus = at;
    this.restless = true;
    if (by === "pointer") return;
    if (this.pointer) this.pointer.from = { x: this.pointer.x, y: this.pointer.y };
    const share = this.set.wide ? 1 : 0.6;
    this.pan = this.kept({ x: -place.x * share, y: -place.y * share });
  }

  private kept(pan: Point): Point {
    const limit = this.set.wide ? this.reach : 0.6;
    const reach = ringAt(this.ring, this.ring.x - pan.x, this.ring.y - pan.y) ** (1 / 4.2);
    return reach <= limit || reach < 1e-9 ? pan : { x: (pan.x * limit) / reach, y: (pan.y * limit) / reach };
  }

  step(toward: Point): void {
    const next = nextToward(this.set.places, this.focus, toward, cardsApart * 3.2);
    if (next !== null) this.look(next, "step");
  }

  turn(event: WheelEvent): void {
    const now = performance.now();
    if (now - this.wheel.at > 220) Object.assign(this.wheel, { x: 0, y: 0 });
    const scale = event.deltaMode === 1 ? 16 : 1;
    const sideways = event.shiftKey && !event.deltaX;
    this.wheel.at = now;
    this.wheel.x += between((sideways ? event.deltaY : event.deltaX) * scale, -60, 60);
    this.wheel.y += between(sideways ? 0 : event.deltaY * scale, -60, 60);
    if (Math.hypot(this.wheel.x, this.wheel.y) < wheelStep || now - this.wheel.steppedAt < wheelRest) return;
    this.step(this.wheel);
    Object.assign(this.wheel, { x: 0, y: 0, steppedAt: now });
  }

  private readonly down = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.isOpen) return;
    this.drag = { id: event.pointerId, from: { x: event.clientX, y: event.clientY }, pan: { ...this.pan }, moved: false };
  };

  private readonly move = (event: PointerEvent): void => {
    if (!this.isOpen) return;
    const at = { x: event.clientX, y: event.clientY };
    this.pointer = { ...at, fresh: true, from: this.pointer?.from ?? { x: -99, y: -99 } };
    this.restless = true;
    if (!this.drag || this.drag.id !== event.pointerId) return;
    const acrossX = at.x - this.drag.from.x;
    const acrossY = at.y - this.drag.from.y;
    if (!this.drag.moved && Math.hypot(acrossX, acrossY) > dragFrom) {
      this.drag.moved = true;
      this.layer.setPointerCapture(event.pointerId);
      this.layer.dataset.dragging = "";
    }
    if (!this.drag.moved) return;
    this.pan = this.kept({ x: this.drag.pan.x + acrossX, y: this.drag.pan.y + acrossY });
    Object.assign(this.panX, { at: this.pan.x, speed: 0 });
    Object.assign(this.panY, { at: this.pan.y, speed: 0 });
  };

  private readonly up = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.drag = null;
    delete this.layer.dataset.dragging;
    if (drag.moved || event.type === "pointercancel") return;
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-lens-card]") : null;
    if (card) this.deps.open(this.members[Number(card.dataset.lensCard)]);
  };

  private followPointer(): void {
    const { pointer } = this;
    if (!pointer?.fresh || this.drag?.moved || this.come < 1) return;
    pointer.fresh = false;
    if (Math.hypot(pointer.x - pointer.from.x, pointer.y - pointer.from.y) <= takeOver) return;
    pointer.from = { x: -99, y: -99 };
    const gapTo = (card: LensCard): number => Math.hypot(Math.max(0, Math.abs(pointer.x - card.x) - (card.width * card.scale) / 2), Math.max(0, Math.abs(pointer.y - card.y) - (card.height * card.scale) / 2));
    const held = this.cards.get(this.focus);
    const heldGap = held ? gapTo(held) : Infinity;
    if (heldGap <= 8) return;
    let near: number | null = null;
    let nearGap = Infinity;
    let grown = 0;
    for (const [at, card] of this.cards) {
      const gap = gapTo(card);
      if (gap < nearGap || (gap === 0 && nearGap === 0 && card.grown > grown)) {
        near = at;
        nearGap = gap;
        grown = card.grown;
      }
    }
    if (near !== null && near !== this.focus && nearGap <= pointerReach && nearGap < heldGap * keepFocus) this.look(near, "pointer");
  }

  private keepCards(): boolean {
    const now = `${this.panX.at.toFixed(1)} ${this.panY.at.toFixed(1)} ${this.focus}`;
    if (now === this.keptFor && !this.missing) return false;
    this.keptFor = now;
    this.missing = this.fillCards();
    return this.missing;
  }

  private fillCards(): boolean {
    const wanted = this.set.places
      .map((place, at) => ({ at, reach: ringAt(this.ring, this.ring.x + place.x + this.panX.at, this.ring.y + place.y + this.panY.at) }))
      .filter(({ at, reach }) => at === this.focus || reach < (this.cards.has(at) ? 1.35 : 1.12))
      .sort((left, right) => left.reach - right.reach)
      .slice(0, cardsMost);
    const keep = new Set(wanted.map(({ at }) => at));
    for (const [at, card] of this.cards) {
      if (keep.has(at)) continue;
      card.element.style.visibility = "hidden";
      this.cards.delete(at);
      this.resting.set(at, card);
    }
    for (const [at, card] of this.resting) {
      if (keep.has(at)) {
        this.resting.delete(at);
        this.cards.set(at, Object.assign(card, { x: NaN, y: NaN, born: bornFrom }));
        card.element.style.visibility = "";
      } else if (this.resting.size > restingMost) {
        this.resting.delete(at);
        card.element.remove();
      }
    }
    const missing = wanted.filter(({ at }) => !this.cards.has(at));
    const coming = this.come < 1;
    const began = performance.now();
    const made: { at: number; reach: number; element: HTMLElement }[] = [];
    while (buildsAnother(missing.length, made.length, performance.now() - began, buildMs)) {
      const { at, reach } = missing[made.length];
      const element = this.deps.cardOf(this.members[at]);
      element.dataset.lensCard = String(at);
      this.layer.append(element);
      made.push({ at, reach, element });
    }
    for (const { at, reach, element } of made) this.cards.set(at, { element, width: element.offsetWidth, height: element.offsetHeight, x: NaN, y: NaN, grown: 1, scale: 0, delay: coming ? between(Math.sqrt(reach), 0, 1) : 0, born: bornFrom, depth: "" });
    return missing.length > made.length;
  }

  tick(seconds: number): boolean {
    if (!this.members.length) return false;
    if (this.leaving) {
      this.come = Math.max(0, this.come - seconds / goSeconds);
      if (this.come === 0) {
        this.clear();
        return true;
      }
    }
    if (!this.restless && !this.leaving && this.come === 1) return false;
    const { places } = this.set;
    const eye = places[this.focus];
    this.followPointer();
    if (!this.leaving) this.restless = this.keepCards();
    if (!this.leaving && this.come < 1) this.come = calm.matches ? 1 : Math.min(1, this.come + seconds / comeSeconds);
    const settle = (one: Spring, goal: number, rate: number): void => {
      if (calm.matches) Object.assign(one, { at: goal, speed: 0 });
      else follow(one, goal, seconds, rate);
      if (one.speed || one.at !== goal) this.restless = true;
    };
    const focusScale = Math.min(1, (innerWidth - 2 * sideRoom()) / focusCard.width, Math.max(0.72, innerHeight / fullHeight));
    const focused = this.cards.get(this.focus);
    const small = smallCard / focusCard.width;
    const full = focused ? Math.min(focusScale, (focusCard.height * focusScale) / focused.height) : focusScale;
    if (!this.drag?.moved) {
      settle(this.panX, this.pan.x, 11);
      settle(this.panY, this.pan.y, 11);
    }
    settle(this.eyeX, eye.x, inRate);
    settle(this.eyeY, eye.y, inRate);
    settle(this.depth, full / small - 1, inRate);
    const depth = Math.max(0, this.depth.at);
    const center = { x: this.eyeX.at + this.panX.at, y: this.eyeY.at + this.panY.at };
    const rim = rimFrom(this.ring, center.x, center.y);
    const halfWide = ((focused?.width ?? focusCard.width) * small * (depth + 1)) / 2;
    const halfHigh = ((focused?.height ?? focusCard.height) * small * (depth + 1)) / 2;
    const atX = this.ring.x + center.x;
    const atY = this.ring.y + center.y;
    const inside = (at: number, least: number, most: number): number => between(at, least, Math.max(least, most)) - at;
    settle(this.nudgeX, inside(atX, sideRoom() + halfWide, innerWidth - sideRoom() - halfWide), inRate);
    settle(this.nudgeY, inside(atY, safe.top + halfHigh, innerHeight - safe.bottom - halfHigh), inRate);
    const glide = calm.matches ? 1 : 1 - Math.exp(-20 * seconds);
    for (const [at, card] of this.cards) {
      const place = places[at];
      const isFocus = at === this.focus;
      const seen = spherized(rim, center, { x: place.x + this.panX.at, y: place.y + this.panY.at }, depth);
      const goalX = this.ring.x + seen.x + this.nudgeX.at;
      const goalY = this.ring.y + seen.y + this.nudgeY.at;
      const grown = isFocus ? depth + 1 : Math.min(seen.grown, Math.max(1, (depth + 1) * 0.5));
      const deep = isFocus ? 0 : fallOff(this.ring, this.ring.x + seen.x, this.ring.y + seen.y, 0.04, 0.85);
      const outside = ringAt(this.ring, this.ring.x + seen.x, this.ring.y + seen.y);
      card.x = Number.isFinite(card.x) ? mix(card.x, goalX, glide) : goalX;
      card.y = Number.isFinite(card.y) ? mix(card.y, goalY, glide) : goalY;
      card.grown = mix(card.grown, grown, glide);
      if (Math.abs(card.x - goalX) > 0.15 || Math.abs(card.y - goalY) > 0.15 || Math.abs(card.grown - grown) > 0.004) this.restless = true;
      card.scale = small * card.grown * (1 - smallestShare * deep);
      const far = Math.hypot(place.x - eye.x, place.y - eye.y) / (this.set.apart * lightReach);
      const lit = isFocus ? 1 : mix(farLight, nearLight, Math.exp(-far * far)) * (1 - farDim * deep) * (1 - softStep((outside - 0.82) / 0.24));
      const along = this.leaving ? softStep(this.come) : 1 - (1 - between(this.come * (1 + comeSpread) - card.delay * comeSpread, 0, 1)) ** 3;
      const dot = along < 1 ? this.deps.dotOf(this.members[at]) : null;
      const x = dot ? mix(dot.x, card.x, along) : card.x;
      const y = dot ? mix(dot.y, card.y, along) : card.y;
      const scale = dot ? mix(dot.size / card.width, card.scale, along) : card.scale;
      card.element.style.transform = `translate(${(x - card.width / 2).toFixed(2)}px,${(y - card.height / 2).toFixed(2)}px) scale(${scale.toFixed(4)})`;
      if (card.born < 0) {
        card.born += 1;
        this.restless = true;
        card.element.style.transform = `translate(${(x - card.width / 2).toFixed(2)}px,${(y - card.height / 2).toFixed(2)}px)`;
        card.element.style.opacity = "0.01";
        continue;
      }
      if (card.born < 1) {
        card.born = Math.min(1, card.born + seconds * 7);
        this.restless = true;
      }
      const shine = lit * Math.min(1, along * 2.2) * card.born;
      card.element.style.opacity = Math.max(0.01, shine).toFixed(3);
      const above = isFocus ? "40" : String(1 + Math.round(between(card.grown * 4, 0, 30)));
      if (card.depth !== above) {
        card.depth = above;
        card.element.style.zIndex = above;
      }
      mark(card.element, "focus", isFocus && this.come === 1);
    }
    return true;
  }
}
