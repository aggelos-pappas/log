export type MapTheme = "light" | "dark";

interface Palette {
  sky: readonly [string, string, string];
  lit: string;
  body: string;
  deep: string;
  rim: string;
  glow: string;
}

const palettes: Readonly<Record<MapTheme, Palette>> = {
  light: { sky: ["#a5c6dd", "#c3d8e8", "#d3e1ec"], lit: "#8fd3ff", body: "#3b97ff", deep: "#1a5cf0", rim: "rgba(205,238,255,.55)", glow: "rgba(226,241,255,.38)" },
  dark: { sky: ["#0b1a30", "#050b16", "#02050b"], lit: "#2f7dff", body: "#123fd6", deep: "#050f45", rim: "rgba(108,176,255,.4)", glow: "rgba(20,70,190,.22)" },
};

interface Bloom {
  x: number;
  y: number;
  reach: number;
  turn: number;
  folds: number;
}

const blooms: readonly Bloom[] = [
  { x: 0.98, y: 1.2, reach: 0.62, turn: 0.35, folds: 8 },
  { x: 0.03, y: 1.1, reach: 0.5, turn: -0.3, folds: 7 },
  { x: 0.52, y: 1.16, reach: 0.68, turn: 0.12, folds: 10 },
];
const pointsPerFold = 64;

export function currentTheme(): MapTheme {
  return document.documentElement.dataset.kitTheme === "dark" ? "dark" : "light";
}

function foldPath(context: CanvasRenderingContext2D, bloom: Bloom, fold: number, width: number, height: number): void {
  const inward = fold / bloom.folds;
  const reach = Math.max(width, height * 1.25) * bloom.reach * (1 - inward * 0.86);
  const centreX = width * bloom.x + Math.sin(fold * 0.9 + bloom.turn * 4) * reach * (0.1 + inward * 0.16);
  const centreY = height * bloom.y;
  context.beginPath();
  for (let step = 0; step <= pointsPerFold; step += 1) {
    const along = step / pointsPerFold;
    const angle = Math.PI * (1.04 - along * 1.08) + bloom.turn * (0.35 + inward * 0.9) + Math.sin(fold * 1.1) * 0.16;
    const wave = 1 + 0.13 * Math.sin(along * Math.PI * 2.1 + fold * 0.42) + 0.035 * Math.sin(along * Math.PI * 4 - fold * 0.6);
    const x = centreX + Math.cos(angle) * reach * 0.62 * wave;
    const y = centreY - Math.sin(angle) * reach * 0.94 * wave;
    if (step) context.lineTo(x, y);
    else context.moveTo(x, y);
  }
  context.closePath();
}

function drawBloom(context: CanvasRenderingContext2D, bloom: Bloom, palette: Palette, width: number, height: number): void {
  const reach = Math.max(width, height * 1.25) * bloom.reach;
  for (let fold = 0; fold < bloom.folds; fold += 1) {
    const inward = fold / bloom.folds;
    const size = reach * (1 - inward * 0.86);
    const topY = height * bloom.y - size * 1.05;
    const lean = Math.sin(fold * 1.3) * size * 0.45;
    const shade = context.createLinearGradient(width * bloom.x + lean, topY, width * bloom.x - lean, topY + size * 1.05);
    shade.addColorStop(0, fold % 3 === 1 ? palette.body : palette.lit);
    shade.addColorStop(0.16 + (fold % 4) * 0.05, palette.body);
    shade.addColorStop(0.62, palette.deep);
    shade.addColorStop(1, palette.body);
    foldPath(context, bloom, fold, width, height);
    context.save();
    context.shadowColor = palette.deep;
    context.shadowBlur = size * 0.09;
    context.fillStyle = shade;
    context.fill();
    context.restore();
    context.lineWidth = Math.max(1, height / 900);
    context.strokeStyle = palette.rim;
    context.stroke();
  }
}

export function paintBackdrop(canvas: HTMLCanvasElement, theme: MapTheme, ground: string | null = null): void {
  const context = canvas.getContext("2d")!;
  const { width, height } = canvas;
  if (ground) {
    context.fillStyle = ground;
    context.fillRect(0, 0, width, height);
    return;
  }
  const palette = palettes[theme];
  const sky = context.createLinearGradient(0, 0, width, height);
  palette.sky.forEach((colour, index) => sky.addColorStop(index / (palette.sky.length - 1), colour));
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  for (const bloom of blooms) drawBloom(context, bloom, palette, width, height);
  const glow = context.createRadialGradient(width * 0.5, height * 0.3, 0, width * 0.5, height * 0.3, width * 0.6);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, palette.glow.replace(/[\d.]+\)$/, "0)"));
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
}
