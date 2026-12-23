import { mark } from "./globe.ts";
import type { Globe } from "./globe.ts";
import type { MapLand, MapLayout, MapPart, MapPlace, Point } from "./types.ts";

interface NameCard {
  element: HTMLButtonElement;
  spot: Point;
  land: number;
  part: number | null;
  count: number;
  width: number;
  height: number;
  wanted: number;
  drawn: { shown: boolean; opacity: string; transform: string; above: string };
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface NamesDeps {
  pick: (land: number, part: number | null) => void;
  hover: (land: number | null, part: number | null) => void;
}

const steps: readonly Point[] = [[0, 0], [0, -40], [0, 40], [48, 0], [-48, 0], [0, -80], [0, 80], [84, 0], [-84, 0], [48, 40], [-48, 40]].map(([x, y]) => ({ x, y }));
const mostNamed = 5;
const roomForName = 46_000;
const edge = 8;

export const countText = (count: number): string => count.toLocaleString("en");

export function insideText(land: MapLand, parts: readonly MapPart[]): string {
  const names = land.parts.map((index) => parts[index]).sort((left, right) => right.members.length - left.members.length).map((part) => part.title);
  return names.length > mostNamed ? `${names.slice(0, mostNamed - 1).join(", ")} and ${names.length - mostNamed + 1} more` : names.join(", ");
}

const line = (className: string, textContent: string): HTMLElement => Object.assign(document.createElement("span"), { className, textContent });

export class MapNames {
  readonly layer = Object.assign(document.createElement("div"), { className: "mapNames" });
  private names: NameCard[] = [];
  private placedFor: MapPlace | null = null;

  constructor(private readonly deps: NamesDeps) {}

  set(layout: MapLayout): void {
    this.layer.replaceChildren();
    this.placedFor = null;
    const make = (title: string, inside: string, count: number, land: number, part: number | null, spot: Point): NameCard => {
      const element = Object.assign(document.createElement("button"), { type: "button", className: "mapName" });
      const more = line("mapNameMore", "");
      const body = line("mapNameBody", "");
      if (inside) body.append(line("mapNameInside", inside));
      body.append(line("mapNameCount", `${countText(count)} ${count === 1 ? "memory" : "memories"}`));
      more.append(body);
      element.append(line("mapNameTitle", title), more);
      element.addEventListener("click", () => this.deps.pick(land, part));
      element.addEventListener("pointerenter", () => this.deps.hover(land, part));
      element.addEventListener("pointerleave", () => this.deps.hover(null, null));
      this.layer.append(element);
      return { element, spot, land, part, count, width: 0, height: 0, wanted: 0, drawn: { shown: false, opacity: "", transform: "", above: "" } };
    };
    this.names = [
      ...layout.lands.map((land, index) => make(land.title, land.parts.length > 1 ? insideText(land, layout.parts) : "", land.count, index, null, land.name)),
      ...layout.lands.flatMap((land, index) => (land.parts.length > 1 ? land.parts.map((part) => make(layout.parts[part].title, "", layout.parts[part].members.length, index, part, layout.parts[part])) : [])),
    ].sort((left, right) => right.count - left.count);
    for (const name of this.names) Object.assign(name, { width: name.element.offsetWidth, height: name.element.offsetHeight });
  }

  private sortFor(place: MapPlace): void {
    if (this.placedFor === place) return;
    this.placedFor = place;
    for (const name of this.names) {
      if (place.kind === "all") name.wanted = name.part === null ? 1 : 0;
      else if (place.kind !== "land") name.wanted = 0;
      else if (name.part !== null) name.wanted = name.land === place.land ? 1 : 0;
      else name.wanted = name.land === place.land ? 0 : 0.42;
    }
    this.names.sort((left, right) => right.wanted - left.wanted || right.count - left.count);
  }

  private show({ element, drawn }: NameCard, next: NameCard["drawn"]): void {
    if (drawn.shown !== next.shown) element.dataset.shown = String(next.shown);
    if (drawn.opacity !== next.opacity) element.style.opacity = next.opacity;
    if (drawn.transform !== next.transform) element.style.transform = next.transform;
    if (drawn.above !== next.above) element.style.zIndex = next.above;
    Object.assign(drawn, next);
  }

  place(globe: Globe, place: MapPlace, hovered: { land: number | null; part: number | null }, strength: number, plates: readonly Box[]): void {
    const taken: Box[] = [...plates];
    this.sortFor(place);
    const { width, height } = globe.view;
    let room = Math.max(6, Math.floor((width * height) / roomForName));
    for (const name of this.names) {
      const { wanted, element } = name;
      if (!wanted) {
        if (name.drawn.shown) this.show(name, { ...name.drawn, shown: false, opacity: "0" });
        mark(element, "on", false);
        continue;
      }
      const at = globe.toScreen(name.spot);
      const on = hovered.land === name.land && (name.part === null || hovered.part === name.part);
      let top: number | null = null;
      let aside = 0;
      if (strength > 0 && at.shown > 0.05 && room > 0) {
        for (const step of steps) {
          const box = { left: at.x + step.x - name.width / 2 - 5, right: at.x + step.x + name.width / 2 + 5, top: at.y + step.y - name.height / 2 - 4, bottom: at.y + step.y + name.height / 2 + 4 };
          if (box.left < edge || box.top < edge || box.right > width - edge || box.bottom > height - edge) continue;
          if (taken.some((one) => box.left < one.right && box.right > one.left && box.top < one.bottom && box.bottom > one.top)) continue;
          taken.push(box);
          top = at.y + step.y;
          aside = step.x;
          room -= 1;
          break;
        }
      }
      if (top === null && on) top = at.y;
      mark(element, "on", on);
      if (top === null) {
        if (name.drawn.shown) this.show(name, { ...name.drawn, shown: false, opacity: "0" });
        continue;
      }
      this.show(name, {
        shown: true,
        opacity: (wanted * strength * Math.min(1, at.shown * 1.6)).toFixed(3),
        transform: `translate(${(at.x + aside).toFixed(1)}px,${(top - name.height / 2).toFixed(1)}px) translateX(-50%) scale(${(0.72 + 0.28 * at.nearer).toFixed(3)})`,
        above: on ? "3" : "1",
      });
    }
  }
}
