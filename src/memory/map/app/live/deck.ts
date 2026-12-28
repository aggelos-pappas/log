export const shownDeep = 3;
export const heldMost = 6;

export interface DeckPlace {
  slot: number;
  depth: number;
  unseen: boolean;
}

export function deckPlace(at: number, raised: number): DeckPlace {
  const front = Math.max(0, Math.min(shownDeep - 1, raised));
  return { slot: Math.min(at, shownDeep), depth: at < shownDeep ? Math.abs(at - front) : shownDeep, unseen: at >= shownDeep };
}
