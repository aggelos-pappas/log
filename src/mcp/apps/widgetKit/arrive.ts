export interface SpringShape {
  mass: number;
  stiffness: number;
  damping: number;
}

export const ARRIVE_SPRING: SpringShape = { mass: 1, stiffness: 256, damping: 19.2 };

export const ARRIVE = { from: 0.8, haze: 10, hazeSeconds: 0.3, contentDelay: 0.15, contentSeconds: 0.4, contentHaze: 3, stagger: 0.18 };

export function springEasing({ mass, stiffness, damping }: SpringShape): { time: number; easing: string } {
  const omega = Math.sqrt(Math.max(1, stiffness) / Math.max(0.05, mass));
  const zeta = Math.max(0.05, damping / (2 * Math.sqrt(Math.max(1, stiffness) * Math.max(0.05, mass))));
  const time = Math.min(3, Math.max(0.15, Math.log(500) / (Math.min(zeta, 1) * omega)));
  const at = (t: number): number => {
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
    }
    return 1 - Math.exp(-omega * t) * (1 + omega * t);
  };
  const steps = 24;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : Number(at((time * i) / steps).toFixed(3))));
  return { time: Number(time.toFixed(3)), easing: `linear(${points.join(",")})` };
}

export function arriveCss(card: string, content: string, most = 12): string {
  const { time, easing } = springEasing(ARRIVE_SPRING);
  const delays = Array.from({ length: most }, (_, at) => {
    const wait = (at * ARRIVE.stagger).toFixed(2);
    const after = (at * ARRIVE.stagger + ARRIVE.contentDelay).toFixed(2);
    return `${card}:nth-child(${at + 1}){animation-delay:${wait}s,${wait}s}${card}:nth-child(${at + 1}) ${content}{animation-delay:${after}s}`;
  }).join("");
  return [
    `${card}{transform-origin:50% 60%;animation:logCardGrow ${time}s ${easing} backwards,logCardHaze ${ARRIVE.hazeSeconds}s ease-out backwards}`,
    `${card} ${content}{animation:logCardContent ${ARRIVE.contentSeconds}s cubic-bezier(.22,1,.36,1) backwards}`,
    delays,
    `@keyframes logCardGrow{from{scale:${ARRIVE.from}}to{scale:1}}`,
    `@keyframes logCardHaze{from{opacity:0;filter:blur(${ARRIVE.haze}px)}to{opacity:1;filter:none}}`,
    `@keyframes logCardContent{from{opacity:0;filter:blur(${ARRIVE.contentHaze}px)}to{opacity:1;filter:none}}`,
    `@media (prefers-reduced-motion:reduce){${card},${card} ${content}{animation:none}}`,
  ].join("\n");
}
