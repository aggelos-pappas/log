import { cornerExponentOf } from "./cornerShape.ts";

export interface RingShape {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
  turn: number;
  lean: number;
}

interface Ring {
  shape: () => RingShape | null;
  contact: () => { x: number; y: number };
  startedAt: number;
  sparkles: { angle: number; offset: number; size: number; delay: number }[];
}

const ringSeconds = 0.82;
const frontEase = 1.65;
const ellipseStretch = 1.22;
const frontOvershoot = 42;
const bandWidth = 64;
const fadeFrom = 0.7;
const sparkleCount = 18;
const rimGlowWidth = 2.5;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.createElement("canvas");
const context = canvas.getContext("2d")!;
const rings = new Set<Ring>();


const lightDensity = 0.5;
let version = 0;

export function lightNow(): { canvas: HTMLCanvasElement; version: number; lit: boolean } {
  return { canvas, version, lit: "dirty" in canvas.dataset };
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const cornerSteps = 16;

function tilted(shape: RingShape): void {
  if (!shape.turn && !shape.lean) return;
  const centerX = shape.left + shape.width / 2;
  const centerY = shape.top + shape.height / 2;
  context.translate(centerX, centerY);
  context.rotate(shape.turn);
  context.transform(1, 0, shape.lean, 1, 0, 0);
  context.translate(-centerX, -centerY);
}

function roundedRect(shape: RingShape): void {
  const r = Math.min(shape.radius, shape.width / 2, shape.height / 2);
  const left = shape.left;
  const top = shape.top;
  const right = shape.left + shape.width;
  const bottom = shape.top + shape.height;
  const power = 2 / cornerExponentOf(shape.width, shape.height, shape.radius);
  const unit = (t: number): [number, number] => [Math.pow(Math.cos(t), power), Math.pow(Math.sin(t), power)];
  context.beginPath();
  context.moveTo(left + r, top);
  context.lineTo(right - r, top);
  for (let i = 0; i <= cornerSteps; i++) {
    const [x, y] = unit((Math.PI / 2) * (1 - i / cornerSteps));
    context.lineTo(right - r + r * x, top + r - r * y);
  }
  context.lineTo(right, bottom - r);
  for (let i = 0; i <= cornerSteps; i++) {
    const [x, y] = unit((Math.PI / 2) * (i / cornerSteps));
    context.lineTo(right - r + r * x, bottom - r + r * y);
  }
  context.lineTo(left + r, bottom);
  for (let i = 0; i <= cornerSteps; i++) {
    const [x, y] = unit((Math.PI / 2) * (1 - i / cornerSteps));
    context.lineTo(left + r - r * x, bottom - r + r * y);
  }
  context.lineTo(left, top + r);
  for (let i = 0; i <= cornerSteps; i++) {
    const [x, y] = unit((Math.PI / 2) * (i / cornerSteps));
    context.lineTo(left + r - r * x, top + r - r * y);
  }
  context.closePath();
}

export function lightRing(shape: () => RingShape | null, contact: () => { x: number; y: number }): void {
  if (reducedMotion.matches) return;
  const sparkles = Array.from({ length: sparkleCount }, () => ({ angle: Math.random() * Math.PI * 2, offset: (Math.random() - 0.5) * bandWidth, size: 0.6 + Math.random() * 1.4, delay: Math.random() * 0.25 }));
  rings.add({ shape, contact, startedAt: performance.now(), sparkles });
}

function drawRing(ring: Ring, now: number): boolean {
  const age = (now - ring.startedAt) / 1000;
  const t = Math.min(1, age / ringSeconds);
  if (t >= 1) return false;
  const shape = ring.shape();
  if (!shape || shape.width <= 0 || shape.height <= 0) return true;
  const contact = ring.contact();
  const reachX = Math.max(contact.x - shape.left, shape.left + shape.width - contact.x);
  const reachY = Math.max(contact.y - shape.top, shape.top + shape.height - contact.y) * ellipseStretch;
  const reach = Math.hypot(reachX, reachY);
  const front = (1 - Math.pow(1 - t, frontEase)) * (reach + frontOvershoot);
  const strength = 1 - smoothstep(fadeFrom, 1, t);

  context.save();
  tilted(shape);
  roundedRect(shape);
  context.clip();

  context.save();
  context.translate(contact.x, contact.y);
  context.scale(1, 1 / ellipseStretch);
  const inner = Math.max(0, front - bandWidth);
  const outer = front + bandWidth * 0.6;
  const band = context.createRadialGradient(0, 0, inner, 0, 0, outer);
  band.addColorStop(0, "rgba(0,0,0,0)");
  band.addColorStop(0.18, `rgba(60,225,255,${strength})`);
  band.addColorStop(0.5, `rgba(255,70,180,${strength})`);
  band.addColorStop(0.78, `rgba(255,160,40,${strength})`);
  band.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = band;
  context.beginPath();
  context.arc(0, 0, outer, 0, Math.PI * 2);
  context.fill();

  for (const sparkle of ring.sparkles) {
    const life = smoothstep(sparkle.delay, sparkle.delay + 0.15, t) * (1 - smoothstep(0.55, 1, t));
    if (life <= 0) continue;
    const distance = front + sparkle.offset;
    context.fillStyle = `rgba(255,250,240,${0.9 * life})`;
    context.beginPath();
    context.arc(Math.cos(sparkle.angle) * distance, Math.sin(sparkle.angle) * distance, sparkle.size, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();

  const arrival = smoothstep(0.45, 0.75, t) * strength;
  if (arrival > 0) {
    context.lineWidth = rimGlowWidth * 2;
    context.strokeStyle = `rgba(230,170,255,${0.55 * arrival})`;
    roundedRect(shape);
    context.stroke();
    context.fillStyle = `rgba(255,235,250,${0.08 * arrival})`;
    context.fill();
  }
  context.restore();
  return true;
}

export function tickLightRing(): void {
  if (!rings.size && !canvas.dataset.dirty) return;
  version += 1;
  const dpr = lightDensity;
  const width = Math.round(window.innerWidth * dpr);
  const height = Math.round(window.innerHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  context.globalCompositeOperation = "lighter";
  const now = performance.now();
  for (const ring of rings) if (!drawRing(ring, now)) rings.delete(ring);
  if (rings.size) canvas.dataset.dirty = "";
  else delete canvas.dataset.dirty;
}
