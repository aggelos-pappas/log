import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { partWords, sizeText } from "../../../../../media/content/words.ts";
import { pictureInto } from "../../cards/pictureSlot.ts";
import { glyph } from "../glyphs.ts";
import { piece, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

function fileOf(part: ContentPartOf<"file">): HTMLElement {
  const ending = /\.(\w{1,5})$/.exec(part.name ?? "")?.[1]?.toUpperCase();
  const icon = piece("span", "sentIcon", ending ?? "");
  if (!ending) icon.append(glyph("file"));
  if (part.pictureUrl) pictureInto(icon, part.pictureUrl, { shown: () => icon.replaceChildren() });
  return rowOf(icon, part.name ?? partWords(part), [ending ? "File" : "", sizeText(part.size)].filter(Boolean).join(" \u00b7 "), part.url);
}

export const fileElement: RichElement<"file"> = {
  draw: fileOf,
  mark: () => ({ glyph: "file" }),
};
