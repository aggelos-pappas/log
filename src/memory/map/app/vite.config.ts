import { defineConfig, type Plugin } from "vite";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const liquidDom = (path: string) => fileURLToPath(new URL(`../../../../vendor/liquidDom/packages/${path}`, import.meta.url));
const cardsServerPath = fileURLToPath(new URL("./cards/server.ts", import.meta.url));
const chatServerPath = fileURLToPath(new URL("./cards/chatServer.ts", import.meta.url));
const personServerPath = fileURLToPath(new URL("./cards/personServer.ts", import.meta.url));
const xPostServerPath = fileURLToPath(new URL("./cards/xPostServer.ts", import.meta.url));
const linkServerPath = fileURLToPath(new URL("./cards/linkServer.ts", import.meta.url));

const proxiedImageHosts = new Set(["pbs.twimg.com", "abs.twimg.com", "video.twimg.com"]);

function pictureType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  if (bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

function cardsApi(): Plugin {
  return {
    name: "mapCardsApi",
    configureServer(server) {
      server.middlewares.use("/api/cards/chats", async (request, response) => {
        const query = new URL(request.url ?? "", "http://map").searchParams;
        response.setHeader("content-type", "application/json");
        try {
          const { groupChatCards } = await server.ssrLoadModule(chatServerPath);
          const { attachThumbnails } = await server.ssrLoadModule(xPostServerPath);
          const cards = groupChatCards(query.get("platform") ?? "", Math.max(1, Math.min(50, Number(query.get("limit")) || 24)));
          await attachThumbnails(cards);
          response.end(JSON.stringify({ cards, source: "log.db chats, messages, memberships" }));
        } catch (error) {
          response.statusCode = 500;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
      server.middlewares.use("/api/cards/people", async (request, response) => {
        const query = new URL(request.url ?? "", "http://map").searchParams;
        response.setHeader("content-type", "application/json");
        try {
          const { personContextCards } = await server.ssrLoadModule(personServerPath);
          response.end(JSON.stringify({ cards: personContextCards(query.get("platform") ?? "", Math.max(1, Math.min(24, Number(query.get("limit")) || 12))), source: "log.db people, facts, chats" }));
        } catch (error) {
          response.statusCode = 500;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
      server.middlewares.use("/api/avatar/", async (request, response) => {
        const { avatarBytes } = await server.ssrLoadModule(chatServerPath);
        const bytes: Uint8Array | null = avatarBytes((request.url ?? "").replace(/^\//, "").split("?")[0]);
        const type = bytes ? pictureType(bytes) : null;
        if (!bytes || !type) {
          response.statusCode = 404;
          response.end();
          return;
        }
        response.setHeader("content-type", type);
        response.setHeader("cache-control", "private, max-age=86400");
        response.end(Buffer.from(bytes));
      });
      server.middlewares.use("/api/image", async (request, response) => {
        const wanted = new URL(request.url ?? "", "http://map").searchParams.get("url") ?? "";
        let target: URL;
        try {
          target = new URL(wanted);
        } catch {
          response.statusCode = 400;
          response.end();
          return;
        }
        if (target.protocol !== "https:" || !proxiedImageHosts.has(target.hostname)) {
          response.statusCode = 403;
          response.end();
          return;
        }
        try {
          const answer = await fetch(target);
          const bytes = new Uint8Array(await answer.arrayBuffer());
          const type = answer.headers.get("content-type") ?? pictureType(bytes) ?? "application/octet-stream";
          response.statusCode = answer.status;
          response.setHeader("content-type", type);
          response.setHeader("cache-control", "private, max-age=86400");
          response.end(Buffer.from(bytes));
        } catch {
          response.statusCode = 502;
          response.end();
        }
      });
      server.middlewares.use("/api/x/post", async (request, response) => {
        response.setHeader("content-type", "application/json");
        try {
          const { xPost } = await server.ssrLoadModule(xPostServerPath);
          response.end(JSON.stringify({ post: await xPost(new URL(request.url ?? "", "http://map").searchParams.get("id") ?? "") }));
        } catch (error) {
          response.statusCode = 502;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
      server.middlewares.use("/api/cards/person", async (request, response) => {
        const query = new URL(request.url ?? "", "http://map").searchParams;
        response.setHeader("content-type", "application/json");
        try {
          const { personContextFor } = await server.ssrLoadModule(personServerPath);
          response.end(JSON.stringify({ card: personContextFor((query.get("platform") ?? "twitter") as unknown, query.get("handle") ?? "") }));
        } catch (error) {
          response.statusCode = 500;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
      server.middlewares.use("/api/x/link", async (request, response) => {
        response.setHeader("content-type", "application/json");
        try {
          const { linkPreview } = await server.ssrLoadModule(linkServerPath);
          response.end(JSON.stringify({ preview: await linkPreview(new URL(request.url ?? "", "http://map").searchParams.get("href") ?? "") }));
        } catch (error) {
          response.statusCode = 502;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
      server.middlewares.use("/api/cards/twitter", async (request, response) => {
        const limit = Math.max(1, Math.min(50, Number(new URL(request.url ?? "", "http://map").searchParams.get("limit")) || 1));
        response.setHeader("content-type", "application/json");
        try {
          const { twitterLikeCards } = await server.ssrLoadModule(cardsServerPath);
          const answer = twitterLikeCards(limit) as { cards: { post?: { id?: string | null; isReply?: boolean } }[] };
          const { attachEmbeds } = await server.ssrLoadModule(xPostServerPath);
          await attachEmbeds(answer.cards);
          response.end(JSON.stringify(answer));
        } catch (error) {
          response.statusCode = 500;
          response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [cardsApi()],
  resolve: {
    dedupe: ["three"],
    alias: [
      { find: /^@liquid-dom\/layout\/(.+)$/, replacement: liquidDom("layout/src/$1.ts") },
      { find: /^@liquid-dom\/layout$/, replacement: liquidDom("layout/src/index.ts") },
      { find: /^@liquid-dom\/core\/layout$/, replacement: liquidDom("core/src/layout.ts") },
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
