import { partWords } from "../../../../../media/content/words.ts";
import { rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const paymentElement: RichElement<"payment"> = {
  draw: (part) => rowOf("money", partWords(part), "Payment"),
  mark: () => ({ glyph: "money" }),
};
