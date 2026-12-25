import { contentOf } from "../../../../media/content/index.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { clipWords } from "../words/codes.ts";
import type { CardSent } from "./sentTypes.ts";

const textMost = 900;

export function sentOf(messageKey: string, said: string, most = textMost): CardSent {
  const { words, parts, thin } = contentOf(openDatabase(defaultDbPath()), messageKey, said);
  return { key: messageKey, text: words.length > most ? clipWords(words, most) : words, parts, thin };
}
