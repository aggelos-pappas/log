import type { ContentKind, ContentPartOf } from "../../../../media/content/types.ts";
import type { CardSent } from "../cards/sentTypes.ts";
import type { GlyphName } from "./glyphs.ts";
import type { MarkTone } from "./line.ts";

export type SentWords = Pick<CardSent, "text" | "parts">;

export interface ElementLook {
  words: (text: string) => HTMLElement;
  inside: (sent: SentWords) => HTMLElement[];
}

export interface ElementMark {
  glyph: GlyphName;
  tone?: MarkTone;
}

export interface RichElement<Kind extends ContentKind> {
  css?: string;
  draw: (part: ContentPartOf<Kind>, look: ElementLook) => HTMLElement;
  mark: (part: ContentPartOf<Kind>) => ElementMark;
}

export type RichElements = { readonly [Kind in ContentKind]: RichElement<Kind> };
