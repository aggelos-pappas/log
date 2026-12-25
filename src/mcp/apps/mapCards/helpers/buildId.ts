import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIdOf } from "../../logMap/helpers/buildId.ts";
import { BROWSER_VIEW_URI } from "../../browserView/types.ts";
import { AROUND_URI } from "../types.ts";

const folders = ["..", "../../widgetKit", "../../browserView/widget", "../../../../memory/map/app"].map((path) => fileURLToPath(new URL(path, import.meta.url)));
const skipped = new Set(["node_modules", "reference"]);

function partsOf(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name))
    .flatMap((entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return skipped.has(entry.name) || entry.name.startsWith(".") ? [] : partsOf(path);
      if (!/\.(ts|woff)$/.test(entry.name) || entry.name.includes(".test.")) return [];
      const { size, mtimeMs } = statSync(path);
      return [`${entry.name}:${size}:${mtimeMs}`];
    });
}

let remembered: string | null = null;

function buildNow(): string {
  remembered ??= buildIdOf(folders.flatMap(partsOf));
  return remembered;
}

export const aroundUri = (): string => `${AROUND_URI}/${buildNow()}`;
export const browserPageUri = (): string => `${BROWSER_VIEW_URI}/${buildNow()}`;
