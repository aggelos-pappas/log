import { governorCounts } from "../../../../directApi/governor/client.ts";
import type { GovernorCount } from "../../../../directApi/governor/types.ts";
import { readWaiting } from "../../../../inbox/waiting/index.ts";
import type { WaitingReport } from "../../../../inbox/waiting/index.ts";
import { PLATFORMS } from "../../../../cli/runner/helpers/platforms.ts";
import { workspaceAccounts, WORKSPACE_ACCOUNTS_MAX_LIMIT } from "../../../../platformKit/account/index.ts";
import type { WorkspaceAccount } from "../../../../platformKit/account/index.ts";

export interface OverviewDeps {
  accounts: () => WorkspaceAccount[];
  counts: () => GovernorCount[];
  waiting: (since: string) => WaitingReport;
  now: () => Date;
}

export const OVERVIEW_DEPS: OverviewDeps = {
  accounts: () => {
    const all: WorkspaceAccount[] = [];
    let cursor: string | null = "0";
    while (cursor !== null) {
      const page = workspaceAccounts({ limit: WORKSPACE_ACCOUNTS_MAX_LIMIT, cursor });
      all.push(...page.accounts);
      cursor = page.cursor;
    }
    return all;
  },
  counts: () => governorCounts(PLATFORMS),
  waiting: (since) => readWaiting({ since }),
  now: () => new Date(),
};

export const OVERVIEW_WAITING_ROWS = 15;

const signedIn = (a: WorkspaceAccount): boolean => a.sessionState === "loggedIn";

function ago(at: string, now: Date): string {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return "";
  const hours = Math.max(0, Math.round((now.getTime() - time) / 3_600_000));
  return hours < 1 ? "just now" : hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

export function overviewBlocks(deps: OverviewDeps = OVERVIEW_DEPS, since = "14d"): { title: string; subtitle: string; blocks: Record<string, unknown>[] } {
  const now = deps.now();
  const today = now.toISOString().slice(0, 10);
  const accounts = deps.accounts();
  const counts = new Map(deps.counts().filter((c) => c.day === today).map((c) => [`${c.platform}\u0000${c.account}`, c]));
  const waiting = deps.waiting(since);
  const live = accounts.filter(signedIn);
  const writes = [...counts.values()].reduce((n, c) => n + c.writes, 0);
  const requests = [...counts.values()].reduce((n, c) => n + c.requests, 0);
  const cooling = [...counts.values()].filter((c) => c.cooldownSeconds > 0);
  const rows = live.map((a) => {
    const c = counts.get(`${a.platform}\u0000${a.account}`);
    return [a.platform, a.account, c?.requests ?? 0, c?.writes ?? 0, c && c.cooldownSeconds > 0 ? `${Math.ceil(c.cooldownSeconds / 60)} min` : "—"];
  });
  const byPlatform = new Map<string, number>();
  for (const a of accounts) if (!signedIn(a)) byPlatform.set(a.platform, (byPlatform.get(a.platform) ?? 0) + 1);
  const blocks: Record<string, unknown>[] = [
    {
      type: "kpis",
      items: [
        { label: "Signed in", value: live.length, unit: `of ${accounts.length}` },
        { label: "Waiting on you", value: waiting.waiting.length },
        { label: "Opened, no reply", value: waiting.followUps.length },
        { label: "Writes today", value: writes },
      ],
    },
  ];
  if (cooling.length) blocks.push({ type: "callout", tone: "warning", title: "Cooling down", text: cooling.map((c) => `${c.platform} ${c.account}: ${Math.ceil(c.cooldownSeconds / 60)} min left`).join("; ") });
  if (rows.length) blocks.push({ type: "table", title: `Signed-in accounts today · ${requests} requests, ${writes} writes`, columns: ["Platform", "Account", "Requests", "Writes", "Cooldown"], rows });
  if (byPlatform.size) blocks.push({ type: "callout", tone: "info", title: "No session yet", text: [...byPlatform].map(([platform, n]) => `${n} ${platform}`).join(", ") });
  if (waiting.waiting.length)
    blocks.push({
      type: "table",
      title: "Waiting on you",
      columns: ["Who", "Platform", "Account", "What they said", "When"],
      rows: waiting.waiting.slice(0, OVERVIEW_WAITING_ROWS).map((w) => [w.who, `${w.platform}${w.kind === "group" ? " group" : ""}`, w.account, w.said.slice(0, 140), ago(w.at, now)]),
    });
  else blocks.push({ type: "callout", tone: "success", text: `Nobody is waiting on you in the last ${since}.` });
  return { title: "log today", subtitle: `${accounts.length} accounts · read from log.db and the governors · ${now.toISOString().slice(0, 16).replace("T", " ")} UTC`, blocks };
}
