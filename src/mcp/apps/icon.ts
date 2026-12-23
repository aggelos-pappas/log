import { readFileSync } from "node:fs";

const FILE = new URL("../../../antigravityPlugin/assets/logo.svg", import.meta.url);

export interface LogIcon {
  src: string;
  mimeType: string;
  sizes: string[];
}

let drawn: string | null = null;

export function logMark(): string {
  drawn ??= readFileSync(FILE, "utf8").trim();
  return drawn;
}

export function logIcons(): LogIcon[] {
  return [{ src: `data:image/svg+xml;base64,${Buffer.from(logMark()).toString("base64")}`, mimeType: "image/svg+xml", sizes: ["any"] }];
}
