import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { logHome } from "../../../config/logHome/index.ts";

export interface ShapedError {
  code: string;
  message: string;
  detail?: string;
  tool?: string;
  at?: string;
}

export function selfHealFile(): string {
  return process.env.LOG_SELF_HEAL_FILE || join(logHome(), "mcp", "selfHeal.jsonl");
}

export function recordShapedError(error: ShapedError): void {
  try {
    const file = selfHealFile();
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${JSON.stringify({ at: error.at ?? new Date().toISOString(), ...error })}\n`);
  } catch {
  }
}

export function pendingErrors(file = selfHealFile()): ShapedError[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as ShapedError];
      } catch {
        return [];
      }
    });
}
