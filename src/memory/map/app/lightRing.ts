export interface RingShape {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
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
const bandWidth = 26;
const fadeFrom = 0.7;
const sparkleCount = 18;
const rimGlowWidth = 2.5;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.createElement("canvas");
canvas.className = "lightRing";
const context = canvas.getContext("2d")!;
const rings = new Set<Ring>();
const hovers = new Map<object, { shape: () => RingShape | null; point: { x: number; y: number }; strength: number; target: number }>();
const presses = new Map<object, { shape: () => RingShape | null; point: { x: number; y: number }; hold: number; target: number }>();

const hoverAlpha = 0.15;
const hoverEase = 10;
const holdRate = 23;
const dimpleRadius = 24;
const dimpleShade = 0.32;
const dimpleEdge = 0.28;

export const lightRingCss = ".lightRing{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:3}";

export function mountLightRing(): () => void {
  document.body.append(canvas);
  return () => canvas.remove();
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const cornerExponent = 4;
const cornerSteps = 16;

function roundedRect(shape: RingShape): void {
  const r = Math.min(shape.radius, shape.width / 2, shape.height / 2);
  const left = shape.left;
  const top = shape.top;
  const right = shape.left + shape.width;
  const bottom = shape.top + shape.height;
  const power = 2 / cornerExponent;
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
  roundedRect(shape);
  context.clip();

  context.save();
  context.translate(contact.x, contact.y);
  context.scale(1, 1 / ellipseStretch);
  const inner = Math.max(0, front - bandWidth);
  const outer = front + bandWidth * 0.6;
  const band = context.createRadialGradient(0, 0, inner, 0, 0, outer);
  band.addColorStop(0, "rgba(0,0,0,0)");
  band.addColorStop(0.18, `rgba(110,240,255,${0.55 * strength})`);
  band.addColorStop(0.5, `rgba(255,120,200,${0.7 * strength})`);
  band.addColorStop(0.78, `rgba(255,190,110,${0.55 * strength})`);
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

export function hoverLight(key: object, shape: () => RingShape | null, point: { x: number; y: number } | null): void {
  const current = hovers.get(key);
  if (point) hovers.set(key, { shape, point, strength: current?.strength ?? 0, target: 1 });
  else if (current) current.target = 0;
}

export function pressLight(key: object, shape: () => RingShape | null, point: { x: number; y: number } | null): void {
  const current = presses.get(key);
  if (point) presses.set(key, { shape, point, hold: current?.hold ?? 0, target: 1 });
  else if (current) current.target = 0;
}

function drawHover(entry: { shape: () => RingShape | null; point: { x: number; y: number }; strength: number }): void {
  const shape = entry.shape();
  if (!shape || entry.strength < 0.01) return;
  const reach = Math.hypot(shape.width, shape.height);
  context.save();
  roundedRect(shape);
  context.clip();
  context.globalCompositeOperation = "lighter";
  const glow = context.createRadialGradient(entry.point.x, entry.point.y, 0, entry.point.x, entry.point.y, reach);
  glow.addColorStop(0, `rgba(255,255,255,${hoverAlpha * entry.strength})`);
  glow.addColorStop(0.6, `rgba(255,255,255,${hoverAlpha * 0.25 * entry.strength})`);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = glow;
  context.fillRect(shape.left, shape.top, shape.width, shape.height);
  context.restore();
}

function drawPress(entry: { shape: () => RingShape | null; point: { x: number; y: number }; hold: number }): void {
  const shape = entry.shape();
  if (!shape || entry.hold < 0.01) return;
  const { x, y } = entry.point;
  context.save();
  roundedRect(shape);
  context.clip();
  context.globalCompositeOperation = "source-over";
  context.fillStyle = `rgba(0,0,0,${0.12 * entry.hold})`;
  context.fill();
  const shade = context.createRadialGradient(x, y, 0, x, y, dimpleRadius);
  shade.addColorStop(0, `rgba(0,0,0,${dimpleShade * entry.hold})`);
  shade.addColorStop(0.7, `rgba(0,0,0,${dimpleShade * 0.5 * entry.hold})`);
  shade.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = shade;
  context.beginPath();
  context.arc(x, y, dimpleRadius, 0, Math.PI * 2);
  context.fill();
  context.globalCompositeOperation = "lighter";
  context.lineWidth = 1.2;
  context.strokeStyle = `rgba(255,255,255,${dimpleEdge * entry.hold})`;
  context.beginPath();
  context.arc(x, y + 1, dimpleRadius * 0.82, Math.PI * 0.15, Math.PI * 0.85);
  context.stroke();
  context.restore();
}

export function tickLightRing(deltaMilliseconds = 16): void {
  const seconds = deltaMilliseconds / 1000;
  for (const [key, entry] of hovers) {
    entry.strength += (entry.target - entry.strength) * (1 - Math.exp(-seconds * hoverEase));
    if (entry.target === 0 && entry.strength < 0.01) hovers.delete(key);
  }
  for (const [key, entry] of presses) {
    entry.hold += (entry.target - entry.hold) * (1 - Math.exp(-seconds * holdRate));
    if (entry.target === 0 && entry.hold < 0.01) presses.delete(key);
  }
  if (!rings.size && !hovers.size && !presses.size && !canvas.dataset.dirty) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(window.innerWidth * dpr);
  const height = Math.round(window.innerHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const entry of hovers.values()) drawHover(entry);
  for (const entry of presses.values()) drawPress(entry);
  context.globalCompositeOperation = "lighter";
  const now = performance.now();
  for (const ring of rings) if (!drawRing(ring, now)) rings.delete(ring);
  if (rings.size || hovers.size || presses.size) canvas.dataset.dirty = "";
  else delete canvas.dataset.dirty;
}
