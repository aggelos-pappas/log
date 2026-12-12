import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import type { PlatformSchemaView, SessionNeeds } from "../../platformKit/schema/index.ts";

export interface ConsolePlatformRow {
  platform: Platform;
  label: string;
  session: SessionNeeds;
  accounts: number;
  signedIn: number;
  actions: number;
  writes: number;
  reads: number;
  things: string[];
}

export interface ConsolePlatforms {
  schemaVersion: 1;
  source: "workspace";
  generatedAt: string;
  treg: { repo: string; commit: string };
  platforms: ConsolePlatformRow[];
  detail: PlatformSchemaView | null;
}

export const READ_EFFECT = "read";
export const SIGNED_IN = "loggedIn";
