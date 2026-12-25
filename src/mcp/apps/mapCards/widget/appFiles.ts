import { fileURLToPath } from "node:url";
import type { BunPlugin } from "bun";

const APP = fileURLToPath(new URL("../../../../memory/map/app/", import.meta.url));
const glassFiles: Readonly<Record<string, string>> = { layout: "layout/src/index.ts", core: "core/src/index.ts", "core/layout": "core/src/layout.ts", "core/corners": "core/src/corner-smoothing.ts", three: "three/src/index.ts" };
const glassFile = (name: string): string => fileURLToPath(new URL(`../../../../../vendor/liquidDom/packages/${glassFiles[name] ?? name.replace(/^layout\/(.+)$/, "layout/src/$1.ts")}`, import.meta.url));

export const appFiles: BunPlugin = {
  name: "appFiles",
  setup(build) {
    build.onResolve({ filter: /^@liquid-dom\// }, ({ path }) => ({ path: glassFile(path.slice("@liquid-dom/".length)) }));
    build.onResolve({ filter: /^three(-html-render)?(\/|$)/ }, ({ path }) => ({ path: Bun.resolveSync(path, APP) }));
    build.onResolve({ filter: /\.woff\?url$/ }, ({ path, importer }) => ({ path: Bun.resolveSync(path.slice(0, -"?url".length), importer.replace(/[^\\/]+$/, "")) }));
  },
};
