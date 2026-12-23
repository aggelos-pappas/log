import { fileURLToPath } from "node:url";
import { logMark } from "../../icon.ts";
import { condensedCss, condensedHtml, condensedStart } from "../../widgetKit/condensed/page.ts";
import { blocksGlassCss } from "../../report/view/glass.ts";
import { readBlocksNoted } from "../../../../../vendor/hermesGenui/web/src/core/readBlocks.ts";
import { blockTypes } from "../../../../../vendor/hermesGenui/web/src/registry.tsx";
import { hermesKitCss } from "../../report/view/server.tsx";
import { registerLogBlocks } from "./register.ts";

const ENTRY = fileURLToPath(new URL("./main.tsx", import.meta.url));

const FRAME = [
  "html,body{margin:0;background:transparent}",
  "html{overflow:auto}body{overflow:visible}",
  "*{scrollbar-width:none;-ms-overflow-style:none}",
  "*::-webkit-scrollbar{display:none;width:0;height:0;background:transparent}",
  "body{padding:4px 2px}",
  "html body .hb-table-scroll,html body .hb-dash{max-height:none;height:auto;overflow-y:visible}",
  ".logBlocks.logview{margin:0;border-radius:0;overflow:visible;max-width:100%;overflow-wrap:anywhere;background:transparent}",
  ".logBlocksHead{margin:2px 2px 10px;font-family:'Geist',ui-sans-serif,system-ui,sans-serif}",
  ".logBlocksTitle{font-size:16px;font-weight:600;color:#0f1115}",
  ".logBlocksSub{font-size:12.5px;color:#6b7280;margin-top:2px}",
  ".dark .logBlocksTitle{color:#f2f3f5}",
  ".dark .logBlocksSub{color:#9aa0a9}",
].join("");

let script: Promise<string> | null = null;

export async function blocksScript(): Promise<string> {
  script ??= (async () => {
    const output = await Bun.build({ entrypoints: [ENTRY], target: "browser", format: "esm", minify: true, loader: { ".css": "text" }, define: { "process.env.NODE_ENV": '"production"' } });
    if (!output.success || !output.outputs[0]) throw new Error(`blocksBuildFailed: ${output.logs.map((log) => log.message).join("; ")}`);
    return output.outputs[0].text();
  })().catch((error: unknown) => {
    script = null;
    throw error;
  });
  return script;
}

export function blocksPage(code: string, baked?: unknown): string {
  const safe = code.replace(/<\/script/gi, "<\\/script");
  const data = baked ? `<script type="application/json" id="log:blocks-data">${JSON.stringify(baked).replace(/</g, "\\u003c")}</script>` : "";
  return `<!doctype html><html lang="en" ${condensedStart("flow")}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>log</title><style>${hermesKitCss()}${FRAME}${blocksGlassCss()}${condensedCss}</style>${data}</head><body>${condensedHtml(logMark())}<div id="root"></div><script type="module">${safe}</script></body></html>`;
}

let page: Promise<string> | null = null;

export function blocksHtml(): Promise<string> {
  page ??= blocksScript().then((code) => blocksPage(code)).catch((error: unknown) => {
    page = null;
    throw error;
  });
  return page;
}

export async function blocksPreviewHtml(baked: unknown): Promise<string> {
  return blocksPage(await blocksScript(), baked);
}

export function readLogBlocks(raw: unknown): { blocks: Record<string, unknown>[]; dropped: { path: string; why: string }[] } {
  registerLogBlocks();
  const { blocks, dropped } = readBlocksNoted(raw);
  return { blocks: blocks as unknown as Record<string, unknown>[], dropped: dropped.map((d) => ({ path: d.path, why: d.why })) };
}

export function knownBlockTypes(): string[] {
  registerLogBlocks();
  return blockTypes();
}
