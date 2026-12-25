export const CONDENSED_MOST_HEIGHT = 280;
export const CONDENSED_MOST_LINES = 2;

export interface CondensedBadge {
  background: string;
  viewBox: string;
  path: string;
}

export interface CondensedFace {
  letter?: string;
  picture?: string | null;
  square?: boolean;
  app?: CondensedBadge | null;
  badge?: CondensedBadge | null;
}

export interface CondensedLine {
  who?: string | null;
  text: string;
}

export interface CondensedWords {
  title: string;
  where?: string | null;
  age?: string | null;
  lines: readonly CondensedLine[];
  more?: string | null;
  face?: CondensedFace | null;
}

export interface CondensedMoves {
  layout: "stage" | "flow";
  opened: () => void;
  folded: () => void;
  closer?: boolean;
}
