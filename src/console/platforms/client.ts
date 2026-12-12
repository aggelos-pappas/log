import { PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import { loadPlatformSchema, schemaView, thingsOf } from "../../platformKit/schema/index.ts";
import type { PlatformSchemaView } from "../../platformKit/schema/index.ts";
import { readConnectionRows } from "../connections/index.ts";
import type { ConnectionAccount } from "../connections/index.ts";
import { READ_EFFECT, SIGNED_IN } from "./types.ts";
import type { ConsolePlatformRow, ConsolePlatforms } from "./types.ts";

export function consolePlatformOf(value: unknown): Platform | null {
  const name = typeof value === "string" ? value.trim().toLowerCase() : "";
  return PLATFORMS.find((platform) => platform.toLowerCase() === name) ?? null;
}

export function platformRowOf(view: PlatformSchemaView, accounts: readonly ConnectionAccount[]): ConsolePlatformRow {
  const mine = accounts.filter((account) => account.platform === view.platform);
  return {
    platform: view.platform,
    label: view.label,
    session: view.session,
    accounts: mine.length,
    signedIn: mine.filter((account) => account.state === SIGNED_IN).length,
    actions: view.actions.length,
    writes: view.actions.filter((action) => action.effect !== READ_EFFECT).length,
    reads: view.reads.length,
    things: thingsOf(view),
  };
}

export function consoleDetailOf(view: PlatformSchemaView | null): PlatformSchemaView | null {
  return view ? { ...view, reads: view.reads.map((read) => ({ ...read, providers: [] })) } : null;
}

export function loadConsolePlatforms(options: { platform?: unknown; accounts?: readonly ConnectionAccount[] } = {}): ConsolePlatforms {
  const wanted = options.platform === undefined || options.platform === null || options.platform === "" ? null : consolePlatformOf(options.platform);
  if (options.platform !== undefined && options.platform !== null && options.platform !== "" && !wanted) throw new Error("consolePlatformInvalid");
  const views = PLATFORMS.map((platform) => schemaView(loadPlatformSchema(platform)));
  const accounts = options.accounts ?? readConnectionRows();
  return {
    schemaVersion: 1,
    source: "workspace",
    generatedAt: new Date().toISOString(),
    treg: { repo: views[0].treg.repo, commit: views[0].treg.commit },
    platforms: views.map((view) => platformRowOf(view, accounts)),
    detail: wanted ? consoleDetailOf(views.find((view) => view.platform === wanted) ?? null) : null,
  };
}
