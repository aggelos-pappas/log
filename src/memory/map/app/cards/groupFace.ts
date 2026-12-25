import { peoplePath } from "../../../../mcp/apps/widgetKit/condensed/people.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { roomWords } from "./sentTypes.ts";
import type { CardRoom } from "./sentTypes.ts";
import { wearFace } from "./wearFace.ts";

export const groupFaceCss = `.groupFaces{position:relative;flex:none;width:var(--group,48px);height:var(--group,48px)}
.groupFace{position:absolute;width:66%;height:66%;border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:calc(var(--group,48px)*.25);font-weight:700;color:var(--pictureInk);box-shadow:var(--faceShadow)}
.groupFace::after{content:"";position:absolute;inset:-1.5px;border-radius:50%;border:1.5px solid rgba(255,255,255,.92);pointer-events:none}
.groupFaces[data-faces="1"] .groupFace{inset:0;width:100%;height:100%}
.groupFaces[data-faces="2"] .groupFace:nth-child(1){left:0;top:0}
.groupFaces[data-faces="2"] .groupFace:nth-child(2){right:0;bottom:0}
.groupFaces[data-faces="3"] .groupFace{width:57%;height:57%}
.groupFaces[data-faces="3"] .groupFace:nth-child(1){left:21.5%;top:-3%}
.groupFaces[data-faces="3"] .groupFace:nth-child(2){left:-3%;bottom:0}
.groupFaces[data-faces="3"] .groupFace:nth-child(3){right:-3%;bottom:0}
.groupEmpty{position:absolute;inset:0;border-radius:50%;background:var(--pictureFill);display:grid;place-items:center;color:var(--pictureInk);box-shadow:var(--faceShadow)}
.groupEmpty svg{width:54%;height:54%;fill:currentColor}
.chatBadge{position:absolute!important;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px;background:var(--brand)!important;display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.28)}
.chatBadge svg{width:12px;height:12px;fill:#fff}
.groupLine{display:flex;align-items:center;gap:5px;min-width:0;font-size:13px;font-weight:700;line-height:18px;color:var(--ink)}
.groupLine svg{flex:none;width:15px;height:15px;fill:currentColor}
.groupLine span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`;

const piece = (tag: string, className: string): HTMLElement => Object.assign(document.createElement(tag), { className });
const peopleIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${peoplePath}"/></svg>`;

export function groupFaces(room: CardRoom, platform: string, size = 48): HTMLElement {
  const holder = piece("div", "groupFaces");
  holder.style.setProperty("--group", `${size}px`);
  holder.dataset.faces = String(room.faces.length);
  holder.append(...room.faces.map(({ name, pictureUrl }) => wearFace(piece("div", "groupFace"), name, pictureUrl)));
  if (!room.faces.length) {
    const empty = piece("div", "groupEmpty");
    empty.innerHTML = peopleIcon;
    holder.append(empty);
  }
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform);
  if (brand) {
    const badge = piece("div", "chatBadge");
    badge.style.setProperty("--brand", brand.background);
    badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
    holder.append(badge);
  }
  return holder;
}

export function groupLine(room: CardRoom, also = ""): HTMLElement {
  const line = piece("div", "groupLine");
  line.innerHTML = peopleIcon;
  line.append(Object.assign(document.createElement("span"), { textContent: [roomWords(room), also].filter(Boolean).join(" \u00b7 ") }));
  return line;
}
