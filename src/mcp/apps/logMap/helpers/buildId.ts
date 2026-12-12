import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { kitWidgetFiles } from "./kitWidget.ts";
import { LOG_MAP_URI } from "../types.ts";

const APP_DIR = fileURLToPath(new URL("..", import.meta.url));
const SHARED_DIR = fileURLToPath(new URL("../../widgetKit", import.meta.url));

export function buildIdOf(parts: string[]): string {
  let hash = 5381;
  for (const part of parts) for (let i = 0; i < part.length; i++) hash = ((hash * 33) ^ part.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

export function logMapBuildParts(dir: string = APP_DIR): string[] {
  const parts: string[] = [];
  const walk = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|css|html|js)$/.test(entry.name) && !entry.name.includes(".test.")) {
        const size = statSync(path);
        parts.push(`${entry.name}:${size.size}:${size.mtimeMs}`);
      }
    }
  };
  walk(dir);
  if (dir === APP_DIR) walk(SHARED_DIR);
  const kit = kitWidgetFiles();
  if (kit) parts.push(`kit:${kit.modules.length}:${kit.kit.length}:${kit.css.length}`);
  return parts;
}

let remembered: string | null = null;

export function logMapBuildId(): string {
  remembered ??= buildIdOf(logMapBuildParts());
  return remembered;
}

export function logMapUri(): string {
  return `${LOG_MAP_URI}/${logMapBuildId()}`;
}
