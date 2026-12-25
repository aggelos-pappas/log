import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PlannedEdit } from "../types.ts";
import { addImport, addToArray, addToObject, hasImport, objectHasKey } from "./astEdits.ts";

export interface ConsolePiece {
  piece: string;
  where: string;
  done: boolean;
}

export const CONSOLE_FILES = {
  connections: "site/apps/web/src/pages/console/ConnectionsPage.tsx",
  previews: "site/apps/web/src/landing/PlatformDemos.tsx",
  logos: "site/apps/web/src/pages/console/EventLogo.tsx",
} as const;

const SERVICE_KEYS: Readonly<Record<string, string>> = { twitter: "x" };

export function consoleServiceOf(platform: string): string {
  return SERVICE_KEYS[platform] ?? platform;
}

function readText(root: string, path: string): string {
  try {
    return readFileSync(join(root, path), "utf8");
  } catch {
    return "";
  }
}

function blockFrom(source: string, start: string): string {
  const at = source.indexOf(start);
  if (at < 0) return "";
  const end = source.indexOf("\n}", at);
  return source.slice(at, end < 0 ? undefined : end);
}

export function consolePieces(root: string, platform: string): ConsolePiece[] {
  const service = consoleServiceOf(platform);
  const card = readText(root, CONSOLE_FILES.connections).split("\n").find((line) => line.includes(`service: '${service}'`)) ?? "";
  const previews = blockFrom(readText(root, CONSOLE_FILES.previews), "export const PLATFORM_DEMOS");
  const logos = readText(root, CONSOLE_FILES.logos).split("\n").find((line) => line.startsWith("const platformIcons")) ?? "";
  return [
    { piece: "its card in Connections' \"Add a connection\" (label, logo and a one-line summary)", where: `PLATFORMS in ${CONSOLE_FILES.connections}, service '${service}'`, done: Boolean(card) },
    { piece: "a real logo on that card, not the plug fallback", where: `the icon of service '${service}' in ${CONSOLE_FILES.connections}`, done: Boolean(card) && !/icon: faPlug\b/.test(card) },
    { piece: "its animated preview above that card, showing what log really does there", where: `PLATFORM_DEMOS in ${CONSOLE_FILES.previews}, key ${service}`, done: new RegExp(`\\n\\s+${service}: `).test(previews) },
    { piece: "its logo in Events and Platforms, not the plug fallback", where: `platformIcons in ${CONSOLE_FILES.logos}, key ${platform}`, done: new RegExp(`[{,]\\s*${platform}: (?!faPlug\\b)\\w`).test(logos) },
    { piece: "its schema, which the Platforms pages and the terminal console read", where: `src/${platform}/schema.yaml`, done: existsSync(join(root, `src/${platform}/schema.yaml`)) },
    { piece: "its list of message types, which cards and check:messageTypes read", where: `src/${platform}/messages.yaml`, done: existsSync(join(root, `src/${platform}/messages.yaml`)) },
  ];
}

export const SIMPLE_ICONS_DIR = "site/apps/web/node_modules/simple-icons/icons";

export const BRAND_ICONS_FILE = "site/apps/web/src/lib/brandIcons.ts";

export function simpleIconOf(root: string, platform: string): string | null {
  const slug = platform.toLowerCase();
  return existsSync(join(root, SIMPLE_ICONS_DIR, `${slug}.svg`)) ? `si${slug[0].toUpperCase()}${slug.slice(1)}` : null;
}

export function consoleEdits(root: string, names: { name: string; label: string; hosts: string[] }): PlannedEdit[] {
  const service = consoleServiceOf(names.name);
  const simpleIcon = simpleIconOf(root, names.name);
  const brandIcon = `fa${names.name[0].toUpperCase()}${names.name.slice(1)}`;
  const icon = simpleIcon ? brandIcon : "faPlug";
  const quoted = (text: string) => `'${text.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  const card = `{ service: ${quoted(service)}, label: ${quoted(names.label)}, icon: ${icon}, summary: ${quoted(`Keep the account\u2019s ${names.label} session and check it.`)} }`;
  const color = simpleIcon ? `\`#\${${simpleIcon}.hex}\`` : "'#2A8CFF'";
  const preview = `sessionCheckDemo({ label: ${quoted(names.label)}, site: ${quoted(names.hosts[0] ?? `${names.name}.com`)}, color: ${color} })`;
  const withImport = (source: string, from: string, name: string) => (hasImport(source, from, name) ? source : addImport(source, from, name));
  const edits: PlannedEdit[] = [];
  if (simpleIcon) edits.push({ path: BRAND_ICONS_FILE, what: `${brandIcon}, ${names.label}'s logo from simple-icons`, apply: (s) => `${withImport(s, "simple-icons", simpleIcon).trimEnd()}\nexport const ${brandIcon} = brandIconOf(${simpleIcon})\n`, landed: (s) => s.includes(`export const ${brandIcon} =`) });
  edits.push({ path: CONSOLE_FILES.connections, what: `Connections' "Add a connection" gains ${names.label}'s card${simpleIcon ? " with its logo" : " (plug icon: no simple-icons logo, add one)"}`, apply: (s) => addToArray(simpleIcon ? withImport(s, "@/lib/brandIcons", brandIcon) : s, "PLATFORMS", card), landed: (s) => s.includes(`service: ${quoted(service)}`) });
  if (simpleIcon) edits.push({ path: CONSOLE_FILES.logos, what: `Events and Platforms show ${names.label}'s logo`, apply: (s) => addToObject(withImport(s, "@/lib/brandIcons", brandIcon), "platformIcons", names.name, brandIcon), landed: (s) => objectHasKey(s, "platformIcons", names.name) });
  edits.push({ path: CONSOLE_FILES.previews, what: `${names.label} gets a starter preview of its session check`, apply: (s) => addToObject(simpleIcon ? withImport(s, "simple-icons", simpleIcon) : s, "PLATFORM_DEMOS", service, preview), landed: (s) => objectHasKey(s, "PLATFORM_DEMOS", service) });
  return edits;
}

export function missingConsolePieces(root: string, platform: string): ConsolePiece[] {
  return consolePieces(root, platform).filter((piece) => !piece.done);
}

export function unfinishedConsoleText(label: string, missing: ConsolePiece[]): string[] {
  if (!missing.length) return [];
  return [
    `!!! ${label} IS NOT FINISHED. The console still needs ${missing.length} piece(s), and check:platforms fails every commit until each one is there:`,
    ...missing.map((piece) => `  - ${piece.piece}: ${piece.where}`),
    "!!! Make every piece above in this same pass, then run bun run check:platforms. As the platform gains actions, show them in its preview too (PLATFORM_DEMOS), not only the session check.",
  ];
}
