import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { partWords } from "../../../../../media/content/words.ts";
import { pictureInto } from "../../cards/pictureSlot.ts";
import { grew, piece, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

function stickerOf(part: ContentPartOf<"sticker">): HTMLElement {
  const sticker = piece("div", "sentSticker");
  sticker.title = partWords(part);
  const missing = (): void => {
    sticker.dataset.missing = "";
    sticker.textContent = part.emoji ?? "";
    if (!part.emoji) sticker.replaceChildren(rowOf("smile", partWords(part)));
    grew(sticker);
  };
  if (!part.pictureUrl) {
    missing();
    return sticker;
  }
  pictureInto(sticker, part.pictureUrl, {
    missing,
    shown: () => {
      delete sticker.dataset.missing;
      sticker.replaceChildren();
    },
  });
  return sticker;
}

export const stickerElement: RichElement<"sticker"> = {
  css: `.sentSticker{position:relative;width:132px;height:132px;background:center/contain no-repeat;border-radius:14px}
.sentSticker[data-missing]{display:grid;place-items:center;width:auto;height:auto;font-size:44px;line-height:52px}`,
  draw: stickerOf,
  mark: () => ({ glyph: "smile" }),
};
