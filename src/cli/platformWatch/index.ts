import type { AccountStore } from "../../accounts/store/index.ts";
import { ownOrAttach } from "../../inbox/relay/index.ts";
import { feedCatchUp, feedPosition, recordFeedPosition, storeFeedEvent } from "../../platformKit/inboxFeed/index.ts";
import type { FeedEvent } from "../../platformKit/inboxFeed/index.ts";
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate } from "../../platformKit/session/index.ts";
import { isErrorCode } from "../../errors/catalog/index.ts";
import type { Platform } from "../runner/helpers/platforms.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandContext, CommandInput } from "../runner/types.ts";

export interface PlatformWatchParts {
  platform: Platform;
  label: string;
  how: string;
  find: (store: AccountStore, ref: string) => Promise<PlatformAccount>;
  gate: (account: PlatformAccount) => PlatformGate;
  record: (store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date) => Promise<string[]>;
  read: (context: CommandContext) => ((account: PlatformAccount, spec: PlatformEngineSpec) => PlatformEngineRun) | undefined;
  live: (context: CommandContext) => ((account: PlatformAccount, spec: PlatformEngineSpec, onLive: (event: Record<string, unknown>) => void) => Promise<PlatformEngineRun>) | undefined;
}

export function platformWatchLine(event: Record<string, unknown>): string {
  if (event.type === "message") return `${event.at ?? ""} ${event.title ?? event.chat} · ${event.fromMe ? "me" : String(event.from ?? "?")}${event.quiet ? " (kept quietly)" : ""}: ${String(event.text ?? "").replace(/\s+/g, " ").slice(0, 200)}`;
  return `${String(event.type)}${event.reason ? `: ${String(event.reason)}` : ""}`;
}

export function platformWatchCommand(parts: PlatformWatchParts): Command {
  const { platform, label } = parts;
  const name = `${platform} watch`;
  const usage = [
    `Usage: log ${name} --account <accountName> [--seconds <s>] [--inbox] [--json]`,
    `Takes in a ${label} account's new messages as they arrive, on the direct-API engine: ${parts.how} It is the account's one owner (rule 105): a second watch attaches to it. After a drop or a restart it catches up from its saved position (rule 123). --seconds stops after that long (at least 5); otherwise it runs until stopped. Sends nothing.`,
  ].join("\n");
  const input: CommandInput = {
    forms: [
      {
        words: [],
        summary: `Take in a ${label} account's new messages as they arrive, sending nothing`,
        positionals: [],
        flags: [
          { name: "account", kind: "string", required: true, description: `The ${label} account's accountName` },
          { name: "seconds", kind: "number", min: 0, refusal: "secondsInvalid", description: "Stop after this many seconds (at least 5); default: until stopped" },
          { name: "inbox", kind: "boolean", description: "Hand each new message from someone else to the inbox hook" },
          JSON_FLAG,
        ],
      },
    ],
  };
  return {
    usage,
    platform,
    name: "watch",
    longRunning: true,
    effect: "read",
    input,
    summary: `Take in a ${label} account's new messages as they arrive, catching up after a drop, sending nothing`,
    args: "--account <a> [--seconds <s>] [--inbox] [--json]",
    async run(context, argv) {
      const parsed = parseArgs(argv, parserSpecOf(input));
      if (!parsed.ok) return refuseInput(name, parsed.error, usage);
      if (parsed.positionals.length) return refuseInput(name, "takes no words, only flags", usage);
      const seconds = numberOf(parsed, "seconds") ?? 0;
      if (seconds !== 0 && seconds < 5) return refuse(name, "secondsInvalid", "--seconds must be at least 5");
      const json = parsed.flags["json"] === true;
      try {
        const account = await parts.find(context.accounts, String(parsed.flags["account"]));
        const gate = parts.gate(account);
        if (!gate.ok) return refuse(name, gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
        const live = parts.live(context);
        const read = parts.read(context);
        if (!live || !read) return refuse(name, "engineNotBuilt", "the direct-API engine isn't wired in this context");
        const now = () => context.now?.() ?? new Date();
        let heard = 0;
        const owned = await ownOrAttach(platform, account.accountName, {
          inbox: parsed.flags["inbox"] === true,
          seconds,
          onAttached: (event) => context.err(event.type === "relayJoined" ? `${account.accountName}: attached to the one ${label} watch already open, nothing new opened` : json ? JSON.stringify(event) : platformWatchLine(event)),
          run: async (emit) => {
            context.err(`${account.accountName}: the one owner of ${label}'s watch${seconds ? `, for ${seconds} s` : ", until stopped"}`);
            const run = await live(account, { action: "watch", seconds, since: feedPosition(platform, account.accountName) } as PlatformEngineSpec, (raw) => {
              if (raw.type === "sessionRefreshed") {
                void parts.record(context.accounts, account, { answer: { ok: true, loginState: "loggedIn" }, refreshed: raw.refreshed as Record<string, string> }, now());
                return;
              }
              const event = raw as unknown as FeedEvent;
              emit(raw);
              const stored = storeFeedEvent(platform, account.accountName, event, now());
              recordFeedPosition(platform, account.accountName, event, now());
              if (stored === "pushed") heard++;
              if (stored !== "kept") context.err(json ? JSON.stringify(raw) : platformWatchLine(raw));
            });
            await parts.record(context.accounts, account, run, now());
            return run;
          },
          log: (line) => context.err(line),
          catchUp: (gap) => feedCatchUp(platform, account, gap, read, now()),
        });
        if ("refused" in owned) return refuse(name, "watcherAlreadyRunning", owned.refused);
        if (!owned.owner) return { code: owned.attached.ok ? 0 : 1, stdout: `log ${name}: ${account.accountName}: attached to the one owner, ${owned.attached.events} event(s) received; ${owned.attached.reason}` };
        const answer = owned.result.answer;
        if (json) return { code: answer.ok ? 0 : 1, stdout: JSON.stringify({ engine: "directApi", platform, account: account.accountName, ...answer }, null, 2) };
        if (!answer.ok) return refuse(name, isErrorCode(answer.code) ? answer.code : "commandFailed", `${account.accountName}: ${answer.code ?? "failed"}: ${answer.detail ?? ""}`);
        return { code: 0, stdout: `log ${name}: ${account.accountName}: ${heard} message(s) for the inbox in ${answer.watchedSeconds ?? seconds} s.` };
      } catch (error) {
        return refuseError(name, error);
      }
    },
  };
}
