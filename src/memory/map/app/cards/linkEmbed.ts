import { cssUrl } from "./imageUrl.ts";
import { whenWanted } from "./lazy.ts";
import type { LinkPreview } from "./types.ts";

export const linkEmbedCss = `.linkEmbed{grid-column:2 / -1;margin-top:12px;min-width:0}
.linkEmbed[data-state="failed"]{display:none}
.linkSkeleton{height:84px;border-radius:16px;background:rgba(255,255,255,.06)}
.linkCard{display:block;border-radius:16px;overflow:hidden;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12);color:#E7E9EA;text-decoration:none;font-family:"Satoshi",sans-serif}
.linkImage{height:160px;background:rgba(255,255,255,.06) center/cover no-repeat}
.linkImage[hidden]{display:none}
.linkBody{padding:11px 14px 13px}
.linkHost{font-size:12px;font-weight:600;line-height:16px;color:#71767B}
.linkTitle{margin-top:3px;font-size:15px;font-weight:700;line-height:20px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.linkDesc{margin-top:4px;font-size:14px;font-weight:500;line-height:19px;color:rgba(231,233,234,.75);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}`;

const linkPattern = /https?:\/\/[^\s<>()]+/i;

export function firstLink(text: string | null | undefined): string | null {
  const match = (text ?? "").match(linkPattern);
  return match ? match[0].replace(/[.,;:!?]+$/, "") : null;
}

export async function loadLinkPreview(href: string): Promise<LinkPreview | null> {
  const answer = await fetch(`/api/x/link?href=${encodeURIComponent(href)}`);
  if (!answer.ok) return null;
  const body = (await answer.json()) as { preview?: LinkPreview | null };
  return body.preview ?? null;
}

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

export function linkEmbed(href: string): HTMLElement {
  const root = document.createElement("div");
  root.className = "linkEmbed";
  root.dataset.state = "loading";
  root.append(part("div", "linkSkeleton"));
  whenWanted(root, () => {
    loadLinkPreview(href)
      .then((preview) => {
        if (!preview) {
          root.dataset.state = "failed";
          return;
        }
        root.dataset.state = "ready";
        root.replaceChildren(linkCardReady(preview));
      })
      .catch(() => {
        root.dataset.state = "failed";
      });
  });
  return root;
}
