import { askedStart } from "../start.ts";

const most = 88;
const share = 0.1;
const least = 20;
const clearFrom = 0.82;
const steps = 8;

export function fadeRoom(length: number): number {
  return Math.max(least, Math.min(most, length * share)) * clearFrom;
}

function eased(at: number): number {
  return at * at * (3 - 2 * at);
}

function fadeAlong(toward: "right" | "bottom", size: string): string {
  const inward = Array.from({ length: steps + 1 }, (_, step) => ({ seen: eased(step / steps).toFixed(3), at: (step / steps).toFixed(3) }));
  const near = inward.map(({ seen, at }) => `rgba(0,0,0,${seen}) calc(${size}*${at})`);
  const far = [...inward].reverse().map(({ seen, at }) => `rgba(0,0,0,${seen}) calc(100% - ${size}*${at})`);
  return `linear-gradient(to ${toward},${[...near, ...far].join(",")})`;
}

const fading = "#mapCanvas,.placedCards,.mapDots,.mapNames,.lensLayer,.mapOpenedLayer";
const sides = `clamp(${least}px,${share * 100}vw,${most}px)`;
const ends = `clamp(${least}px,${share * 100}vh,${most}px)`;

export const edgeFadeCss = askedStart().ground ? `${fading}{-webkit-mask-image:${fadeAlong("right", sides)},${fadeAlong("bottom", ends)};mask-image:${fadeAlong("right", sides)},${fadeAlong("bottom", ends)};-webkit-mask-composite:source-in;mask-composite:intersect}
.screenBar,.mapPlate,body[data-map-open] .screenBack{box-shadow:0 0 0 .5px var(--wellRing),0 2px 7px rgba(0,0,0,.14)}` : "";
