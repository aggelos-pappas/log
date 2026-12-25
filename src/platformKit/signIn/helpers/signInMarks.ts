import type { Platform } from "../../../cli/runner/helpers/platforms.ts";
import { BROWSER_SESSION_NEEDS } from "./sessionShapes.ts";

export interface SignInMarks {
  cookies: readonly string[];
  storage: { origin: string; keys: readonly string[]; contains: string } | null;
}

const FACEBOOK_MARKS: SignInMarks = { cookies: ["xs", "c_user"], storage: null };
const STORAGE_PROOF: Partial<Record<Platform, string>> = { telegram: "userId" };

export function signInMarksOf(platform: Platform): SignInMarks | null {
  if (platform === "facebook") return FACEBOOK_MARKS;
  const needs = BROWSER_SESSION_NEEDS[platform];
  const storage = needs.sessionStorage ? { origin: needs.sessionStorage.origin, keys: needs.sessionStorage.keys, contains: STORAGE_PROOF[platform] ?? "" } : null;
  return needs.sessionCookies.length || storage ? { cookies: needs.sessionCookies, storage } : null;
}
