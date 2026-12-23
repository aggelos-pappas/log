import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";
import { logMark } from "../../icon.ts";
import { condensedCss, condensedHtml, condensedStart } from "../../widgetKit/condensed/page.ts";
import { openingCss, waitNoteCss, openingHtml } from "./openingPage.ts";

const ENTRY = fileURLToPath(new URL("./main.ts", import.meta.url));
const APP = fileURLToPath(new URL("../../../../memory/map/app/", import.meta.url));
const glassFiles: Readonly<Record<string, string>> = { layout: "layout/src/index.ts", core: "core/src/index.ts", "core/layout": "core/src/layout.ts", "core/corners": "core/src/corner-smoothing.ts", three: "three/src/index.ts" };
const glassFile = (name: string): string => fileURLToPath(new URL(`../../../../../vendor/liquidDom/packages/${glassFiles[name] ?? name.replace(/^layout\/(.+)$/, "layout/src/$1.ts")}`, import.meta.url));

const appFiles: BunPlugin = {
  name: "appFiles",
  setup(build) {
    build.onResolve({ filter: /^@liquid-dom\// }, ({ path }) => ({ path: glassFile(path.slice("@liquid-dom/".length)) }));
    build.onResolve({ filter: /^three(-html-render)?(\/|$)/ }, ({ path }) => ({ path: Bun.resolveSync(path, APP) }));
    build.onResolve({ filter: /\.woff\?url$/ }, ({ path, importer }) => ({ path: Bun.resolveSync(path.slice(0, -"?url".length), importer.replace(/[^\\/]+$/, "")) }));
  },
};

let page: Promise<string> | null = null;

async function packPage(): Promise<string> {
  const output = await Bun.build({ entrypoints: [ENTRY], target: "browser", format: "esm", minify: true, loader: { ".woff": "dataurl" as never }, define: { "process.env.NODE_ENV": '"production"', "import.meta.hot": "undefined" }, plugins: [appFiles] });
  if (!output.success || !output.outputs[0]) throw new Error(`aroundBuildFailed: ${output.logs.map((log) => log.message).join("; ")}`);
  const code = (await output.outputs[0].text()).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3c!--");
  return `<!doctype html><html lang="en" ${condensedStart("stage")}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>log Map</title><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}#mapCanvas{position:fixed;inset:0;width:100vw;height:100vh;display:block}${openingCss}${waitNoteCss}${condensedCss}</style></head><body>${condensedHtml(logMark())}<canvas id="mapCanvas"></canvas>${openingHtml}<script type="module">${code}</script></body></html>`;
}

export function aroundHtml(): Promise<string> {
  page ??= packPage().catch((error: unknown) => {
    page = null;
    throw error;
  });
  return page;
}
