import type { ContentKind, ContentPart, ContentPartOf } from "../../../../media/content/types.ts";
import { partsSaid } from "../../../../media/content/words.ts";
import { pictureHere } from "../cards/imageUrl.ts";
import type { CardSent } from "../cards/sentTypes.ts";
import { callElement } from "./call/index.ts";
import { checklistElement } from "./checklist/index.ts";
import { contactElement } from "./contact/index.ts";
import { contentSoon } from "./contents.ts";
import { eventElement } from "./event/index.ts";
import { fileElement } from "./file/index.ts";
import { forwardElement } from "./forward/index.ts";
import { glyphs } from "./glyphs.ts";
import { grew, kitCss, piece } from "./kit.ts";
import { linkElement, linkMark, linkOf, linkWords } from "./link/index.ts";
import { markCss } from "./line.ts";
import type { LineMark, SentLine } from "./line.ts";
import { paymentElement } from "./payment/index.ts";
import { gifElement, isVisual, pictureElement, videoElement, visualsOf } from "./picture/index.ts";
import { placeElement } from "./place/index.ts";
import { planOf } from "./plan.ts";
import { pollElement } from "./poll/index.ts";
import { postElement } from "./post/index.ts";
import { reactionElement } from "./reaction/index.ts";
import { stickerElement } from "./sticker/index.ts";
import type { ElementLook, RichElement, RichElements, SentWords } from "./types.ts";
import { unknownElement } from "./unknown/index.ts";
import { unreadableElement } from "./unreadable/index.ts";
import { audioElement, voiceNoteElement } from "./voiceNote/index.ts";
import { waiting } from "./wait.ts";

export type SentLook = Pick<ElementLook, "words">;

export const ELEMENTS: RichElements = {
  picture: pictureElement,
  gif: gifElement,
  video: videoElement,
  sticker: stickerElement,
  voiceNote: voiceNoteElement,
  audio: audioElement,
  file: fileElement,
  post: postElement,
  link: linkElement,
  forward: forwardElement,
  poll: pollElement,
  checklist: checklistElement,
  place: placeElement,
  contact: contactElement,
  call: callElement,
  event: eventElement,
  reaction: reactionElement,
  payment: paymentElement,
  unreadable: unreadableElement,
  unknown: unknownElement,
};

export const elementsCss = [`.sent{display:grid;grid-template-columns:minmax(0,1fr);justify-items:start;gap:7px;min-width:0;max-width:100%}
.sent>*{grid-column:1/-1!important;max-width:100%;box-sizing:border-box}
.sent .linkEmbed,.sent .xEmbed{width:300px;max-width:100%;margin:0!important}
.sent .linkCard,.sent .xPost{border-radius:12px}
.sent .embedWait{width:300px;margin:0!important}`, kitCss, ...Object.values(ELEMENTS).map(({ css }) => css ?? ""), markCss].filter(Boolean).join("\n");

const elementOf = <Kind extends ContentKind>(part: ContentPartOf<Kind>): RichElement<Kind> => ELEMENTS[part.kind as Kind];

export const drawPart = (part: ContentPart, look: ElementLook): HTMLElement => elementOf(part).draw(part, look);

const isEdited = (part: ContentPart): boolean => part.kind === "event" && part.sort === "edited";

function piecesOf(sent: SentWords, look: ElementLook): HTMLElement[] {
  const { text, links, parts } = planOf(sent);
  const draw = (some: readonly ContentPart[]): HTMLElement[] => some.map((part) => drawPart(part, look));
  const visuals = parts.filter(isVisual);
  const rest = parts.filter((part) => !isVisual(part) && !isEdited(part));
  return [
    ...draw(rest.filter(({ kind }) => kind === "forward")),
    ...(visuals.length ? [visualsOf(visuals)] : []),
    ...(text ? [look.words(text)] : []),
    ...draw(rest.filter(({ kind }) => kind !== "forward")),
    ...links.map(linkOf),
    ...draw(parts.filter(isEdited)),
  ];
}

function partMark(part: ContentPart, words: string): LineMark {
  const { glyph, tone } = elementOf(part).mark(part);
  const url = "pictureUrl" in part ? part.pictureUrl : undefined;
  return { icon: glyphs[glyph], words, ...(tone ? { tone } : {}), ...(url ? { load: () => pictureHere(url) } : {}) };
}

export function lineOf(sent: SentWords): SentLine {
  const { text, links, parts } = planOf(sent);
  return { text, marks: [...partsSaid(parts).map(({ part, words }) => partMark(part, words)), ...links.map((href) => ({ icon: glyphs[linkMark.glyph], words: linkWords(href) }))] };
}

const empty = (sent: CardSent): boolean => !sent.text && sent.parts.every((part) => part.kind === "unknown" || (part.kind === "file" && !part.name));

export function drawSent(sent: CardSent, look: SentLook): HTMLElement {
  const holder = piece("div", "sent");
  const { key } = sent;
  const inside = (given: SentWords): HTMLElement[] => piecesOf(given, { ...look, inside });
  if (!sent.thin || !key) {
    holder.append(...inside(sent));
    return holder;
  }
  holder.append(...(empty(sent) ? [waiting()] : inside(sent)));
  void contentSoon(key).then(async (content) => {
    const next = content && { text: content.words, parts: content.parts };
    const changed = next && (JSON.stringify(next.parts) !== JSON.stringify(sent.parts) || next.text !== sent.text);
    if (next && changed) await Promise.all(next.parts.map((part) => ("pictureUrl" in part && part.pictureUrl ? pictureHere(part.pictureUrl) : null)));
    if (!changed && !empty(sent)) return;
    holder.replaceChildren(...inside(next ?? sent));
    grew(holder);
  });
  return holder;
}
