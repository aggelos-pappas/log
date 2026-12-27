import { rememberProfiles } from "../../../inbox/store/index.ts";
import { saveProfileAvatars } from "../../../inbox/profiles/index.ts";
import { twitterFollowerProfile } from "../../../storage/platform/index.ts";
import { getState, putState } from "../../../storage/state/index.ts";
import type { TwitterFollower, TwitterSessionAnswer } from "../../../twitter/account/session/index.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";
import { governorLine, openTwitterAccount } from "./account.ts";

export const FOLLOWERS_USAGE = [
  "Usage: log twitter followers --account <accountName> [--limit <n>] [--resume] [--json]",
  "Reads the account's own followers on the direct-API engine (no browser; direct unless it has a proxy, rule 80), newest first: handle, user id, name, bio, website and the links in the bio (full addresses, not t.co), location, follower and post counts, whether they take DMs. Sends nothing. Each follower's profile is kept in log.db (identityProfiles) as each part of the list is read, so report draws it later with no X call.",
  "X's own answer decides: the session check first, then X's followers list a page at a time, a random pause apart, each page counted by the governor. --limit is how many to read, default 200, at most 4000; whole pages are kept, so a few more can come back. A read that stopped, at its limit or on X's refusal, keeps its place, and --resume carries on from there.",
].join("\n");

export const FOLLOWERS_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "An account's followers, newest first, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The TWITTER socialAccount's accountName (its handle)" },
        { name: "limit", kind: "integer", min: 1, max: 4000, refusal: "limitInvalid", description: "How many followers to read (default 200, at most 4000)" },
        { name: "resume", kind: "boolean", description: "Carry on where the last read stopped, instead of starting at the newest" },
        JSON_FLAG,
      ],
    },
  ],
};

const flat = (text: string, max: number) => {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};

function line(f: TwitterFollower, i: number): string {
  if (f.profileMissing) return `  ${i + 1}. @${f.handle ?? f.userId} · X gave no profile`;
  const links = [...new Set([f.website, ...(f.bioLinks ?? [])].filter(Boolean))];
  return `  ${i + 1}. @${f.handle ?? f.userId} · ${f.followers} followers${f.location ? ` · ${flat(f.location, 40)}` : ""}${f.canDm === false ? " · no dms" : ""}${f.bio ? `\n     ${flat(f.bio, 140)}` : ""}${links.length ? `\n     ${links.join(" · ")}` : ""}`;
}

const BATCH = 500;

interface FollowersPlace {
  cursor: string | null;
  read: number;
}

type FollowersCall = { answer: TwitterSessionAnswer; refreshed?: unknown };

async function readFollowers<T extends FollowersCall>(call: (limit: number, cursor: string | null) => Promise<T>, from: FollowersPlace, limit: number, keep: (part: TwitterFollower[], place: FollowersPlace) => Promise<void>): Promise<T> {
  const all: TwitterFollower[] = [];
  let cursor = from.cursor;
  let pages = 0;
  for (;;) {
    const run = await call(Math.min(BATCH, limit - all.length), cursor);
    const known = new Set(all.map((f) => f.userId));
    const part = (run.answer.followers ?? []).filter((f) => !known.has(f.userId));
    all.push(...part);
    pages += run.answer.pages ?? 0;
    if (run.answer.followers) {
      cursor = run.answer.nextCursor ?? null;
      await keep(part, { cursor, read: from.read + all.length });
    }
    if (!run.answer.ok || !cursor || !part.length || all.length >= limit) {
      const { nextCursor: _place, ...answer } = run.answer;
      return { ...run, answer: { ...answer, ...(answer.followers ? { followers: all } : {}), ...(pages ? { pages } : {}) } };
    }
  }
}

export function profilesMissing(followers: readonly TwitterFollower[]): string | null {
  const missing = followers.filter((f) => f.profileMissing).length;
  return missing ? `X gave no bio, links or counts for ${missing} of ${followers.length}: those are left empty, never a 0` : null;
}

function render(account: string, answer: TwitterSessionAnswer): string {
  if (!answer.ok) return `log twitter followers: ${account}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}${answer.followers?.length ? `. ${answer.followers.length} were read and kept in log.db; --resume carries on from there once the owner says so (rule 94)` : ""}`;
  const list = answer.followers ?? [];
  return [`log twitter followers: @${account}, ${list.length} followers read${answer.complete ? " (all of them)" : ""}, newest first, via the direct-API engine (no browser):`, ...list.map(line), ...(answer.complete === false ? ["There are more: --resume carries on from here."] : [])].join("\n");
}

export const followersCommand: Command = {
  usage: FOLLOWERS_USAGE,
  platform: "twitter",
  name: "followers",
  effect: "read",
  input: FOLLOWERS_INPUT,
  summary: "Read an X account's own followers, sending nothing",
  args: "--account <a> [--limit <n>] [--resume] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(FOLLOWERS_INPUT));
    if (!parsed.ok) return refuseInput("twitter followers", parsed.error, FOLLOWERS_USAGE);
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, error: "inputInvalid", stderr: `log twitter followers: --account is needed\n${FOLLOWERS_USAGE}` };
    const limit = numberOf(parsed, "limit") ?? 200;
    try {
      const opened = await openTwitterAccount(context, "twitter followers", ref);
      if (!opened.ok) return opened.result;
      const account = opened.account.accountName;
      const saved = parsed.flags["resume"] === true ? getState<FollowersPlace>("followersRead", account)?.body ?? null : null;
      if (parsed.flags["resume"] === true && !saved?.cursor) context.err(`${account}: no stopped read to carry on from, so this one starts at the newest`);
      const from: FollowersPlace = saved?.cursor ? saved : { cursor: null, read: 0 };
      context.err(`${account}: followers read (up to ${limit}${from.cursor ? `, after the ${from.read} already read` : ""}) on the direct-API engine, X called directly`);
      const run = await readFollowers(
        (count, cursor) => opened.engine({ action: "followers", limit: count, ...(cursor ? { cursor } : {}) }),
        from,
        limit,
        async (part, place) => {
          const now = context.now?.() ?? new Date();
          const sightings = part.map((f) => twitterFollowerProfile(f as unknown as Record<string, unknown>));
          rememberProfiles("twitter", account, sightings, now);
          putState("followersRead", account, place);
          context.err(`${account}: ${place.read} followers read and kept`);
          await saveProfileAvatars("twitter", account, sightings, now);
        },
      );
      const code = run.answer.ok ? 0 : 1;
      const missing = profilesMissing(run.answer.followers ?? []);
      if (missing) context.err(`${account}: ${missing}`);
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", library: "twikit", account: opened.account.accountName, ...run.answer }, null, 2) };
      const governor = governorLine(run);
      return { code, stdout: [render(opened.account.accountName, run.answer), ...(governor ? [governor] : [])].join("\n") };
    } catch (error) {
      return refuseError("twitter followers", error);
    }
  },
};
