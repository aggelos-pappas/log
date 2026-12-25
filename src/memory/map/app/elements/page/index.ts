import { pictureInto } from "../../cards/pictureSlot.ts";
import { piece } from "../kit.ts";
import type { LinkPreview } from "../../cards/types.ts";

export const pageCss = `.linkEmbed{grid-column:2 / -1;margin-top:12px;min-width:0}
.linkCard{display:block;border-radius:16px;overflow:hidden;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);text-decoration:none;font-family:"Satoshi",sans-serif}
.linkImage{height:160px;background:var(--well) center/cover no-repeat}
.linkImage[hidden]{display:none}
.linkBody{padding:11px 14px 13px}
.linkHost{font-size:12px;font-weight:600;line-height:16px;color:var(--ink)}
.linkTitle{margin-top:3px;font-size:15px;font-weight:700;line-height:20px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.linkDesc{margin-top:4px;font-size:14px;font-weight:500;line-height:19px;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.sent .linkImage{height:130px}
.sent .linkBody{padding:8px 12px 10px}
.sent .linkTitle{margin-top:1px;font-size:14px;line-height:18px}
.sent .linkDesc{margin-top:2px;font-size:12.5px;line-height:16px}`;

function pageCard(preview: LinkPreview): HTMLElement {
  const card = document.createElement("a");
  card.className = "linkCard";
  card.href = preview.href;
  card.target = "_blank";
  card.rel = "noopener noreferrer";
  const image = piece("div", "linkImage");
  image.hidden = !preview.image;
  if (preview.image) pictureInto(image, preview.image, { missing: () => (image.hidden = true) });
  const body = piece("div", "linkBody");
  body.append(piece("div", "linkHost", preview.host));
  if (preview.title) body.append(piece("div", "linkTitle", preview.title));
  if (preview.description) body.append(piece("div", "linkDesc", preview.description));
  card.append(image, body);
  return card;
}

export function pageOf(preview: LinkPreview): HTMLElement {
  const root = piece("div", "linkEmbed");
  root.append(pageCard(preview));
  return root;
}
