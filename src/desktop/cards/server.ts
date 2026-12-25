import { randomBytes, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { answerApi } from "../../memory/map/app/apiServer.ts";
import { logMark } from "../../mcp/apps/icon.ts";
import { openBrowser } from "../../cli/runner/helpers/openBrowser.ts";
import { appFiles } from "../../mcp/apps/mapCards/widget/appFiles.ts";
import { addressesOf } from "./appLinks.ts";
import { recentCards } from "./feed.ts";
import { readSettings, saveSettings } from "./settings.ts";
import type { DesktopCard, DesktopSaid } from "./types.ts";

const entry = fileURLToPath(new URL("./page/main.ts", import.meta.url));
const cookieName = "logCards";
const mostBoxes = 24;
const mostTrouble = 800;
const mostBody = 512 * 1024;
const aliveMs = 20_000;

export interface CardsServer {
  url: string;
  show: (cards: DesktopCard[]) => void;
  stop: () => void;
}

function solidSaid(body: unknown): DesktopSaid | null {
  const asked = (body ?? {}) as { boxes?: unknown; held?: unknown };
  const boxes = Array.isArray(asked.boxes) ? asked.boxes.slice(0, mostBoxes).filter((box): box is [number, number, number, number] => Array.isArray(box) && box.length === 4 && box.every(Number.isFinite)) : null;
  return boxes && { say: "solid", boxes, held: asked.held === true };
}

async function packPage(): Promise<string> {
  const output = await Bun.build({ entrypoints: [entry], target: "browser", format: "esm", minify: true, loader: { ".woff": "dataurl" as never }, define: { "process.env.NODE_ENV": '"production"', "import.meta.hot": "undefined" }, plugins: [appFiles] });
  if (!output.success || !output.outputs[0]) throw new Error(`desktopBuildFailed: ${output.logs.map((log) => log.message).join("; ")}`);
  const code = (await output.outputs[0].text()).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3c!--");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>log cards</title><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}</style></head><body><template id="logMark">${logMark()}</template><script type="module">${code}</script></body></html>`;
}

const same = (given: string, key: string): boolean => given.length === key.length && timingSafeEqual(Buffer.from(given), Buffer.from(key));

export async function serveCards(tell: (said: DesktopSaid) => void): Promise<CardsServer> {
  const page = await packPage();
  const key = randomBytes(24).toString("hex");
  const listeners = new Set<(cards: DesktopCard[]) => void>();
  const waiting: DesktopCard[][] = [];

  const feed = (): Response => {
    let hear: ((cards: DesktopCard[]) => void) | null = null;
    let alive: ReturnType<typeof setInterval> | undefined;
    const close = () => {
      clearInterval(alive);
      if (hear) listeners.delete(hear);
    };
    const stream = new ReadableStream<string>({
      start(controller) {
        hear = (cards) => controller.enqueue(`data: ${JSON.stringify(cards)}\n\n`);
        controller.enqueue(": ready\n\n");
        alive = setInterval(() => controller.enqueue(": alive\n\n"), aliveMs);
        listeners.add(hear);
        for (const cards of waiting.splice(0)) hear(cards);
      },
      cancel: close,
    });
    return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
  };

  async function ownRoute(path: string, request: Request, body: unknown): Promise<Response | null> {
    if (path === "/feed") return feed();
    if (path === "/settings") {
      if (request.method !== "POST") return Response.json(readSettings());
      const before = readSettings();
      const next = saveSettings(body);
      if (next.place !== before.place) tell({ say: "place", place: next.place });
      if (next.atLogin !== before.atLogin) tell({ say: "login", on: next.atLogin });
      return Response.json(next);
    }
    if (path === "/recent") return Response.json(recentCards());
    if (request.method !== "POST") return null;
    if (path === "/solid") {
      const said = solidSaid(body);
      if (said) tell(said);
      return Response.json({ heard: said !== null });
    }
    if (path === "/trouble") {
      process.stderr.write(`desktopPageTrouble ${String((body as { words?: unknown } | null)?.words ?? "").slice(0, mostTrouble)}\n`);
      return Response.json({ kept: true });
    }
    if (path === "/open") {
      const addresses = addressesOf(body);
      if (!addresses.length) return Response.json({ error: "linkRefused" }, { status: 400 });
      if (process.env.LOG_DESKTOP_OPENS) tell({ say: "open", addresses });
      return Response.json({ opened: Boolean(process.env.LOG_DESKTOP_OPENS) || openBrowser(addresses.at(-1)!) });
    }
    if (path === "/stop") {
      setTimeout(() => tell({ say: "quit" }), 50);
      return Response.json({ stopping: true });
    }
    return null;
  }

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    maxRequestBodySize: mostBody,
    async fetch(request, serving) {
      const url = new URL(request.url);
      if (request.headers.get("host") !== `127.0.0.1:${serving.port}`) return new Response(null, { status: 403 });
      if (url.pathname === "/" && same(url.searchParams.get("key") ?? "", key)) return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "set-cookie": `${cookieName}=${key}; HttpOnly; SameSite=Strict; Path=/` } });
      const cookie = new RegExp(`(?:^|; )${cookieName}=([0-9a-f]+)`).exec(request.headers.get("cookie") ?? "")?.[1] ?? "";
      if (!same(cookie, key)) return new Response(null, { status: 403 });
      if (request.method === "POST" && request.headers.get("origin") !== `http://127.0.0.1:${serving.port}`) return new Response(null, { status: 403 });
      if (url.pathname === "/feed") serving.timeout(request, 0);
      const body = request.method === "POST" ? await request.json().catch(() => null) : null;
      const own = await ownRoute(url.pathname, request, body);
      if (own) return own;
      const reply = await answerApi({ method: request.method, path: url.pathname, query: url.searchParams, body });
      if (reply.kind === "refused") return Response.json({ error: reply.error }, { status: reply.status });
      if (reply.kind === "json") return Response.json(reply.body);
      return new Response(reply.bytes as never, { headers: { "content-type": reply.type, "cache-control": "private, max-age=86400" } });
    },
  });

  return {
    url: `http://127.0.0.1:${server.port}/?key=${key}`,
    show: (cards) => (listeners.size ? listeners.forEach((hear) => hear(cards)) : void waiting.push(cards)),
    stop: () => void server.stop(true),
  };
}
