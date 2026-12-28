import { api } from "../api.ts";
import type { MapSeeing } from "../asks/types.ts";
import { gatherNames } from "../words/index.ts";
import { CardLens } from "./cardLens.ts";
import { renderMapCard, renderOpened } from "./cards.ts";
import { DotField } from "./dots.ts";
import { Globe, between, mark } from "./globe.ts";
import { chanceOf, layoutOf } from "./lands.ts";
import { MapNames, countText, insideText } from "./names.ts";
import type { Box } from "./names.ts";
import { densityOf, firstPace, paced } from "./pace.ts";
import { railIcon } from "./railIcons.ts";
import type { LogMapGrouping, MapAnswer, MapItem, MapItemDetail, MapLayout, MapPlace, Point } from "./types.ts";

export interface MapDeps {
  left: () => void;
  seen: (screen: MapSeeing) => void;
}

const moveSeconds = 1.05;
const findWaitMs = 220;
const wheelRestMs = 170;
const crossAt = 0.34;
const pushGive = 0.3;
const pushMost = 0.75;
const spinPauseMs = 180;
const mapName = "The map of everything log remembers";
const seenMost = 12;
const touchReach = 1.7;
const lightRate = 11;
const groupings: readonly [LogMapGrouping, string][] = [["topics", "Topics"], ["time", "Time"], ["apps", "Apps"], ["people", "People"]];

function part(className: string, tag = "div"): HTMLElement {
  return Object.assign(document.createElement(tag), { className });
}

export function mountMapView(deps: MapDeps) {
  const layer = part("mapLayer");
  layer.hidden = true;
  const ground = part("mapGround");
  const canvas = part("mapDots", "canvas") as HTMLCanvasElement;
  const openedLayer = part("mapOpenedLayer");
  openedLayer.hidden = true;
  const note = part("mapNote");
  const crumbs = part("mapCrumbs mapPlate", "nav");
  crumbs.setAttribute("aria-label", "Where you are on the map");
  const rail = part("mapRail mapPlate");
  rail.setAttribute("role", "group");
  rail.setAttribute("aria-label", "Sort the map");
  const search = part("mapSearch mapPlate");
  const input = Object.assign(document.createElement("input"), { type: "search", placeholder: "Find in your memories", autocomplete: "off" });
  input.setAttribute("aria-label", "Find in your memories");
  search.append(input);
  const about = part("mapAbout");
  const total = part("mapTotal");

  const globe = new Globe();
  let items: MapItem[] = [];
  let groups: MapAnswer["groups"] = [];
  let grouping: LogMapGrouping = "topics";
  let layout: MapLayout = { spots: [], parts: [], lands: [], center: { x: 0, y: 0 }, extent: 1 };
  let partOf: Int32Array = new Int32Array(0);
  let order = new Float32Array(0);
  let places = new Float32Array(0);
  let light = new Float32Array(0);
  let place: MapPlace = { kind: "all" };
  let hovered: { land: number | null; part: number | null } = { land: null, part: null };
  let partLight: { base: number; glow: number }[] = [];
  let moving = 1;
  let dirty = true;
  let dotsClear = false;
  let shown = false;
  let push = 0;
  let pushTimer = 0;
  let spunAt = 0;
  let crossed = false;
  let findTimer = 0;
  let findSeq = 0;
  let openSeq = 0;
  let dots: DotField | null = null;
  let plates: Box[] | null = null;
  let pace = firstPace;
  let drewAt = 0;

  const placeOfMember = (item: number): number => partOf[item];
  const lens = new CardLens({
    cardOf: (item) => {
      const card = part("lensCard", "article");
      card.append(renderMapCard(items[item]));
      return card;
    },
    dotOf: (item) => {
      const at = globe.toScreen(layout.spots[item]);
      return { x: at.x, y: at.y, size: between(globe.now.scale * 0.4, 2, 11) * at.nearer };
    },
    open: (item) => void open(item),
  });
  const names = new MapNames({
    pick: (land, chosen) => go(chosen === null ? landPlace(land) : { kind: "part", land, part: chosen }),
    hover: (land, chosen) => setHover(land, chosen),
  });
  layer.append(ground, canvas, names.layer, lens.layer, openedLayer, note, crumbs, rail, search, about, total);
  document.body.append(layer);

  const landPlace = (land: number): MapPlace => (layout.lands[land].parts.length === 1 ? { kind: "part", land, part: layout.lands[land].parts[0] } : { kind: "land", land });

  const buttons = groupings.map(([key, label]) => {
    const button = Object.assign(document.createElement("button"), { type: "button", title: label });
    button.setAttribute("aria-label", label);
    button.append(railIcon(key));
    button.addEventListener("click", () => arrange(key));
    rail.append(button);
    return { key, button };
  });

  const setHover = (land: number | null, chosen: number | null): void => {
    if (hovered.land === land && hovered.part === chosen) return;
    hovered = { land, part: chosen };
    mark(ground, "over", land !== null);
    dirty = true;
  };

  const say = (): void => {
    const steps: { title: string; to: MapPlace }[] = [{ title: "All", to: { kind: "all" } }];
    if (place.kind === "land" || place.kind === "part") {
      const land = layout.lands[place.land];
      if (place.kind === "land" || land.parts.length > 1) steps.push({ title: land.title, to: { kind: "land", land: place.land } });
      if (place.kind === "part") steps.push({ title: layout.parts[place.part].title, to: place });
    }
    if (place.kind === "found") steps.push({ title: `“${place.words}”`, to: place });
    crumbs.replaceChildren(
      ...steps.map(({ title, to }, index) => {
        const button = Object.assign(document.createElement("button"), { type: "button", textContent: title });
        if (index === steps.length - 1) button.setAttribute("aria-current", "location");
        button.addEventListener("click", () => go(to));
        return button;
      }),
    );
    const count = place.kind === "all" ? items.length : place.kind === "land" ? layout.lands[place.land].count : place.kind === "part" ? layout.parts[place.part].members.length : place.members.length;
    total.textContent = place.kind === "land" ? "" : place.kind === "found" ? `${countText(count)} found` : `${countText(count)} ${count === 1 ? "memory" : "memories"}`;
    about.hidden = place.kind !== "land";
    if (place.kind === "land") {
      const land = layout.lands[place.land];
      about.replaceChildren(
        Object.assign(part("mapAboutTitle"), { textContent: land.title }),
        Object.assign(part("mapAboutInside"), { textContent: insideText(land, layout.parts) }),
        Object.assign(part("mapAboutCount"), { textContent: `${countText(count)} memories` }),
      );
    }
  };

  const platesNow = (): Box[] =>
    [crumbs, rail, search, about, total, document.querySelector(".screenBack")].flatMap((plate) => {
      const box = plate?.getBoundingClientRect();
      return box?.width ? [{ left: box.left, right: box.right, top: box.top, bottom: box.bottom }] : [];
    });

  const tellSeen = (item?: MapItem): void => {
    const inside = place.kind === "part" ? [layout.lands[place.land].title] : [];
    const title = place.kind === "land" ? layout.lands[place.land].title : place.kind === "part" ? layout.parts[place.part].title : place.kind === "found" ? `Found for “${place.words}”` : "";
    const path = title ? [mapName, ...inside.filter((one) => one !== title)] : [];
    const members = place.kind === "part" ? layout.parts[place.part].members : place.kind === "found" ? place.members : [];
    const cards = (item ? [item] : members.slice(0, seenMost).map((index) => items[index])).map((one) => [one.title, one.about, one.app].filter(Boolean).join(" · "));
    deps.seen({ title: item?.title ?? (title || mapName), path: item ? [...path, title].filter(Boolean) : path, cards });
  };

  const cameraFor = (to: MapPlace) => {
    if (to.kind === "land") return globe.closeTo(layout.lands[to.land], layout.lands[to.land].radius);
    if (to.kind === "part") return globe.closeTo(layout.parts[to.part], layout.parts[to.part].radius * 1.1);
    return globe.whole();
  };

  const go = (to: MapPlace, atOnce = false): void => {
    closeOpened();
    setHover(null, null);
    push = 0;
    if (to.kind !== "found" && input.value) {
      input.value = "";
      findSeq += 1;
    }
    const same = JSON.stringify(to) === JSON.stringify(place);
    place = to;
    globe.flyTo(cameraFor(to), atOnce);
    if (to.kind === "part" && !(same && lens.isOpen)) lens.show(layout.parts[to.part].members);
    else if (to.kind === "found" && to.members.length) lens.show(to.members);
    else if (to.kind === "all" || to.kind === "land") lens.leave(atOnce);
    mark(layer, "deep", to.kind !== "all");
    mark(layer, "cards", to.kind === "part" || to.kind === "found");
    note.textContent = to.kind === "found" && !to.members.length ? "Nothing found" : "";
    if (note.textContent) lens.leave();
    say();
    tellSeen();
    plates = null;
    dirty = true;
  };

  const back = (): boolean => {
    if (place.kind === "all") return false;
    if (place.kind === "part" && layout.lands[place.land].parts.length > 1) go({ kind: "land", land: place.land });
    else go({ kind: "all" });
    return true;
  };

  const arrange = (next: LogMapGrouping): void => {
    const before = places;
    grouping = next;
    for (const { key, button } of buttons) button.setAttribute("aria-pressed", String(key === next));
    lens.clear();
    layout = layoutOf(items, groups, next);
    places = Float32Array.from(layout.spots.flatMap((spot) => [spot.x - layout.center.x, spot.y - layout.center.y]));
    const shift = ({ x, y }: Point): Point => ({ x: x - layout.center.x, y: y - layout.center.y });
    layout = {
      ...layout,
      center: { x: 0, y: 0 },
      spots: layout.spots.map(shift),
      parts: layout.parts.map((one) => ({ ...one, ...shift(one) })),
      lands: layout.lands.map((one) => ({ ...one, ...shift(one), name: shift(one.name) })),
    };
    partOf = new Int32Array(items.length);
    const chance = chanceOf("order");
    layout.parts.forEach((one, index) => {
      for (const member of one.members) partOf[member] = index;
    });
    if (order.length !== items.length * 2) order = Float32Array.from({ length: items.length * 2 }, () => chance());
    light = new Float32Array(items.length * 2);
    partLight = layout.parts.map(() => ({ base: 1, glow: 0 }));
    const extentBefore = globe.rest;
    globe.measure(layout.center, layout.extent);
    const kept = before.length === places.length ? before.map((value) => (value * extentBefore) / globe.rest) : places;
    dots?.setPlaces(Float32Array.from(kept), places, order);
    moving = before.length === places.length && shown ? 0 : 1;
    names.set(layout);
    go({ kind: "all" }, true);
  };

  const find = async (): Promise<void> => {
    const words = input.value.trim();
    const mine = ++findSeq;
    if (!words) {
      if (place.kind === "found") go({ kind: "all" });
      return;
    }
    try {
      const { ids } = await api<{ ids: string[] }>(`/api/map/find?words=${encodeURIComponent(words)}`);
      if (mine !== findSeq || !shown) return;
      const wanted = new Set(ids);
      go({ kind: "found", words, members: items.flatMap((item, index) => (wanted.has(item.id) ? [index] : [])).sort((left, right) => (items[right].at ?? "").localeCompare(items[left].at ?? "")) });
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : String(error);
    }
  };
  input.addEventListener("input", () => {
    window.clearTimeout(findTimer);
    findTimer = window.setTimeout(() => void find(), findWaitMs);
  });

  const closeOpened = (): boolean => {
    openSeq += 1;
    if (openedLayer.hidden) return false;
    openedLayer.hidden = true;
    openedLayer.replaceChildren();
    delete lens.layer.dataset.behind;
    return true;
  };
  openedLayer.addEventListener("click", (event) => {
    if (event.target === openedLayer && closeOpened()) tellSeen();
  });

  const open = async (index: number): Promise<void> => {
    closeOpened();
    const mine = openSeq;
    const item = items[index];
    const { detail } = await api<{ detail: MapItemDetail | null }>(`/api/map/item?id=${encodeURIComponent(item.id)}`).catch(() => ({ detail: null }));
    if (detail) await gatherNames([detail.body, ...detail.lines.map((line) => line.text)].map((text) => ({ platform: item.platform ?? "", text })));
    if (!detail || !shown || mine !== openSeq) return;
    openedLayer.replaceChildren(renderOpened(item, detail));
    openedLayer.hidden = false;
    lens.layer.dataset.behind = "";
    tellSeen(item);
  };

  const under = (at: Point): { land: number | null; part: number | null } => {
    const spot = globe.toMap(at);
    let best: number | null = null;
    let far = touchReach;
    if (spot) {
      layout.spots.forEach((one, index) => {
        const away = Math.hypot(one.x - spot.x, one.y - spot.y);
        if (away < far) {
          far = away;
          best = index;
        }
      });
    }
    if (best === null) return { land: null, part: null };
    const found = placeOfMember(best);
    const { land } = layout.parts[found];
    return { land, part: place.kind === "land" && place.land === land ? found : null };
  };

  let pan: { id: number; at: Point; from: Point; moved: boolean; speed: Point; time: number } | null = null;
  ground.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    ground.setPointerCapture(event.pointerId);
    const at = { x: event.clientX, y: event.clientY };
    pan = { id: event.pointerId, at, from: at, moved: false, speed: { x: 0, y: 0 }, time: event.timeStamp };
  });
  ground.addEventListener("pointermove", (event) => {
    const at = { x: event.clientX, y: event.clientY };
    if (!pan || pan.id !== event.pointerId) {
      const found = under(at);
      setHover(found.land, found.part);
      return;
    }
    if (!pan.moved && Math.hypot(at.x - pan.from.x, at.y - pan.from.y) < 5) return;
    if (!pan.moved) {
      globe.flyTo(globe.now, true);
      setHover(null, null);
      document.body.dataset.mapPanning = "";
    }
    const elapsed = Math.max(1, event.timeStamp - pan.time);
    globe.turnBy(pan.at, at);
    globe.flyTo(globe.goal, true);
    pan = { ...pan, moved: true, speed: { x: (at.x - pan.at.x) / elapsed, y: (at.y - pan.at.y) / elapsed }, at, time: event.timeStamp };
    dirty = true;
  });
  const endPan = (event: PointerEvent): void => {
    if (!pan || pan.id !== event.pointerId) return;
    const done = pan;
    pan = null;
    delete document.body.dataset.mapPanning;
    if (done.moved) {
      if (event.timeStamp - done.time < 60) globe.turnBy(done.at, { x: done.at.x + done.speed.x * 190, y: done.at.y + done.speed.y * 190 });
      dirty = true;
      return;
    }
    if (event.type === "pointercancel") return;
    const found = under(done.at);
    if (found.part !== null) go({ kind: "part", land: found.land!, part: found.part });
    else if (found.land !== null) go(landPlace(found.land));
    else back();
  };
  ground.addEventListener("pointerup", endPan);
  ground.addEventListener("pointercancel", endPan);
  ground.addEventListener("pointerleave", (event) => {
    if (!pan && !(event.relatedTarget instanceof Element && event.relatedTarget.closest(".mapName"))) setHover(null, null);
  });

  const rest = (): void => {
    push = 0;
    globe.flyTo({ ...globe.goal, scale: cameraFor(place).scale });
    dirty = true;
  };
  const wheel = (event: WheelEvent): void => {
    if (!shown || (event.target instanceof Element && event.target.closest(".mapPlate,.mapOpenedLayer,.liveCards"))) return;
    event.preventDefault();
    if (event.timeStamp - spunAt > spinPauseMs) crossed = false;
    spunAt = event.timeStamp;
    if (crossed) return;
    if (lens.isOpen) {
      if (event.ctrlKey) crossed = event.deltaY > 0;
      if (!event.ctrlKey) return lens.turn(event);
      if (event.deltaY > 0) back();
      return;
    }
    if (lens.busy) return;
    const scale = event.deltaMode === 1 ? 16 : 1;
    push = between(push - between(event.deltaY * scale, -240, 240) * (event.ctrlKey ? 0.008 : 0.0016), -pushMost, pushMost);
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(rest, wheelRestMs);
    const at = { x: event.clientX, y: event.clientY };
    if (push > crossAt) {
      const found = under(at);
      if (found.land !== null && (place.kind === "all" || found.part !== null || (place.kind === "land" && found.land !== place.land))) {
        window.clearTimeout(pushTimer);
        crossed = true;
        go(found.part !== null ? { kind: "part", land: found.land, part: found.part } : landPlace(found.land));
        return;
      }
    }
    if (push < -crossAt && place.kind !== "all") {
      window.clearTimeout(pushTimer);
      crossed = true;
      back();
      return;
    }
    const home = cameraFor(place);
    const held = globe.toMap(at, globe.goal, 0.92)!;
    globe.goal = { ...globe.goal, scale: home.scale * Math.exp((push * pushGive) / (pushGive + Math.abs(push)) * 2) };
    const slid = globe.toMap(at, globe.goal, 0.92)!;
    globe.goal = globe.kept({ ...globe.goal, x: globe.goal.x + held.x - slid.x, y: globe.goal.y + held.y - slid.y });
    dirty = true;
  };
  window.addEventListener("wheel", wheel, { passive: false });
  const resized = (): void => {
    if (!shown) return;
    globe.measure(layout.center, layout.extent);
    globe.flyTo(cameraFor(place), true);
    if (lens.busy) lens.measure();
    plates = null;
    dirty = true;
  };
  window.addEventListener("resize", resized);

  const lightUp = (seconds: number): boolean => {
    const share = 1 - Math.exp(-lightRate * seconds);
    let changed = false;
    layout.parts.forEach((one, index) => {
      const near = place.kind !== "land" || one.land === place.land;
      const over = hovered.land === one.land && (hovered.part === null || hovered.part === index);
      const goal = { base: near ? 1 : 0.26, glow: over ? 1 : 0 };
      const now = partLight[index];
      for (const key of ["base", "glow"] as const) {
        const gap = goal[key] - now[key];
        if (!gap) continue;
        now[key] = Math.abs(gap) < 0.004 ? goal[key] : now[key] + gap * share;
        changed = true;
      }
    });
    if (!changed && light[0]) return false;
    partOf.forEach((index, item) => {
      light[item * 2] = partLight[index].base;
      light[item * 2 + 1] = partLight[index].glow;
    });
    dots?.setLight(light);
    return changed;
  };

  const tick = (milliseconds: number): void => {
    if (!shown || !items.length) return;
    const seconds = milliseconds / 1000;
    if (globe.tick(seconds)) dirty = true;
    if (moving < 1) {
      moving = Math.min(1, moving + seconds / moveSeconds);
      dirty = true;
    }
    if (lens.tick(seconds)) dirty = true;
    if (lightUp(seconds)) dirty = true;
    if (!dirty) {
      drewAt = 0;
      return;
    }
    dirty = false;
    const now = performance.now();
    if (drewAt) pace = paced(pace, now - drewAt);
    drewAt = now;
    const left = 1 - Math.min(1, lens.come * 1.7);
    if (left > 0 || !dotsClear) dots?.draw({ camera: globe.now, sphere: globe.radius, moving, spacing: 1, shown: left, spread: lens.come * 0.22, density: densityOf(pace) });
    dotsClear = left === 0;
    names.place(globe, place, hovered, lens.busy || moving < 1 ? Math.min(left, moving) ** 3 : 1, (plates ??= platesNow()));
  };

  const openMap = async ({ find: words, group }: { find?: string | null; group?: LogMapGrouping | null } = {}): Promise<void> => {
    shown = true;
    layer.hidden = false;
    document.body.dataset.mapOpen = "";
    note.textContent = items.length ? "" : "Reading your memories";
    try {
      dots ??= new DotField(canvas);
      const answer = await api<MapAnswer>("/api/map");
      if (!shown) return;
      await gatherNames(answer.items.flatMap((item) => [item.title, item.about].map((text) => ({ platform: item.platform ?? "", text }))));
      if (!shown) return;
      items = answer.items;
      groups = answer.groups;
      places = new Float32Array(0);
      if (items.length) arrange(group ?? grouping);
      if (items.length && words) {
        input.value = words;
        void find();
      }
      note.textContent = items.length ? "" : "Nothing stored yet";
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : String(error);
    }
  };

  const hide = (): void => {
    shown = false;
    delete document.body.dataset.mapOpen;
    findSeq += 1;
    closeOpened();
    lens.clear();
    layer.hidden = true;
  };

  const close = (): void => {
    hide();
    deps.left();
  };

  const arrows: Readonly<Record<string, Point>> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
  const keys = (event: KeyboardEvent): void => {
    if (!shown) return;
    const typing = event.target instanceof Element && event.target.closest("input,textarea,[contenteditable]") !== null;
    if (event.key === "Escape") {
      event.stopImmediatePropagation();
      if (closeOpened()) tellSeen();
      else if (!back()) close();
      return;
    }
    if (typing || !lens.isOpen || !openedLayer.hidden) return;
    if (arrows[event.key]) lens.step(arrows[event.key]);
    else if (event.key === "Enter" && lens.focused !== null) void open(lens.focused);
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  window.addEventListener("keydown", keys, true);

  return {
    open: openMap,
    hide,
    close,
    tick,
    arrange,
    go,
    isOpen: () => shown,
    state: () => ({ place, cards: lens.cardCount, come: lens.come, items: items.length, lands: layout.lands.map(({ title, count }) => ({ title, count })), opened: !openedLayer.hidden, moving, density: densityOf(pace) }),
    remove: () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", resized);
      window.removeEventListener("keydown", keys, true);
      dots?.remove();
      layer.remove();
    },
  };
}
