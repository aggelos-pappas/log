import { partWords } from "../../../../../media/content/words.ts";
import { rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const unreadableElement: RichElement<"unreadable"> = {
  draw: (part) => rowOf("lock", partWords(part), part.text),
  mark: () => ({ glyph: "lock" }),
};
