import { existsSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import { getState } from "../../../../storage/state/index.ts";
import { KIT_CARDS_PATH } from "../../kitCards/types.ts";
import { FIND_DRIVER } from "./findDriver.ts";
import { LOG_MAP_KIT_AVATAR_PATH, LOG_MAP_KIT_DATA_PATH, LOG_MAP_KIT_ENV, LOG_MAP_KIT_FRAME, LOG_MAP_KIT_PATH, LOG_MAP_KIT_THREAD_PATH, LOG_MAP_KIT_THREAD_VIEW, LOG_MAP_PORT, LOG_MAP_PORT_ENV } from "../types.ts";

export function kitDist(env: Record<string, string | undefined> = process.env): string | null {
  const root = env[LOG_MAP_KIT_ENV]?.trim();
  const dist = root ? join(root, "dist") : null;
  if (dist && existsSync(join(dist, "index.html"))) return dist;
  return null;
}

export function kitPort(env: Record<string, string | undefined> = process.env): number {
  const given = Number(env[LOG_MAP_PORT_ENV]);
  return Number.isInteger(given) && given > 0 && given < 65536 ? given : LOG_MAP_PORT;
}

export function kitOrigin(env: Record<string, string | undefined> = process.env): string {
  return `http://127.0.0.1:${kitPort(env)}`;
}

export function kitMapUrl(origin: string, rev: string, find: string | null = null): string {
  return `${origin}/?window=meeting-reminder&frame=${encodeURIComponent(LOG_MAP_KIT_FRAME)}&extra=${encodeURIComponent(JSON.stringify({ path: LOG_MAP_KIT_PATH }))}&data=log&rev=${encodeURIComponent(rev)}${find ? `&find=${encodeURIComponent(find)}` : ""}`;
}

export function kitFilePath(dist: string, pathname: string): string | null {
  const wanted = normalize(join(dist, decodeURIComponent(pathname === "/" ? "/index.html" : pathname)));
  return wanted === dist || wanted.startsWith(dist + sep) ? wanted : null;
}

export function kitThreadUrl(origin: string, ask: { person: string; platform: string | null }, rev: string): string {
  return `${origin}/?log=${LOG_MAP_KIT_THREAD_VIEW}&person=${encodeURIComponent(ask.person)}${ask.platform ? `&platform=${encodeURIComponent(ask.platform)}` : ""}&rev=${encodeURIComponent(rev)}`;
}

export interface KitFeed {
  read: () => unknown;
  thread: (ask: { person: string; platform: string | null }) => unknown;
  avatar: (hash: string) => Uint8Array | null;
  cards: (rev: string) => unknown;
}

const PICTURE_TYPES: readonly [string, readonly number[]][] = [["image/png", [0x89, 0x50, 0x4e, 0x47]], ["image/jpeg", [0xff, 0xd8, 0xff]], ["image/gif", [0x47, 0x49, 0x46]], ["image/webp", [0x52, 0x49, 0x46, 0x46]]];

export function pictureTypeOf(bytes: Uint8Array): string | null {
  return PICTURE_TYPES.find(([, magic]) => magic.every((byte, index) => bytes[index] === byte))?.[0] ?? null;
}

function avatarAnswer(feed: Partial<KitFeed>, hash: string): Response {
  const bytes = /^[0-9a-f]{16,128}$/.test(hash) ? (feed.avatar?.(hash) ?? null) : null;
  const type = bytes ? pictureTypeOf(bytes) : null;
  return bytes && type ? new Response(bytes, { headers: { "content-type": type, "cache-control": "private, max-age=86400", "access-control-allow-origin": "*" } }) : new Response("notFound", { status: 404 });
}

let serving: { dist: string; feed: Partial<KitFeed> } | null = null;
let started = false;

const CARDS_REV = /^[0-9a-f]{24}$/;

export function storedCards(rev: string): unknown {
  if (!CARDS_REV.test(rev)) return null;
  try {
    return getState("kitCards", rev)?.body ?? null;
  } catch {
    return null;
  }
}

const KIT_PRELUDE = `<script>(function () {
  try { window.Worker = undefined } catch (e) { try { Object.defineProperty(window, "Worker", { configurable: true, writable: true, value: undefined }) } catch (e2) {} }
  try { window.localStorage.length } catch (e) {
    var m = new Map();
    Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: function (k) { return m.has(k) ? m.get(k) : null }, setItem: function (k, v) { m.set(k, String(v)) }, removeItem: function (k) { m.delete(k) }, clear: function () { m.clear() }, key: function (i) { return Array.from(m.keys())[i] || null }, get length() { return m.size } } });
  }
  var send = function (kind, msg) { try { parent.postMessage({ logKitError: { kind: kind, msg: String(msg).slice(0, 500), at: new Date().toISOString() } }, "*") } catch (e) {} };
  window.addEventListener("error", function (e) { send("error", (e.error && e.error.stack) || e.message || "") });
  window.addEventListener("unhandledrejection", function (e) { send("rejection", (e.reason && (e.reason.stack || e.reason.message)) || e.reason) });
  try { localStorage.getItem("kitTheme") } catch (e) { send("storage", e.name + ": " + e.message) }
  ${FIND_DRIVER}
})();</script>`;

export function withKitPrelude(html: string): string {
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => `${head}${KIT_PRELUDE}`) : `${KIT_PRELUDE}${html}`;
}

export function serveKit(dist: string, feed: Partial<KitFeed>, env: Record<string, string | undefined> = process.env): string {
  serving = { dist, feed: { ...(serving?.dist === dist ? serving.feed : {}), ...feed } };
  if (started) return kitOrigin(env);
  try {
    Bun.serve({
      hostname: "127.0.0.1",
      port: kitPort(env),
      async fetch(request) {
        const url = new URL(request.url);
        if (!serving) return new Response("notServing", { status: 503 });
        if (url.pathname === LOG_MAP_KIT_DATA_PATH) return serving.feed.read ? Response.json(serving.feed.read(), { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } }) : new Response("notFound", { status: 404 });
        if (url.pathname === KIT_CARDS_PATH) {
          const rev = url.searchParams.get("rev") ?? "";
          const cards = serving.feed.cards?.(rev) ?? storedCards(rev);
          return cards ? Response.json(cards, { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } }) : new Response("notFound", { status: 404 });
        }
        if (url.pathname === LOG_MAP_KIT_THREAD_PATH) {
          const thread = serving.feed.thread?.({ person: url.searchParams.get("person") ?? "", platform: url.searchParams.get("platform") });
          return thread ? Response.json(thread, { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } }) : new Response("notFound", { status: 404 });
        }
        if (url.pathname.startsWith(LOG_MAP_KIT_AVATAR_PATH)) return avatarAnswer(serving.feed, url.pathname.slice(LOG_MAP_KIT_AVATAR_PATH.length));
        const path = kitFilePath(serving.dist, url.pathname);
        if (!path) return new Response("outsideKit", { status: 403 });
        const file = Bun.file(path);
        if (!(await file.exists())) return new Response("notFound", { status: 404 });
        if (path === join(serving.dist, "index.html")) return new Response(withKitPrelude(await file.text()), { headers: { "content-type": "text/html", "cache-control": "no-store", "access-control-allow-origin": "*" } });
        return new Response(file, { headers: { "access-control-allow-origin": "*" } });
      },
    });
  } catch {}
  started = true;
  return kitOrigin(env);
}

const AVATAR_LINK = new RegExp(`"${LOG_MAP_KIT_AVATAR_PATH.replace(/\//g, "\\/")}([0-9a-f]{16,128})"`, "g");

export function withPicturesInline<T>(data: T, avatar: (hash: string) => Uint8Array | null): T {
  const pictures = new Map<string, string>();
  const json = JSON.stringify(data).replace(AVATAR_LINK, (_whole, hash: string) => {
    if (!pictures.has(hash)) {
      const bytes = avatar(hash);
      const type = bytes ? pictureTypeOf(bytes) : null;
      pictures.set(hash, bytes && type ? `data:${type};base64,${Buffer.from(bytes).toString("base64")}` : "");
    }
    return JSON.stringify(pictures.get(hash));
  });
  return JSON.parse(json) as T;
}
