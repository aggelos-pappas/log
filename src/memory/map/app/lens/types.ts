export interface LensCard {
  x: number;
  y: number;
  width: number;
  height: number;
  lift: number;
  liftSpeed: number;
  come: number;
  flying: boolean;
}

export interface LensPose {
  offsetX: number;
  offsetY: number;
  scale: number;
  opacity: number;
  blur: number;
}

export interface LensPointer {
  x: number;
  y: number;
  inside: boolean;
}
