export type RingTurn = 1 | -1;

export interface RingView {
  width: number;
  height: number;
  out: number;
}

export interface RingPlace {
  rest: number;
  angle: number;
  born: number;
}

export interface RingPose {
  offsetX: number;
  offsetY: number;
  scale: number;
  order: number;
  opacity: number;
  badge: number;
  blur: number;
}

export interface RingTrip {
  kind: "arrive" | "leave";
  elapsed: number;
  seenAt: number;
  delay: number;
  from: RingPlace;
  angleTo: number;
  few: boolean;
  turn: RingTurn;
  collapseAt: number;
  finish: (finished: boolean) => void;
}
