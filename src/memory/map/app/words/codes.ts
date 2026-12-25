import type { NameCode, NameKind } from "./types.ts";

export const codeSource = String.raw`<(?:(?<mark>@!?|@&|#)(?<id>\w{5,25})(?:\|(?<label>[^>]*))?|(?<moving>a?):(?<emoji>\w+):(?<emojiId>\d{5,25})|t:(?<when>-?\d{1,13})(?::(?<style>[tTdDfFR]))?|\/(?<command>[^:>]+):\d+|id:(?<guide>\w+))>`;

export const firstLetter = (name: string): string => ([...name.replace(/^[^\p{L}\p{N}]+/u, "")][0] ?? "?").toUpperCase();

const codeWidth = 10;

export const kindOfMark = (mark: string): NameKind => (mark === "#" ? "channel" : mark === "@&" ? "role" : "person");

export function codesIn(text: string | null | undefined): NameCode[] {
  return [...(text ?? "").matchAll(new RegExp(codeSource, "g"))].flatMap(({ groups }) => (groups?.mark && groups.id ? [{ kind: kindOfMark(groups.mark), id: groups.id }] : []));
}

export function clipWords(text: string, most: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  let kept = "";
  let room = most;
  let from = 0;
  for (const match of [...flat.matchAll(new RegExp(codeSource, "g")), null]) {
    const plain = flat.slice(from, match?.index ?? flat.length);
    if (plain.length > room) return `${kept}${plain.slice(0, Math.max(0, room - 1)).replace(/[\ud800-\udbff]$/, "").trimEnd()}…`;
    kept += plain;
    room -= plain.length;
    if (!match) break;
    if (room < codeWidth) return `${kept.trimEnd()}…`;
    kept += match[0];
    room -= codeWidth;
    from = match.index + match[0].length;
  }
  return kept;
}
