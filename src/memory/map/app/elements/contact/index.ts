import { wearFace } from "../../cards/wearFace.ts";
import { piece, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

export const contactElement: RichElement<"contact"> = {
  draw: ({ name }) => rowOf(name ? wearFace(piece("span", "sentIcon"), name, null) : "person", name ?? "A contact", "Contact"),
  mark: () => ({ glyph: "person" }),
};
