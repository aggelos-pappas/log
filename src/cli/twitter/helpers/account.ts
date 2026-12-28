import { findTwitterAccount, recordTwitterSession, twitterGate } from "../../../twitter/account/session/index.ts";
import type { TwitterAccount, TwitterEngineRun, TwitterEngineSpec } from "../../../twitter/account/session/index.ts";
import { recordLogWrite } from "../../../twitter/ownActivity/index.ts";
import { isBusy, whenFree } from "../../../inbox/store/index.ts";
import { refuse } from "../../runner/helpers/index.ts";
import type { CommandContext, CommandResult } from "../../runner/types.ts";

export type Engine = (spec: TwitterEngineSpec) => Promise<TwitterEngineRun>;

export async function openTwitterAccount(context: CommandContext, label: string, ref: string): Promise<{ ok: true; account: TwitterAccount; engine: Engine } | { ok: false; result: CommandResult }> {
  const account = await findTwitterAccount(context.accounts, ref);
  const gate = twitterGate(account);
  if (!gate.ok) return { ok: false, result: refuse(label, gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail) };
  const direct = context.directTwitter;
  if (!direct) return { ok: false, result: { code: 1, stderr: `log ${label}: the direct-API engine isn't wired in this context` } };
  const engine: Engine = async (spec) => {
    const run = await direct(account, spec);
    recordLogWrite(account.accountName, spec, run);
    try {
      for (const line of await whenFree(() => recordTwitterSession(context.accounts, account, run, context.now?.() ?? new Date()), context.sleep)) context.err(line);
    } catch (error) {
      if (!isBusy(error)) throw error;
      context.err(`${account.accountName}: X answered, but log.db stayed locked, so its session state wasn't saved this time`);
    }
    return run;
  };
  return { ok: true, account, engine };
}

export function governorLine(run: TwitterEngineRun): string | null {
  const g = run.answer.governor;
  if (!g) return null;
  return `  governor: ${g.day_count}/${g.daily_cap} requests and ${g.mutation_count} writes today${g.cooldown_active ? `, paused ${Math.ceil(g.cooldown_remaining_s / 60)} min` : ""}`;
}
