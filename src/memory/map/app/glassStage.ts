import type { Scene } from "@liquid-dom/core";
import { currentTheme, paintBackdrop } from "./look/backdrop.ts";
import { clearPlane, clearedOutput, groundParts } from "./look/clearGround.ts";
import { lightPlane } from "./look/lightPlane.ts";
import { roomFolded, roomHosted } from "./hostRoom.ts";
import { glassKept, PlacedCards } from "./placedCards.ts";
import { askedStart } from "./start.ts";

const ground = askedStart().ground ?? null;
const film = new URLSearchParams(location.search).has("film");
const filmGrab = (canvas: HTMLCanvasElement) => (globalThis as { __filmGrab?: (canvas: HTMLCanvasElement) => void }).__filmGrab?.(canvas);

const stageRests = (): boolean => document.body.dataset.mapOpen !== undefined || roomFolded();

async function webGpuAvailable(): Promise<boolean> {
  if (new URLSearchParams(location.search).get("renderer") === "webgl") return false;
  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (!gpu) return false;
  try {
    return Boolean(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

async function startWebGpu(canvas: HTMLCanvasElement, glassScene: Scene, frame: () => void, resized: () => void): Promise<() => void> {
  const THREE = await import("three/webgpu");
  const { ThreeGlassRenderer } = await import("@liquid-dom/three");
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const picture = document.createElement("canvas");
  const light = lightPlane(THREE as never, scene as never, THREE.NoColorSpace);
  if (ground) clearPlane(THREE as never, scene as never);
  const backdrop = new THREE.RenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace });
  const glassRenderer = new ThreeGlassRenderer({ renderer, scene: glassScene });
  const { installHtmlInCanvasPolyfill } = await import("three-html-render/polyfill");
  ignoreHostMoves();
  scopePictureLoads();
  installHtmlInCanvasPolyfill({ force: true });
  routeCanvasAppend();
  const stopSkipping = copyOnlyChanged(canvas);
  const cleared = ground ? clearedOutput(glassRenderer.device, glassRenderer.format, ground) : null;
  const { WebGpuDomContentSource } = await import("@liquid-dom/core");
  const contentSource = new WebGpuDomContentSource({ targetCanvas: canvas, getCurrentDpr: () => renderer.getPixelRatio(), scene: glassScene });
  contentSource.setDevice(glassRenderer.device, glassRenderer.format);

  const size = new THREE.Vector2();
  let sinceChange = 0;
  let ticks = 0;
  const markDirty = () => { sinceChange = 0; };
  const unsubscribe = glassScene._subscribe(markDirty);
  canvas.addEventListener("paint", markDirty);
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    picture.width = Math.max(1, Math.round(canvas.clientWidth * renderer.getPixelRatio()));
    picture.height = Math.max(1, Math.round(canvas.clientHeight * renderer.getPixelRatio()));
    paintBackdrop(picture, currentTheme(), ground);
    (scene.background as { dispose?: () => void } | null)?.dispose?.();
    scene.background = Object.assign(new THREE.CanvasTexture(picture), { colorSpace: THREE.NoColorSpace });
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
    light.fit(camera as never);
    markDirty();
    resized();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop(() => {
    frame();
    if (light.refresh()) markDirty();
    sinceChange += 1;
    ticks += 1;
    if (!film && sinceChange > 45 && ticks % 15 !== 0) return;
    renderer.getDrawingBufferSize(size);
    if (stageRests()) return;
    backdrop.setSize(size.x, size.y);
    renderer.setRenderTarget(backdrop);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    contentSource.sync(glassScene);
    glassRenderer.render({ backdrop, width: size.x, height: size.y, contentSource, outputTexture: cleared?.target(size.x, size.y) });
    cleared?.show((renderer.getContext() as unknown as GPUCanvasContext).getCurrentTexture());
    if (film) filmGrab(canvas);
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    unsubscribe();
    canvas.removeEventListener("paint", markDirty);
    cleared?.destroy();
    glassRenderer.destroy();
    contentSource.destroy();
    stopSkipping();
    backdrop.dispose();
    renderer.dispose();
  };
}

async function startWebGl(canvas: HTMLCanvasElement, glassScene: Scene, frame: () => void, resized: () => void): Promise<() => void> {
  const THREE = await import("three");
  const { WebglGlassRenderer } = await import("./webglGlass.ts");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: Boolean(ground) });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const picture = document.createElement("canvas");
  const light = lightPlane(THREE, scene, THREE.SRGBColorSpace);
  if (ground) clearPlane(THREE, scene);
  const backdrop = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, colorSpace: THREE.SRGBColorSpace });
  const glassRenderer = new WebglGlassRenderer(renderer, glassScene);
  if (ground) glassRenderer.clearOver(groundParts(ground));
  const cards = new PlacedCards((host) => snapshotAt.set(host, Infinity));
  const size = new THREE.Vector2();
  let sinceChange = 0;
  let ticks = 0;
  const markDirty = () => { sinceChange = 0; };
  const unsubscribe = glassScene._subscribe(markDirty);
  canvas.addEventListener("paint", markDirty);
  const draw = () => {
    if (stageRests()) return;
    renderer.getDrawingBufferSize(size);
    backdrop.setSize(size.x, size.y);
    renderer.setRenderTarget(backdrop);
    renderer.render(scene, camera);
    glassRenderer.render(backdrop, size.x, size.y, renderer.getPixelRatio(), (one) => !roomHosted() || glassKept.has(one));
    if (film) filmGrab(canvas);
  };
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    picture.width = Math.max(1, Math.round(canvas.clientWidth * renderer.getPixelRatio()));
    picture.height = Math.max(1, Math.round(canvas.clientHeight * renderer.getPixelRatio()));
    paintBackdrop(picture, currentTheme(), ground);
    (scene.background as { dispose?: () => void } | null)?.dispose?.();
    scene.background = Object.assign(new THREE.CanvasTexture(picture), { colorSpace: THREE.SRGBColorSpace });
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
    light.fit(camera);
    markDirty();
    resized();
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop(() => {
    frame();
    cards.rest(stageRests());
    cards.place(glassScene);
    if (light.refresh()) markDirty();
    sinceChange += 1;
    ticks += 1;
    if (!film && sinceChange > 45 && ticks % 15 !== 0) return;
    draw();
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    unsubscribe();
    canvas.removeEventListener("paint", markDirty);
    cards.dispose();
    glassRenderer.dispose();
    backdrop.dispose();
    renderer.dispose();
  };
}

const overlayCss = "[data-html-in-canvas-host]{pointer-events:none!important;z-index:2}";

function routeCanvasAppend(): void {
  const canvasProto = HTMLCanvasElement.prototype as HTMLCanvasElement & { append: (...nodes: (Node | string)[]) => void };
  if (Object.prototype.hasOwnProperty.call(canvasProto, "append")) return;
  canvasProto.append = function append(this: HTMLCanvasElement, ...nodes: (Node | string)[]) {
    for (const node of nodes) this.appendChild(typeof node === "string" ? document.createTextNode(node) : node);
  };
  const style = document.createElement("style");
  style.textContent = overlayCss;
  document.head.append(style);
}

type ElementCopy = (this: GPUQueue, ...args: unknown[]) => void;

const snapshotAt = new WeakMap<Element, number>();
const pictureAt = new WeakMap<Element, number>();
let pictureVersion = 0;

function placedHostOf(node: Element): HTMLElement | null {
  let current: Element | null = node;
  while (current && !isPlacedHost(current)) current = current.parentElement;
  return current as HTMLElement | null;
}

function scopePictureLoads(): void {
  document.addEventListener("load", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    const host = placedHostOf(target);
    if (!host) return;
    event.stopPropagation();
    pictureAt.set(host, performance.now());
    pictureVersion += 1;
    host.firstElementChild?.setAttribute("data-picture-version", String(pictureVersion));
  }, true);
}

export function snapshotReady(host: Element): boolean {
  const shot = snapshotAt.get(host) ?? 0;
  return shot > 0 && shot >= (pictureAt.get(host) ?? 0);
}

const placementProperties = new Set(["transform", "z-index"]);
const hostMarks = { away: `data-${"away"}`, still: `data-${"still"}` } as const;
const hostMarkNames: ReadonlySet<string> = new Set(Object.values(hostMarks));

export function markHost(host: HTMLElement, mark: keyof typeof hostMarks, on: boolean): void {
  if (host.hasAttribute(hostMarks[mark]) !== on) host.toggleAttribute(hostMarks[mark], on);
}

function styleWithout(style: string | null): string {
  return (style ?? "")
    .split(";")
    .map((rule) => rule.trim())
    .filter((rule) => rule && !placementProperties.has(rule.split(":")[0].trim()))
    .sort()
    .join(";");
}

function isPlacedHost(node: Node): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  const parent = node.parentElement;
  return Boolean(parent && (parent.hasAttribute("data-html-in-canvas-host") || (parent instanceof HTMLCanvasElement && parent.hasAttribute("layoutsubtree"))));
}

function ignoreHostMoves(): void {
  const Native = window.MutationObserver;
  if ((Native as typeof MutationObserver & { hostMovesIgnored?: boolean }).hostMovesIgnored) return;
  class PlacementAwareObserver extends Native {
    constructor(callback: MutationCallback) {
      super((records, observer) => {
        const kept = records.filter((record) => !(record.type === "attributes" && hostMarkNames.has(record.attributeName ?? "")) && !(record.type === "attributes" && record.attributeName === "style" && isPlacedHost(record.target) && styleWithout(record.oldValue) === styleWithout((record.target as HTMLElement).getAttribute("style"))));
        if (kept.length) callback(kept, observer);
      });
    }

    observe(target: Node, options?: MutationObserverInit): void {
      super.observe(target, options?.attributes ? { ...options, attributeOldValue: true } : options);
    }
  }
  Object.assign(PlacementAwareObserver, { hostMovesIgnored: true });
  window.MutationObserver = PlacementAwareObserver;
}

function copySource(args: unknown[]): { element: Element | null; texture: unknown } {
  const first = args[0];
  if (first && typeof first === "object" && "source" in first) {
    const destination = (args[1] as { destination?: { texture?: unknown } } | undefined)?.destination;
    return { element: (first as { source: Element }).source, texture: destination?.texture };
  }
  const destination = args[args.length - 1] as { texture?: unknown } | undefined;
  return { element: first instanceof Element ? first : null, texture: destination?.texture };
}

function copyOnlyChanged(canvas: HTMLCanvasElement): () => void {
  const queueProto = GPUQueue.prototype as GPUQueue & { copyElementImageToTexture?: ElementCopy };
  const copy = queueProto.copyElementImageToTexture;
  if (!copy) return () => undefined;
  const captureCanvas = canvas as HTMLCanvasElement & { captureElementImage?: (element: Element) => { close?: () => void } };
  const copiedInto = new WeakMap<Element, unknown>();
  let changed: readonly Element[] = [];
  const collect = (event: Event) => {
    changed = (event as Event & { changedElements?: readonly Element[] }).changedElements ?? [];
    queueMicrotask(() => {
      changed = [];
    });
  };
  canvas.addEventListener("paint", collect, { capture: true });
  queueProto.copyElementImageToTexture = function copyIfChanged(this: GPUQueue, ...args: unknown[]) {
    const { element, texture } = copySource(args);
    if (!element) return copy.apply(this, args);
    const fresh = copiedInto.get(element) !== texture;
    const touched = changed.some((one) => one === element || element.contains(one) || one.contains(element));
    if (!fresh && !touched) return;
    try {
      captureCanvas.captureElementImage?.(element)?.close?.();
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "InvalidStateError") return;
      return copy.apply(this, args);
    }
    copiedInto.set(element, texture);
    copy.apply(this, args);
    snapshotAt.set(element, performance.now());
  };
  return () => {
    canvas.removeEventListener("paint", collect, { capture: true });
    queueProto.copyElementImageToTexture = copy;
  };
}

export async function startGlassStage(canvas: HTMLCanvasElement, glassScene: Scene, frame: () => void, resized: () => void): Promise<() => void> {
  const useWebGpu = !roomHosted() && (await webGpuAvailable());
  const stop = await (useWebGpu ? startWebGpu(canvas, glassScene, frame, resized) : startWebGl(canvas, glassScene, frame, resized));
  document.documentElement.dataset.mapRenderer = useWebGpu ? "webgpu" : "webgl";
  return stop;
}
