import { partWords } from "../../../../../media/content/words.ts";
import { piece } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const eventElement: RichElement<"event"> = {
  css: `.sentHappened{font-size:13.5px;font-weight:500;font-style:italic;line-height:18px}
.sentEdited{font-size:12px;font-weight:500;line-height:15px}`,
  draw: (part) => (part.sort === "edited" ? piece("div", "sentEdited", "Edited") : piece("div", "sentHappened", partWords(part))),
  mark: () => ({ glyph: "more" }),
};
