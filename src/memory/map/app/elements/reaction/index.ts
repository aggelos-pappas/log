import { partWords } from "../../../../../media/content/words.ts";
import { piece, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const reactionElement: RichElement<"reaction"> = {
  css: `.sentEmoji{font-size:34px;line-height:40px}`,
  draw: (part) => (part.emoji ? piece("div", "sentEmoji", part.emoji) : rowOf("smile", partWords(part))),
  mark: () => ({ glyph: "smile" }),
};
