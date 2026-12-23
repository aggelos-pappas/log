import { defineConfig, type Plugin } from "vite";
import type { IncomingMessage } from "node:http";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const liquidDom = (path: string) => fileURLToPath(new URL(`../../../../vendor/liquidDom/packages/${path}`, import.meta.url));
const apiServerPath = fileURLToPath(new URL("./apiServer.ts", import.meta.url));
const mostBody = 512 * 1024;
const ownNames = new Set(["localhost", "127.0.0.1", "[::1]"]);

async function bodyOf(request: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of request) {
    size += (part as Buffer).length;
    if (size > mostBody) throw new Error("the request is too large");
    parts.push(part as Buffer);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

function fromThisPage(request: IncomingMessage): boolean {
  const { host = "", origin } = request.headers;
  if (!ownNames.has(host.replace(/:\d+$/, ""))) return false;
  if (request.method !== "POST") return request.headers["sec-fetch-site"] !== "cross-site";
  return origin === `http://${host}` && (request.headers["content-type"] ?? "").startsWith("application/json");
}

function bunFolders(): Plugin {
  return {
    name: "bunFolders",
    enforce: "pre",
    transform(code, id, options) {
      if (!options?.ssr || !code.includes("import.meta.dir")) return null;
      return { code: code.replace(/\bimport\.meta\.dir\b/g, JSON.stringify(dirname(id.split("?")[0]))), map: null };
    },
  };
}

function mapApi(): Plugin {
  return {
    name: "mapApi",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith("/api/")) return next();
        const refuse = (status: number, error: string) => {
          response.statusCode = status;
          response.setHeader("content-type", "application/json");
          response.end(JSON.stringify({ error }));
        };
        if (!fromThisPage(request)) return refuse(403, "only log's own map may ask");
        try {
          const { answerApi } = (await server.ssrLoadModule(apiServerPath)) as typeof import("./apiServer.ts");
          const url = new URL(request.url, "http://map");
          const reply = await answerApi({ method: request.method ?? "GET", path: url.pathname, query: url.searchParams, body: request.method === "POST" ? await bodyOf(request) : null });
          if (reply.kind === "refused") return refuse(reply.status, reply.error);
          response.setHeader("content-type", reply.kind === "json" ? "application/json" : reply.type);
          if (reply.kind === "bytes") response.setHeader("cache-control", "private, max-age=86400");
          response.end(reply.kind === "json" ? JSON.stringify(reply.body) : Buffer.from(reply.bytes));
        } catch (error) {
          refuse(500, error instanceof Error ? error.message : String(error));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [bunFolders(), mapApi()],
  resolve: {
    dedupe: ["three"],
    alias: [
      { find: /^@liquid-dom\/layout\/(.+)$/, replacement: liquidDom("layout/src/$1.ts") },
      { find: /^@liquid-dom\/layout$/, replacement: liquidDom("layout/src/index.ts") },
      { find: /^@liquid-dom\/core\/layout$/, replacement: liquidDom("core/src/layout.ts") },
      { find: /^@liquid-dom\/core\/corners$/, replacement: liquidDom("core/src/corner-smoothing.ts") },
      { find: /^@liquid-dom\/core$/, replacement: liquidDom("core/src/index.ts") },
      { find: /^@liquid-dom\/three$/, replacement: liquidDom("three/src/index.ts") },
    ],
  },
  ssr: { external: ["bun:sqlite"] },
  optimizeDeps: { entries: ["index.html", "morph.html"], esbuildOptions: { target: "es2022" } },
  build: {
    target: "es2022",
    rollupOptions: { input: { main: fileURLToPath(new URL("./index.html", import.meta.url)), morph: fileURLToPath(new URL("./morph.html", import.meta.url)) } },
  },
  server: {
    port: 5180,
    strictPort: true,
    hmr: true,
    watch: { usePolling: true, interval: 100, ignored: ["**/vendor/liquidDom/demo/**"] },
    fs: { allow: [repoRoot] },
  },
});
