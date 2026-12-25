import { api } from "../api.ts";
import { cssUrl } from "./imageUrl.ts";
import { refreshCardOf } from "./cardHtml.ts";
import { closeFloatPanel, dropFloatPanel, openFloatPanel, panelHasPointer } from "./floatPanel.ts";
import { firstLetter } from "../words/codes.ts";
import { gatherNames, sayWords } from "../words/index.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import type { CardPerson, PersonContextCard } from "./types.ts";

export const miniProfileCss = `.miniProfile{width:300px;box-sizing:border-box;padding:15px 17px 16px;color:var(--ink);font-family:"Satoshi",sans-serif;background:var(--panel)}
.miniList{width:290px;box-sizing:border-box;padding:11px 11px 12px;color:var(--ink);font-family:"Satoshi",sans-serif;background:var(--panel)}
.miniListHead{padding:3px 7px 8px;font-size:12px;font-weight:700;color:var(--ink)}
.miniRow{display:grid;grid-template-columns:34px minmax(0,1fr);column-gap:11px;align-items:center;padding:6px 7px;border-radius:13px}
.miniRow + .miniRow{margin-top:1px}
.miniRowPic{position:relative;width:34px;height:34px;border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:14px;font-weight:700;color:var(--pictureInk)}
.miniRowText{min-width:0}
.miniRowName{display:flex;align-items:center;gap:3px;font-size:14px;font-weight:700;line-height:18px}
.miniRowNameText{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniRowVerified{flex:none;width:13px;height:13px;fill:#1D9BF0}
.miniRowHandle{font-size:12px;font-weight:500;line-height:15px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniListMore{padding:7px 7px 2px;font-size:12px;font-weight:600;color:var(--ink)}
.miniHead{display:grid;grid-template-columns:44px minmax(0,1fr);column-gap:12px;align-items:center}
.miniPicture{position:relative;width:44px;height:44px;border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:18px;font-weight:700;color:var(--pictureInk)}
.miniBadge{position:absolute!important;right:-3px;bottom:-2px;width:18px;height:18px;border-radius:6px;background:var(--brand);display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.28)}
.miniBadge svg{width:11px;height:11px;fill:#fff}
.miniNames{min-width:0}
.miniName{display:flex;align-items:center;gap:4px;font-size:16px;font-weight:700;line-height:20px}
.miniNameText{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniVerified{flex:none;width:15px;height:15px;fill:#1D9BF0}
.miniHandle{font-size:13px;font-weight:500;line-height:17px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniMeta{margin-top:10px;font-size:13px;font-weight:600;line-height:17px;color:var(--ink)}
.miniMeta b{color:var(--ink)}
.miniFact{margin-top:10px;padding:8px 11px;border-radius:12px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.miniFactLabel{font-size:11px;font-weight:700;line-height:15px;color:var(--ink)}
.miniFactValue{margin-top:1px;font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere}
.miniSaid{margin-top:10px;font-size:14px;font-weight:500;line-height:19px;color:var(--ink);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}`;

const verifiedPath = "M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const cache = new Map<string, Promise<PersonContextCard | null>>();

function loadContext(platform: string, handle: string): Promise<PersonContextCard | null> {
  const key = `${platform}:${handle}`;
  const kept = cache.get(key);
  if (kept) return kept;
  const pending = api<{ card: PersonContextCard | null }>(`/api/cards/person?platform=${encodeURIComponent(platform)}&handle=${encodeURIComponent(handle)}`)
    .then(async ({ card }) => {
      if (card) await gatherNames([card.said?.text, card.facts[0]?.value].map((text) => ({ platform, text })));
      return card;
    })
    .catch(() => null);
  cache.set(key, pending);
  return pending;
}

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function verifiedSvg(className: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", verifiedPath);
  svg.append(shape);
  return svg;
}

function pictureNode(className: string, person: CardPerson, platform: string): HTMLElement {
  const picture = part("div", className, person.pictureUrl ? "" : firstLetter(person.name ?? person.handle ?? "?"));
  if (person.pictureUrl) picture.style.backgroundImage = cssUrl(person.pictureUrl);
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform);
  if (brand) {
    const badge = part("div", "miniBadge");
    badge.style.setProperty("--brand", brand.background);
    badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
    picture.append(badge);
  }
  return picture;
}

export function buildListContent(people: CardPerson[], platform: string): HTMLElement {
  const node = part("div", "miniList");
  node.append(part("div", "miniListHead", `${people.length} ${people.length === 1 ? "person" : "people"}`));
  for (const person of people.slice(0, 12)) {
    const row = part("div", "miniRow");
    const text = part("div", "miniRowText");
    const nameRow = part("div", "miniRowName");
    nameRow.append(part("span", "miniRowNameText", person.name ?? person.handle ?? "Someone"));
    if (person.verified) nameRow.append(verifiedSvg("miniRowVerified"));
    text.append(nameRow);
    if (person.handle) text.append(part("div", "miniRowHandle", `@${person.handle}`));
    row.append(pictureNode("miniRowPic", person, platform), text);
    node.append(row);
  }
  if (people.length > 12) node.append(part("div", "miniListMore", `+${people.length - 12} more`));
  return node;
}

function metaOf(person: CardPerson, context: PersonContextCard | null): string {
  const bits: string[] = [];
  if (typeof person.followers === "number") bits.push(`${compact.format(person.followers)} followers`);
  if (person.followsYou) bits.push("follows you");
  if (context?.how) bits.push(context.how);
  return bits.join(" · ");
}

let hideTimer = 0;

function buildContent(person: CardPerson, context: PersonContextCard | null, platform: string): HTMLElement {
  const node = part("div", "miniProfile");
  const head = part("div", "miniHead");
  const pictured: CardPerson = { ...person, pictureUrl: person.pictureUrl ?? context?.person.pictureUrl ?? null };
  const picture = pictureNode("miniPicture", pictured, platform);
  const names = part("div", "miniNames");
  const nameRow = part("div", "miniName");
  nameRow.append(part("span", "miniNameText", person.name ?? person.handle ?? "Someone"));
  if (person.verified) nameRow.append(verifiedSvg("miniVerified"));
  names.append(nameRow);
  if (person.handle) names.append(part("div", "miniHandle", `@${person.handle}`));
  head.append(picture, names);
  node.replaceChildren(head);
  const meta = metaOf(person, context);
  if (meta) node.append(part("div", "miniMeta", meta));
  const fact = context?.facts[0];
  if (fact) {
    const box = part("div", "miniFact");
    box.append(part("div", "miniFactLabel", fact.label), sayWords(part("div", "miniFactValue"), fact.value, platform));
    node.append(box);
  } else if (context?.said) {
    node.append(sayWords(part("div", "miniSaid"), context.said.text, platform));
  }
  return node;
}

const realPointer = { x: 0, y: 0 };
let trackingPointer = false;

function trackPointer(): void {
  if (trackingPointer) return;
  trackingPointer = true;
  const note = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    realPointer.x = event.clientX;
    realPointer.y = event.clientY;
  };
  window.addEventListener("pointermove", note, true);
  window.addEventListener("pointerdown", (event) => {
    note(event);
    pointerDown = true;
    hideMiniProfile();
  }, true);
  const released = () => {
    pointerDown = false;
  };
  window.addEventListener("pointerup", released, true);
  window.addEventListener("pointercancel", released, true);
}

const restMs = 240;
let openFor = "";
let openTimer = 0;
let pointerDown = false;

export function underlineOnHover(anchor: HTMLElement): void {
  anchor.addEventListener("pointerenter", () => {
    anchor.style.textDecoration = "underline";
    anchor.style.textDecorationThickness = "1.5px";
    anchor.style.textUnderlineOffset = "2px";
    refreshCardOf(anchor);
  });
  anchor.addEventListener("pointerleave", () => {
    anchor.style.textDecoration = "";
    refreshCardOf(anchor);
  });
}

function scheduleHide(): void {
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    if (panelHasPointer(realPointer.x, realPointer.y)) {
      scheduleHide();
      return;
    }
    openFor = "";
    closeFloatPanel();
  }, 160);
}

export function hideMiniProfile(): void {
  window.clearTimeout(hideTimer);
  window.clearTimeout(openTimer);
  openFor = "";
  dropFloatPanel();
}

function whenResting(anchor: HTMLElement, open: () => void): void {
  const wait = () => {
    window.clearTimeout(openTimer);
    if (pointerDown) return;
    openTimer = window.setTimeout(open, restMs);
  };
  anchor.addEventListener("pointerenter", wait);
  anchor.addEventListener("pointerleave", () => {
    window.clearTimeout(openTimer);
    scheduleHide();
  });
}

export function attachMiniProfile(anchor: HTMLElement, person: CardPerson, platform: string, options?: { underline?: boolean }): void {
  if (options?.underline) underlineOnHover(anchor);
  if (!person.handle) return;
  trackPointer();
  const show = () => {
    if (pointerDown) return;
    window.clearTimeout(hideTimer);
    if (openFor !== person.handle) {
      openFor = person.handle!;
      openFloatPanel(buildContent(person, null, platform), realPointer.x, realPointer.y);
      void loadContext(platform, person.handle!).then((context) => {
        if (openFor === person.handle) openFloatPanel(buildContent(person, context, platform), realPointer.x, realPointer.y);
      });
    }
  };
  whenResting(anchor, show);
}

export function attachPeopleList(anchor: HTMLElement, people: CardPerson[], platform: string, key: string): void {
  underlineOnHover(anchor);
  trackPointer();
  const token = `list:${key}`;
  const show = () => {
    if (pointerDown) return;
    window.clearTimeout(hideTimer);
    if (openFor !== token) {
      openFor = token;
      openFloatPanel(buildListContent(people, platform), realPointer.x, realPointer.y);
    }
  };
  whenResting(anchor, show);
}
