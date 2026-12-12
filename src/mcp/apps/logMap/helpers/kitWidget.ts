import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LOG_MAP_KIT_ENV, LOG_MAP_KIT_WIDGET_DIR } from "../types.ts";

export interface KitWidgetFiles {
  modules: string;
  kit: string;
  css: string;
}

let files: { key: string; value: KitWidgetFiles } | undefined;

function filesIn(dist: string): KitWidgetFiles | null {
  const css = existsSync(dist) ? readdirSync(dist).find((name) => /^kit(-[\w-]+)?\.css$/.test(name)) : undefined;
  if (!css || !existsSync(join(dist, "kit.js")) || !existsSync(join(dist, "kitModules.js"))) return null;
  const paths = [join(dist, "kitModules.js"), join(dist, "kit.js"), join(dist, css)];
  const key = JSON.stringify(paths.map((path) => [path, statSync(path).mtimeMs, statSync(path).size]));
  if (files?.key === key) return files.value;
  const [modules, kit, styles] = paths.map((path) => readFileSync(path, "utf8"));
  files = { key, value: { modules, kit, css: styles } };
  return files.value;
}

export function kitWidgetFiles(env: Record<string, string | undefined> = process.env): KitWidgetFiles | null {
  const root = env[LOG_MAP_KIT_ENV]?.trim();
  return root ? filesIn(join(root, LOG_MAP_KIT_WIDGET_DIR)) : null;
}
