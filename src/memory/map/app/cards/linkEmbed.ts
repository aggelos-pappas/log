import { cssUrl } from "./imageUrl.ts";
import type { LinkPreview } from "./types.ts";

export const linkEmbedCss = `.linkEmbed{grid-column:2 / -1;margin-top:12px;min-width:0}
.linkCard{display:block;border-radius:16px;overflow:hidden;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);text-decoration:none;font-family:"Satoshi",sans-serif}
.linkImage{height:160px;background:var(--well) center/cover no-repeat}
.linkImage[hidden]{display:none}
.linkBody{padding:11px 14px 13px}
.linkHost{font-size:12px;font-weight:600;line-height:16px;color:var(--ink)}
.linkTitle{margin-top:3px;font-size:15px;font-weight:700;line-height:20px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.linkDesc{margin-top:4px;font-size:14px;font-weight:500;line-height:19px;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}`;

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function linkCardReady(preview: LinkPreview): HTMLElement {
  const card = document.createElement("a");
  card.className = "linkCard";
  card.href = preview.href;
  card.target = "_blank";
  card.rel = "noopener noreferrer";
  const image = part("div", "linkImage");
  image.hidden = !preview.image;
  if (preview.image) image.style.backgroundImage = cssUrl(preview.image);
  const body = part("div", "linkBody");
  body.append(part("div", "linkHost", preview.host));
  if (preview.title) body.append(part("div", "linkTitle", preview.title));
  if (preview.description) body.append(part("div", "linkDesc", preview.description));
  card.append(image, body);
  return card;
}

export function linkEmbed(preview: LinkPreview): HTMLElement {
  const root = part("div", "linkEmbed");
  root.append(linkCardReady(preview));
  return root;
}
