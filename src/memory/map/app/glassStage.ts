import type { Scene } from "@liquid-dom/core";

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
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  await renderer.init();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const backdrop = new THREE.RenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace });
  const glassRenderer = new ThreeGlassRenderer({ renderer, scene: glassScene });
  const { installHtmlInCanvasPolyfill } = await import("three-html-render/polyfill");
  ignoreHostMoves();
  scopePictureLoads();
  installHtmlInCanvasPolyfill({ force: true });
  routeCanvasAppend();
  const stopSkipping = copyOnlyChanged(canvas);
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
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
    markDirty();
    resized();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop(() => {
    frame();
    sinceChange += 1;
    ticks += 1;
    if (sinceChange > 45 && ticks % 15 !== 0) return;
    renderer.getDrawingBufferSize(size);
    backdrop.setSize(size.x, size.y);
    renderer.setRenderTarget(backdrop);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    contentSource.sync(glassScene);
    glassRenderer.render({ backdrop, width: size.x, height: size.y, contentSource });
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    unsubscribe();
    canvas.removeEventListener("paint", markDirty);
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const backdrop = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, colorSpace: THREE.SRGBColorSpace });
  const glassRenderer = new WebglGlassRenderer(renderer, glassScene);
  const size = new THREE.Vector2();
  let sinceChange = 0;
  let ticks = 0;
  const markDirty = () => { sinceChange = 0; };
  const unsubscribe = glassScene._subscribe(markDirty);
  canvas.addEventListener("paint", markDirty);
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
    markDirty();
    resized();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop(() => {
    frame();
    sinceChange += 1;
    ticks += 1;
    if (sinceChange > 45 && ticks % 15 !== 0) return;
    renderer.getDrawingBufferSize(size);
    backdrop.setSize(size.x, size.y);
    renderer.setRenderTarget(backdrop);
    renderer.render(scene, camera);
    glassRenderer.render(backdrop, size.x, size.y, renderer.getPixelRatio());
  });
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    unsubscribe();
    canvas.removeEventListener("paint", markDirty);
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
  window.addEventListener("load", (event) => {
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
        const kept = records.filter((record) => !(record.type === "attributes" && record.attributeName === "style" && isPlacedHost(record.target) && styleWithout(record.oldValue) === styleWithout((record.target as HTMLElement).getAttribute("style"))));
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
    } catch {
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
  const useWebGpu = await webGpuAvailable();
  const stop = await (useWebGpu ? startWebGpu(canvas, glassScene, frame, resized) : startWebGl(canvas, glassScene, frame, resized));
  document.documentElement.dataset.mapRenderer = useWebGpu ? "webgpu" : "webgl";
  return stop;
}
