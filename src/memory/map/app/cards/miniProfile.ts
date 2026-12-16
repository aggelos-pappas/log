import { cssUrl } from "./imageUrl.ts";
import { refreshCardOf } from "./cardHtml.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import type { CardPerson, PersonContextCard } from "./types.ts";

export const miniProfileCss = `.miniProfile{position:fixed;z-index:50;width:300px;box-sizing:border-box;padding:15px 17px 16px;border-radius:26px;background:linear-gradient(140deg,rgba(70,72,82,.5),rgba(18,18,24,.55));backdrop-filter:blur(30px) saturate(185%);-webkit-backdrop-filter:blur(30px) saturate(185%);box-shadow:0 26px 64px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px rgba(255,255,255,.12),inset 0 -10px 28px rgba(255,255,255,.05);color:#fff;font-family:"Satoshi",sans-serif;opacity:0;transform:translateY(8px) scale(.97);transition:opacity .16s ease,transform .16s ease;pointer-events:none;overflow:hidden;isolation:isolate}
.miniProfile::before{content:"";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(130% 85% at 28% -10%,rgba(255,255,255,.28),rgba(255,255,255,0) 58%);pointer-events:none;z-index:-1}
.miniProfile[data-open="true"]{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}
.miniHead{display:grid;grid-template-columns:44px minmax(0,1fr);column-gap:12px;align-items:center}
.miniPicture{position:relative;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.14) center/cover no-repeat;display:grid;place-items:center;font-size:18px;font-weight:700;color:rgba(255,255,255,.8)}
.miniBadge{position:absolute;right:-3px;bottom:-2px;width:18px;height:18px;border-radius:6px;background:var(--brand);display:grid;place-items:center;box-shadow:0 0 0 2px rgba(18,18,22,.75)}
.miniBadge svg{width:11px;height:11px;fill:#fff}
.miniNames{min-width:0}
.miniName{display:flex;align-items:center;gap:4px;font-size:16px;font-weight:700;line-height:20px}
.miniNameText{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniVerified{flex:none;width:15px;height:15px;fill:#1D9BF0}
.miniHandle{font-size:13px;font-weight:500;line-height:17px;color:rgba(235,235,245,.6);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.miniMeta{margin-top:10px;font-size:13px;font-weight:600;line-height:17px;color:rgba(235,235,245,.7)}
.miniMeta b{color:#fff}
.miniFact{margin-top:10px;padding:8px 11px;border-radius:12px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.miniFactLabel{font-size:11px;font-weight:700;line-height:15px;color:rgba(235,235,245,.55)}
.miniFactValue{margin-top:1px;font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere}
.miniSaid{margin-top:10px;font-size:14px;font-weight:500;line-height:19px;color:rgba(255,255,255,.82);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}`;

const verifiedPath = "M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const cache = new Map<string, Promise<PersonContextCard | null>>();

function loadContext(platform: string, handle: string): Promise<PersonContextCard | null> {
  const key = `${platform}:${handle}`;
  const kept = cache.get(key);
  if (kept) return kept;
  const pending = fetch(`/api/cards/person?platform=${encodeURIComponent(platform)}&handle=${encodeURIComponent(handle)}`)
    .then((answer) => (answer.ok ? (answer.json() as Promise<{ card?: PersonContextCard | null }>) : null))
    .then((body) => body?.card ?? null)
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

function metaOf(person: CardPerson, context: PersonContextCard | null): string {
  const bits: string[] = [];
  if (typeof person.followers === "number") bits.push(`${compact.format(person.followers)} followers`);
  if (person.followsYou) bits.push("follows you");
  if (context?.how) bits.push(context.how);
  return bits.join(" · ");
}

let popover: HTMLElement | null = null;
let overPopover = false;
let hideTimer = 0;

function ensurePopover(): HTMLElement {
  if (popover) return popover;
  popover = part("div", "miniProfile");
  popover.addEventListener("pointerenter", () => {
    overPopover = true;
    window.clearTimeout(hideTimer);
  });
  popover.addEventListener("pointerleave", () => {
    overPopover = false;
    scheduleHide();
  });
  document.body.append(popover);
  return popover;
}

function scheduleHide(): void {
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    if (!overPopover && popover) popover.dataset.open = "false";
  }, 140);
}

function placeAt(x: number, y: number): void {
  if (!popover) return;
  const width = 300;
  popover.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, x - width / 2))}px`;
  const height = popover.offsetHeight || 150;
  popover.style.top = y + 18 + height < window.innerHeight - 12 ? `${y + 18}px` : `${Math.max(12, y - height - 16)}px`;
}

function fill(person: CardPerson, context: PersonContextCard | null, platform: string): void {
  const node = ensurePopover();
  const head = part("div", "miniHead");
  const picture = part("div", "miniPicture", person.pictureUrl || context?.person.pictureUrl ? "" : (person.name ?? person.handle ?? "?").slice(0, 1).toUpperCase());
  const pictureUrl = person.pictureUrl ?? context?.person.pictureUrl;
  if (pictureUrl) picture.style.backgroundImage = cssUrl(pictureUrl);
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform);
  if (brand) {
    const badge = part("div", "miniBadge");
    badge.style.setProperty("--brand", brand.background);
    badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
    picture.append(badge);
  }
  const names = part("div", "miniNames");
  const nameRow = part("div", "miniName");
  nameRow.append(part("span", "miniNameText", person.name ?? person.handle ?? "Someone"));
  if (person.verified || context?.person) {
    if (person.verified) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("class", "miniVerified");
      svg.setAttribute("aria-hidden", "true");
      const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
      shape.setAttribute("d", verifiedPath);
      svg.append(shape);
      nameRow.append(svg);
    }
  }
  names.append(nameRow);
  if (person.handle) names.append(part("div", "miniHandle", `@${person.handle}`));
  head.append(picture, names);
  node.replaceChildren(head);
  const meta = metaOf(person, context);
  if (meta) node.append(part("div", "miniMeta", meta));
  const fact = context?.facts[0];
  if (fact) {
    const box = part("div", "miniFact");
    box.append(part("div", "miniFactLabel", fact.label), part("div", "miniFactValue", fact.value));
    node.append(box);
  } else if (context?.said) {
    node.append(part("div", "miniSaid", context.said.text));
  }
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
  window.addEventListener("pointerdown", note, true);
}

let openFor = "";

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

export function attachMiniProfile(anchor: HTMLElement, person: CardPerson, platform: string, options?: { underline?: boolean }): void {
  if (options?.underline) underlineOnHover(anchor);
  if (!person.handle) return;
  trackPointer();
  const show = () => {
    window.clearTimeout(hideTimer);
    const node = ensurePopover();
    if (openFor !== person.handle || node.dataset.open !== "true") {
      openFor = person.handle!;
      fill(person, null, platform);
      node.dataset.open = "true";
      placeAt(realPointer.x, realPointer.y);
      void loadContext(platform, person.handle!).then((context) => {
        if (node.dataset.open === "true" && openFor === person.handle) {
          fill(person, context, platform);
          placeAt(realPointer.x, realPointer.y);
        }
      });
    } else {
      placeAt(realPointer.x, realPointer.y);
    }
  };
  anchor.addEventListener("pointerenter", show);
  anchor.addEventListener("pointerover", show);
  anchor.addEventListener("pointerleave", () => {
    openFor = "";
    scheduleHide();
  });
}
