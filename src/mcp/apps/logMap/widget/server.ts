import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { kitWidgetFiles } from "../helpers/kitWidget.ts";
import { ledgerOn } from "../helpers/ledger.ts";
import { LOG_LOOK_ID, LOG_MAP_DATA_ID, LOG_MAP_KIT_PARTS } from "../types.ts";
import { logMapCss } from "./style.ts";
import { glassCardsRules } from "./glassCards.ts";
import { satoshiFaces } from "../../widgetKit/satoshi.ts";

const ENTRY = fileURLToPath(new URL("./main.ts", import.meta.url));

let script: Promise<string> | null = null;
let compressed: { kit: ReturnType<typeof kitWidgetFiles>; tag: string } | null = null;

export async function logMapScript(): Promise<string> {
  script ??= (async () => {
    const output = await Bun.build({ entrypoints: [ENTRY], target: "browser", format: "esm", minify: true, define: { "process.env.NODE_ENV": '"production"' } });
    if (!output.success || !output.outputs[0]) throw new Error(`logMapBuildFailed: ${output.logs.map((log) => log.message).join("; ")}`);
    return output.outputs[0].text();
  })().catch((error: unknown) => {
    script = null;
    throw error;
  });
  return script;
}

export function logMapPage(code: string, baked?: unknown): string {
  const safe = code.replace(/<\/script/gi, "<\\/script");
  const data = baked ? `<script type="application/json" id="${LOG_MAP_DATA_ID}">${JSON.stringify(baked).replace(/</g, "\\u003c")}</script>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>log Map</title><script>globalThis.__logLedger=${ledgerOn() ? 1 : 0}</script><style>${logMapCss()}</style><style>${satoshiFaces()}</style><style id="${LOG_LOOK_ID}">${glassCardsRules()}</style>${data}</head><body><div id="root"></div><div id="kit"></div>${kitParts()}<script type="module">${safe}</script></body></html>`;
}

function kitParts(): string {
  const kit = kitWidgetFiles();
  if (!kit) return "";
  if (compressed && compressed.kit === kit) return compressed.tag;
  const gz = gzipSync(Buffer.from(JSON.stringify(kit))).toString("base64");
  const tag = `<script type="text/plain" id="${LOG_MAP_KIT_PARTS.gz}">${gz}</script>`;
  compressed = { kit, tag };
  return tag;
}

let page: { kit: ReturnType<typeof kitWidgetFiles>; html: Promise<string> } | null = null;

export function logMapHtml(): Promise<string> {
  const kit = kitWidgetFiles();
  if (!page || page.kit !== kit) page = { kit, html: logMapScript().then((code) => logMapPage(code)).catch((error: unknown) => { page = null; throw error; }) };
  return page.html;
}

export async function logMapPreviewHtml(baked: unknown): Promise<string> {
  return logMapPage(await logMapScript(), baked);
}
