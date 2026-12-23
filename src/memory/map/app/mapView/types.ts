import type { LogMapGrouping, LogMapKind } from "../../types.ts";

export type { LogMapGrouping };

export interface MapItem {
  id: string;
  kind: LogMapKind;
  title: string;
  about: string;
  at: string | null;
  topic: string;
  app: string;
  platform: string | null;
  person: string | null;
  pictureUrl: string | null;
}

export interface MapGroup {
  title: string;
  topics: string[];
}

export interface MapAnswer {
  items: MapItem[];
  groups: MapGroup[];
  rev: string;
}

export interface MapLine {
  who: string | null;
  mine: boolean;
  text: string;
  at: string | null;
}

export interface MapItemDetail {
  id: string;
  body: string;
  place: string;
  lines: MapLine[];
}

export interface Point {
  x: number;
  y: number;
}

export interface MapPart extends Point {
  key: string;
  title: string;
  land: number;
  members: number[];
  radius: number;
}

export interface MapLand extends Point {
  key: string;
  title: string;
  parts: number[];
  count: number;
  radius: number;
  name: Point;
}

export interface MapLayout {
  spots: Point[];
  parts: MapPart[];
  lands: MapLand[];
  center: Point;
  extent: number;
}

export type MapPlace = { kind: "all" } | { kind: "land"; land: number } | { kind: "part"; land: number; part: number } | { kind: "found"; words: string; members: number[] };
