import { partWords } from "../../../../../media/content/words.ts";
import { rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const unknownElement: RichElement<"unknown"> = {
  draw: (part) => rowOf("more", partWords(part)),
  mark: () => ({ glyph: "more" }),
};
