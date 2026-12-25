import { glyph } from "./glyphs.ts";
import type { GlyphName } from "./glyphs.ts";
import { CARD_GREW } from "./wait.ts";

export const kitCss = `.sentRow{display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:10px;align-items:center;width:300px;padding:9px 13px 9px 10px;border-radius:14px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);text-decoration:none;font-family:"Satoshi",sans-serif}
.sentIcon{position:relative;width:36px;height:36px;border-radius:11px;background:var(--pictureFill) center/cover no-repeat;color:var(--pictureInk);display:grid;place-items:center;font-size:11px;font-weight:700}
.sentIcon svg{width:19px;height:19px;fill:currentColor}
.sentTitle{font-size:14px;font-weight:700;line-height:18px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sentAbout{display:block;font-size:12.5px;font-weight:500;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sentLong{font-size:12.5px;font-weight:700;line-height:16px;font-variant-numeric:tabular-nums}
.sentKicker{font-size:12px;font-weight:700;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sentName{margin-top:1px;font-size:14.5px;font-weight:700;line-height:19px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sentIcon[data-tone="missed"]{background:#e5484d;color:#fff}
.sentChip{position:absolute;left:8px;bottom:8px;z-index:1;padding:2px 7px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font-size:12px;font-weight:700;line-height:16px}
.sentPlay{position:absolute;inset:0;margin:auto;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:grid;place-items:center;z-index:1}
button.sentPlay{cursor:pointer}
.sentPlay svg{width:22px;height:22px;fill:currentColor}
.sentList{display:grid;gap:8px;width:300px;padding:12px 14px 13px;border-radius:14px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink)}
.sentOption{position:relative;display:flex;align-items:flex-start;gap:8px;font-size:13.5px;font-weight:500;line-height:18px;overflow-wrap:anywhere}
.sentOption[data-votes]{display:grid;grid-template-columns:minmax(0,1fr) auto;row-gap:4px}`;

export function piece(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export const grew = (element: HTMLElement): void => void element.dispatchEvent(new CustomEvent(CARD_GREW, { bubbles: true }));

export function linked(className: string, url: string | undefined): HTMLElement {
  if (!url || !/^https?:/i.test(url)) return piece("div", className);
  return Object.assign(document.createElement("a"), { className, href: url, target: "_blank", rel: "noopener noreferrer", draggable: false });
}

export function pressed(button: HTMLElement, run: () => void): void {
  for (const kind of ["pointerdown", "click"] as const) button.addEventListener(kind, (event) => event.stopPropagation());
  button.addEventListener("click", (event) => {
    event.preventDefault();
    run();
  });
}

export function iconOf(name: GlyphName): HTMLElement {
  const icon = piece("span", "sentIcon");
  icon.append(glyph(name));
  return icon;
}

export function rowOf(icon: HTMLElement | GlyphName, title: string, about = "", url?: string): HTMLElement {
  const row = linked("sentRow", url);
  const words = piece("span", "");
  words.style.minWidth = "0";
  words.append(piece("span", "sentTitle", title));
  if (about) words.append(piece("span", "sentAbout", about));
  row.append(typeof icon === "string" ? iconOf(icon) : icon, words);
  return row;
}
