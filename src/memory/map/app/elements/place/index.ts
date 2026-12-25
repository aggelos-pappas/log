import { rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const placeElement: RichElement<"place"> = {
  draw: ({ title, text, sort, url }) => rowOf("pin", title ?? (sort === "live" ? "Live location" : "Location"), text ?? (title && sort === "live" ? "Sharing live" : ""), url),
  mark: () => ({ glyph: "pin" }),
};
