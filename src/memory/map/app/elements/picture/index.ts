import type { ContentPart, ContentPartOf } from "../../../../../media/content/types.ts";
import { lengthText, partWords } from "../../../../../media/content/words.ts";
import { soundReady } from "../../api.ts";
import { pictureInto } from "../../cards/pictureSlot.ts";
import { glyph } from "../glyphs.ts";
import { grew, piece, pressed } from "../kit.ts";
import type { RichElement } from "../types.ts";

export type Visual = ContentPartOf<"picture"> | ContentPartOf<"gif"> | ContentPartOf<"video">;

const mostVisuals = 4;

export const isVisual = (part: ContentPart): part is Visual => part.kind === "picture" || part.kind === "gif" || part.kind === "video";

function fitTo(element: HTMLElement, ready: string): void {
  const probe = new Image();
  probe.onload = () => {
    if (!probe.naturalWidth || !probe.naturalHeight) return;
    element.style.setProperty("--ratio", String(Math.max(0.75, Math.min(2.4, probe.naturalWidth / probe.naturalHeight))));
    grew(element);
  };
  probe.src = ready;
}

function playIn(visual: HTMLElement, url: string): void {
  void soundReady(url).then((ready) => {
    if (!ready) return;
    const video = Object.assign(document.createElement("video"), { src: ready, controls: true, autoplay: true, playsInline: true });
    video.addEventListener("pointerdown", (event) => event.stopPropagation());
    visual.append(video);
  });
}

function visualOf(part: Visual, alone: boolean): HTMLElement {
  const visual = piece("div", "sentVisual");
  visual.setAttribute("role", "img");
  visual.setAttribute("aria-label", part.text ?? partWords(part));
  if (part.width && part.height) visual.style.setProperty("--ratio", String(Math.max(0.75, Math.min(2.4, part.width / part.height))));
  if (part.kind === "video" && part.round) visual.dataset.round = "";
  const marks = (): HTMLElement[] => {
    const chip = [part.once ? "View once" : "", part.kind === "gif" ? "GIF" : part.kind === "video" ? lengthText(part.durationMs) : ""].filter(Boolean).join(" \u00b7 ");
    const playable = part.kind === "video" && part.url?.startsWith("/api/") ? part.url : null;
    const play = part.kind === "video" ? piece(playable ? "button" : "div", "sentPlay") : null;
    play?.append(glyph("play"));
    if (play && playable) {
      play.setAttribute("aria-label", "Play the video");
      pressed(play, () => playIn(visual, playable));
    }
    return [...(play ? [play] : []), ...(chip ? [piece("span", "sentChip", chip)] : [])];
  };
  const missing = (): void => {
    visual.dataset.missing = "";
    visual.replaceChildren(partWords(part));
  };
  visual.append(...marks());
  if (!part.pictureUrl) {
    missing();
    return visual;
  }
  pictureInto(visual, part.pictureUrl, {
    missing,
    shown: (ready) => {
      delete visual.dataset.missing;
      visual.replaceChildren(...marks());
      if (alone && !(part.width && part.height)) fitTo(visual, ready);
    },
  });
  return visual;
}

export function visualsOf(parts: readonly Visual[]): HTMLElement {
  const grid = piece("div", "sentVisuals");
  const shown = parts.slice(0, mostVisuals).map((part) => visualOf(part, parts.length === 1));
  if (parts.length > 1) grid.dataset.many = "";
  if (parts.length > mostVisuals) shown.at(-1)!.append(piece("span", "sentMore", `+${parts.length - mostVisuals}`));
  grid.append(...shown);
  return grid;
}

export const pictureElement: RichElement<"picture"> = {
  css: `.sentVisuals{display:grid;gap:4px;width:300px;border-radius:14px;overflow:hidden}
.sentVisuals[data-many]{grid-template-columns:repeat(2,minmax(0,1fr))}
.sentVisual{position:relative;display:block;width:100%;min-height:72px;max-height:300px;aspect-ratio:var(--ratio,1.5);background:var(--pictureFill) center/cover no-repeat;overflow:hidden}
.sentVisuals[data-many] .sentVisual{aspect-ratio:1.15}
.sentVisuals[data-many] .sentVisual:first-child:nth-last-child(odd){grid-column:1/-1;aspect-ratio:2}
.sentVisual[data-missing]{display:grid;place-items:center;padding:10px 14px;box-sizing:border-box;color:var(--pictureInk);font-size:13.5px;font-weight:600;line-height:18px;text-align:center}
.sentVisual[data-round]{width:170px;aspect-ratio:1;border-radius:50%}
.sentVisual[data-round] .sentChip{left:50%;bottom:14px;transform:translateX(-50%)}
.sentVisuals:has(>.sentVisual[data-round]){border-radius:0;overflow:visible}
.sentVisual video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.sentMore{position:absolute;inset:0;z-index:2;display:grid;place-items:center;background:rgba(0,0,0,.5);color:#fff;font-size:22px;font-weight:700}`,
  draw: (part) => visualsOf([part]),
  mark: () => ({ glyph: "picture" }),
};

export const gifElement: RichElement<"gif"> = { draw: (part) => visualsOf([part]), mark: () => ({ glyph: "picture" }) };

export const videoElement: RichElement<"video"> = { draw: (part) => visualsOf([part]), mark: () => ({ glyph: "camera" }) };
