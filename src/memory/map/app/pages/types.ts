export interface CardSize {
  width: number;
  height: number;
}

export interface PageArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PageSpot {
  x: number;
  y: number;
}

export interface PageLayout {
  zoom: number;
  spots: PageSpot[];
}

export type PageAlign = "middle" | "top" | "around";

export interface PushDeps {
  active: () => boolean;
  turn: (by: 1 | -1) => boolean;
  keeps?: (by: 1 | -1) => boolean;
}
