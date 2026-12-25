import { SOUND_PATH } from "../../../media/content/types.ts";
import { LIVE_FACE_PATH, LIVE_PICTURE_PATH } from "../../../media/livePicture/helpers.ts";

export interface ApiAsk {
  method?: "GET" | "POST";
  body?: unknown;
}

export interface ApiHost {
  answer: (path: string, ask: ApiAsk) => Promise<unknown>;
}

const waitingPicture = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const mark = "#mapPicture=";
const gatherMs = 24;
const picturesAtOnce = 24;

let host: ApiHost | null = null;

export async function api<T>(path: string, ask: ApiAsk = {}): Promise<T> {
  if (host) return (await host.answer(path, ask)) as T;
  const answer = await fetch(path, ask.method === "POST" ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask.body ?? {}) } : undefined);
  const body = (await answer.json()) as T & { error?: string };
  if (!answer.ok) throw new Error(body.error ?? `log could not answer (${answer.status})`);
  return body;
}

const pictures = new Map<string, Promise<string | null>>();
let gathering: Map<string, (url: string | null) => void> | null = null;

type AskedPicture = [path: string, done: (url: string | null) => void];

async function fetchGathered(): Promise<void> {
  const all = [...(gathering ?? [])];
  gathering = null;
  const fromPlatform = ([path]: AskedPicture): boolean => path.startsWith(LIVE_PICTURE_PATH) || path.startsWith(LIVE_FACE_PATH);
  await Promise.all([fetchPictures(all.filter((one) => !fromPlatform(one))), fetchPictures(all.filter(fromPlatform))]);
}

async function fetchPictures(asked: AskedPicture[]): Promise<void> {
  while (asked.length) {
    const some = asked.splice(0, picturesAtOnce);
    const found = await api<{ pictures: Record<string, string | null> }>("/api/pictures", { method: "POST", body: { paths: some.map(([path]) => path) } }).catch(() => ({ pictures: {} as Record<string, string | null> }));
    const left = some.filter(([path]) => !(path in found.pictures));
    for (const [path, done] of some) if (path in found.pictures) done(found.pictures[path]!);
    if (left.length < some.length) asked.unshift(...left);
    else for (const [, done] of left) done(null);
  }
}

function hostedPicture(path: string): Promise<string | null> {
  const known = pictures.get(path);
  if (known) return known;
  const asked = new Promise<string | null>((resolve) => {
    if (!gathering) {
      gathering = new Map();
      setTimeout(() => void fetchGathered(), gatherMs);
    }
    gathering.set(path, resolve);
  });
  pictures.set(path, asked);
  void asked.then((url) => url || pictures.delete(path));
  return asked;
}

export function pictureAddress(path: string): string {
  return host && path.startsWith("/api/") ? `${waitingPicture}${mark}${encodeURIComponent(path)}` : path;
}

export function pictureReady(path: string): Promise<string | null> {
  if (host && path.startsWith("/api/")) return hostedPicture(path);
  return new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve(path);
    probe.onerror = () => resolve(null);
    probe.src = path;
  });
}

function fillPicture(image: HTMLImageElement): void {
  const at = image.src.indexOf(mark);
  if (at < 0) return;
  const waiting = image.src;
  void hostedPicture(decodeURIComponent(waiting.slice(at + mark.length))).then((url) => {
    if (image.src !== waiting) return;
    if (url) image.src = url;
    else image.removeAttribute("src");
  });
}

export function useHost(next: ApiHost): void {
  host = next;
  const fill = (node: Node) => {
    if (node instanceof HTMLImageElement) fillPicture(node);
    if (node instanceof Element) for (const image of node.querySelectorAll("img")) fillPicture(image);
  };
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") fill(record.target);
      for (const node of record.addedNodes) fill(node);
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
}

export async function soundReady(path: string): Promise<string | null> {
  if (!host) return path;
  return (await api<{ sound: string | null }>(SOUND_PATH, { method: "POST", body: { path } }).catch(() => ({ sound: null }))).sound;
}

export const hosted = (): boolean => host !== null;
