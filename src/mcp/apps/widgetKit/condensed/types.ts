import type { LineMark } from "../../../../memory/map/app/elements/line.ts";

export const CONDENSED_RADIUS = 28;
export const CONDENSED_MOST_HEIGHT = 280;
export const CONDENSED_MOST_LINES = 2;

export interface CondensedBadge {
  background: string;
  viewBox: string;
  path: string;
}

export interface CondensedFace {
  letter?: string;
  tint?: string;
  picture?: string | null;
  load?: () => Promise<string | null>;
  square?: boolean;
  app?: CondensedBadge | null;
  badge?: CondensedBadge | null;
  faces?: readonly CondensedFace[];
}

export interface CondensedLine {
  who?: string | null;
  text: string;
  marks?: readonly LineMark[];
}

export interface CondensedWords {
  title: string;
  where?: string | null;
  group?: boolean;
  age?: string | null;
  lines: readonly CondensedLine[];
  more?: string | null;
  face?: CondensedFace | null;
}

export interface CondensedMoves {
  layout: "stage" | "flow";
  opened: () => void;
  folded: () => void;
  front?: () => GrowthRect | null;
  leaves?: () => Leaving | null;
  near?: () => void;
  closer?: boolean;
}

export interface GrowthRect {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

export interface GrowthPose extends GrowthRect {
  opacity: number;
}

export interface GrowthBody {
  cloneNode: (deep: boolean) => unknown;
}

export interface Leaving {
  body: GrowthBody;
  begin: () => void;
  done: () => void;
}

export type GrowthTarget = () => GrowthRect | null;

export interface Growth {
  lift: () => void;
  tell: (said: string) => boolean;
  waiting: () => boolean;
  into: (target: GrowthTarget, body?: GrowthBody | null) => Promise<void>;
  hold: (from: GrowthRect, face: GrowthBody) => void;
  back: (from: GrowthRect, to: GrowthTarget, body?: GrowthBody | null) => Promise<void>;
  pose: () => GrowthPose | null;
  stop: () => void;
}
