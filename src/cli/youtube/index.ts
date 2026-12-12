import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { findYoutubeAccount, recordYoutubeSession, youtubeGate } from "../../youtube/account/session/index.ts";
import type { PlatformAnswer } from "../../platformKit/session/index.ts";
import { isErrorCode } from "../../errors/catalog/index.ts";
import { loadFlow } from "../../browser/flow/index.ts";
import { runFlow } from "../flow/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export { youtubeCookiesCommand, youtubeCookiesDeps } from "./helpers/index.ts";

export const YOUTUBE_SESSION_USAGE = [
  "Usage: log youtube session check --account <accountName> [--json]",
  "Checks that YouTube still accepts the account's saved session, on the direct-API engine (youtubeApi: curl_cffi and YouTube Studio's own calls, no browser): GET studio.youtube.com/ for the channel and the signed-in user, then creator/get_creator_channels signed with SAPISIDHASH. Sends nothing.",
  "YouTube's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.",
].join("\n");

export const YOUTUBE_SESSION_INPUT: CommandInput = {
  forms: [
    {
      words: ["check"],
      summary: "Check that YouTube still accepts one account's saved session, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The YOUTUBE socialAccount's accountName (its handle)" },
        JSON_FLAG,
      ],
    },
  ],
};

function render(accountName: string, answer: PlatformAnswer): string {
  if (answer.ok) return `log youtube session check: ${accountName} is loggedIn${answer.screenName ? ` as ${answer.screenName}` : ""}, via the direct-API engine (YouTube Studio calls, no browser).`;
  return `log youtube session check: ${accountName}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}`;
}

export const youtubeSessionCommand: Command = {
  usage: YOUTUBE_SESSION_USAGE,
  platform: "youtube",
  name: "session",
  effect: "read",
  input: YOUTUBE_SESSION_INPUT,
  summary: "Check that YouTube still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row",
  args: "check --account <a> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(YOUTUBE_SESSION_INPUT));
    if (!parsed.ok) return refuseInput("youtube session", parsed.error, YOUTUBE_SESSION_USAGE);
    if (parsed.positionals[0] !== "check" || parsed.positionals.length > 1) return refuseInput("youtube session", "give check", YOUTUBE_SESSION_USAGE);
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return refuseInput("youtube session check", "--account is needed", YOUTUBE_SESSION_USAGE);
    try {
      const account = await findYoutubeAccount(context.accounts, ref);
      const gate = youtubeGate(account);
      if (!gate.ok) return refuse("youtube session check", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!context.directYoutube) return refuse("youtube session check", "engineNotBuilt", "the direct-API engine isn't wired in this context");
      context.err(`${account.accountName}: session check on the direct-API engine (YouTube Studio calls, no browser)`);
      const run = context.directYoutube(account, { action: "ping" });
      for (const line of await recordYoutubeSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "youtube", account: account.accountName, ...run.answer }, null, 2) };
      return { code, stdout: render(account.accountName, run.answer) };
    } catch (error) {
      return refuseError("youtube session check", error);
    }
  },
};

const APPROVED_BY: CommandInput["forms"][number]["flags"][number] = { name: "approvedBy", kind: "string", description: "Who approved it: needed with --live (rule 8)" };
const VIDEO_MAX_BYTES = 256 * 1024 * 1024 * 1024;
const TITLE_MAX = 100;
const DESCRIPTION_MAX = 5000;
const VISIBILITIES = ["private", "unlisted", "public"] as const;

export const YOUTUBE_POST_USAGE = [
  'Usage: log youtube post --account <accountName> --video <path> --title "<title>" [--description "<text>"] [--visibility private] [--short] [--madeForKids no] --alteredContent [--channel <channelId>] [--approvedBy <who>] [--live] [--now] [--json]',
  "Publishes one video to YouTube through the account's own browser (the youtubePublish flow), so YouTube Studio's own page makes the BotGuard-signed upload/createvideo and video_manager/metadata_update calls that the cookie engine can't make. Recorded from a real upload (inspect 20261203T192353): Select files hands over the video, the title and description are typed, made for kids No, altered content \"Yes, AI was used\", Next, Next, Next, Private, Save. The cookie engine (log youtube session check, cookies save) still signs its own reads with SAPISIDHASH.",
  "On --live it first checks the session on the direct-API engine (loggedIn), then opens the account's browser for the flow. A dry run unless --live, which needs --approvedBy (rule 8). YouTube's answer decides: upload/createvideo must answer a videoId and the Save metadata_update must answer UPDATE_SUCCESS, and anything else stops the run with nothing retried (rules 73, 94). The browser publish only does what was recorded: --visibility private (the default; unlisted and public are not recorded), the account's default channel, and a normal video (not a Short); any other value is refused (rule 29). --alteredContent is required, because the recording discloses AI (\"Yes, AI was used\"); a \"No, AI wasn't used\" publish is not recorded. --madeForKids takes only no. --channel refuses when the browser opens Studio on another channel. --tags is refused: Studio's tags call is not recorded. --now skips the 10-minute launch gap (rule 35).",
].join("\n");

const YOUTUBE_POST_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Publish one video to YouTube through the account's own browser; a dry run unless --live",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The YOUTUBE socialAccount's accountName" },
        { name: "video", kind: "string", required: true, description: "The video file to upload (MP4, MOV, WEBM, MKV or AVI)" },
        { name: "title", kind: "string", required: true, description: "The video's title, at most 100 characters, no < or >" },
        { name: "description", kind: "string", description: "The video's description, at most 5000 characters, no < or >" },
        { name: "visibility", kind: "string", description: "Only private is recorded (the default); unlisted and public are refused" },
        { name: "short", kind: "boolean", description: "Not recorded for the browser publish: refused" },
        { name: "madeForKids", kind: "string", description: "Only no: the video is not made for kids (always set, as Studio asks for an answer)" },
        { name: "alteredContent", kind: "boolean", description: "Required: answer Studio's altered or synthetic content question \"Yes, AI was used\" (the recorded answer)" },
        { name: "channel", kind: "string", description: "The channel id (UC...) the browser must open Studio on; refused when it opens another" },
        { name: "tags", kind: "string", description: "Not built yet: refused, Studio's tags call isn't recorded" },
        APPROVED_BY,
        { name: "live", kind: "boolean", live: true, description: "Publish it in the account's browser, only when the owner asked (rule 8); without it a dry run sends nothing" },
        { name: "now", kind: "boolean", description: "Skip the 10-minute launch gap only (rule 35)" },
        JSON_FLAG,
      ],
    },
  ],
};

export function youtubeMetadataProblem(title: string, description: string): string | null {
  if (!title.trim()) return "the title is empty";
  if (title.length > TITLE_MAX) return `the title is ${title.length} characters; YouTube takes at most ${TITLE_MAX}`;
  if (description.length > DESCRIPTION_MAX) return `the description is ${description.length} characters; YouTube takes at most ${DESCRIPTION_MAX}`;
  if (/[<>]/.test(title + description)) return "YouTube refuses < and > in a title or description";
  return null;
}

export const youtubePostCommand: Command = {
  usage: YOUTUBE_POST_USAGE,
  platform: "youtube",
  name: "post",
  effect: "write",
  input: YOUTUBE_POST_INPUT,
  summary: "Publish one video to YouTube through the account's own browser, so Studio makes the BotGuard-signed calls; a dry run unless --live",
  args: '--account <a> --video <path> --title "<title>" [--description "<text>"] [--visibility private] [--short] [--madeForKids no] --alteredContent [--channel <id>] [--approvedBy <who>] [--live] [--now] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(YOUTUBE_POST_INPUT));
    if (!parsed.ok) return refuseInput("youtube post", parsed.error, YOUTUBE_POST_USAGE);
    if (parsed.positionals.length) return refuseInput("youtube post", "takes no words, only flags", YOUTUBE_POST_USAGE);
    const ref = parsed.flags["account"];
    const videoFlag = parsed.flags["video"];
    const title = parsed.flags["title"];
    if (typeof ref !== "string" || typeof videoFlag !== "string" || typeof title !== "string") return refuseInput("youtube post", "--account, --video and --title are needed", YOUTUBE_POST_USAGE);
    if (parsed.flags["tags"] !== undefined) return refuse("youtube post", "youtubeFieldNotRecorded", "--tags: Studio's tags call isn't in a recording yet, so log doesn't send one");
    const madeForKids = typeof parsed.flags["madeForKids"] === "string" ? parsed.flags["madeForKids"] : "no";
    if (madeForKids !== "no") return refuse("youtube post", "youtubeFieldNotRecorded", `--madeForKids ${madeForKids}: only no is recorded (MDE_MADE_FOR_KIDS_TYPE_NOT_MFK)`);
    const description = typeof parsed.flags["description"] === "string" ? parsed.flags["description"] : "";
    const problem = youtubeMetadataProblem(title, description);
    if (problem) return refuse("youtube post", "youtubeMetadataInvalid", problem);
    const visibility = typeof parsed.flags["visibility"] === "string" ? parsed.flags["visibility"] : "private";
    if (!(VISIBILITIES as readonly string[]).includes(visibility)) return refuse("youtube post", "visibilityInvalid", `--visibility is private, unlisted or public, not ${visibility}`);
    const channel = typeof parsed.flags["channel"] === "string" ? parsed.flags["channel"].trim() : "";
    if (channel && !/^UC[A-Za-z0-9_-]{22}$/.test(channel)) return refuse("youtube post", "youtubeMetadataInvalid", `--channel ${channel} isn't a channel id (UC and 22 characters)`);
    const video = resolve(videoFlag);
    if (!existsSync(video) || !statSync(video).isFile()) return refuse("youtube post", "videoMissing", `no such video file ${video}`);
    if (!/\.(mp4|mov|webm|mkv|avi)$/i.test(video)) return refuse("youtube post", "videoTypeUnsupported", `${video} is not an MP4, MOV, WEBM, MKV or AVI`);
    const size = statSync(video).size;
    if (size > VIDEO_MAX_BYTES) return refuse("youtube post", "videoTooLarge", `${video} is ${size} bytes; YouTube takes at most 256 GB`);
    const live = parsed.flags["live"] === true;
    const approvedBy = typeof parsed.flags["approvedBy"] === "string" ? parsed.flags["approvedBy"] : "";
    if (live && !approvedBy) return refuse("youtube post", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    const short = parsed.flags["short"] === true;
    const alteredContent = parsed.flags["alteredContent"] === true;
    try {
      const account = await findYoutubeAccount(context.accounts, ref);
      const gate = youtubeGate(account);
      if (!gate.ok) return refuse("youtube post", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      const what = `${video} (${Math.round(size / 1024)} KB) as ${visibility}${short ? " Short" : ""} titled "${title}"${alteredContent ? ", altered content Yes" : ""}${channel ? ` on ${channel}` : ""}`;
      if (!live) return { code: 0, stdout: `log youtube post: dry run: ${account.accountName} would publish ${what} in its own browser through the youtubePublish flow (Studio makes the BotGuard-signed calls). Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
      if (visibility !== "private" || short || channel) return refuse("youtube post", "youtubeFieldNotRecorded", `the browser publish only does what was recorded: visibility private, no Short, the account's default channel. ${visibility !== "private" ? `--visibility ${visibility}` : short ? "--short" : "--channel"} isn't recorded yet (rule 29).`);
      if (!alteredContent) return refuse("youtube post", "youtubeFieldNotRecorded", "the recorded browser publish discloses AI (\"Yes, AI was used\"); pass --alteredContent, or record a \"No, AI wasn't used\" publish first (rule 29)");
      const flow = loadFlow("youtubePublish");
      if (!flow) return refuse("youtube post", "engineNotBuilt", "the youtubePublish flow is missing (src/browser/flow/definitions/youtubePublish.json)");
      if (!context.directYoutube) return refuse("youtube post", "engineNotBuilt", "the direct-API engine isn't wired in this context");
      context.err(`${account.accountName}: checking the session on the direct-API engine before opening the browser`);
      const ping = context.directYoutube(account, { action: "ping" });
      for (const line of await recordYoutubeSession(context.accounts, account, ping, context.now?.() ?? new Date())) context.err(line);
      if (!ping.answer.ok || ping.answer.loginState !== "loggedIn") return refuse("youtube post", isErrorCode(ping.answer.code) ? ping.answer.code : "sessionExpired", `YouTube didn't accept the session: ${ping.answer.code ?? ping.answer.loginState ?? "not loggedIn"}${ping.answer.detail ? `: ${ping.answer.detail}` : ""}. Sign in with log sessions signIn --platform youtube, then try again.`);
      const channelId = String(ping.answer["channelId"] ?? "");
      if (!/^UC[A-Za-z0-9_-]{22}$/.test(channelId)) return refuse("youtube post", "youtubeMetadataInvalid", `the session check returned no channel id for ${account.accountName} (got ${channelId || "nothing"})`);
      context.err(`${account.accountName}: publishing ${Math.round(size / 1024)} KB in the account's browser through the youtubePublish flow on channel ${channelId}, so Studio's page makes the BotGuard-signed calls (approved by ${approvedBy})`);
      return runFlow(context, flow, { channelId, video, title, description }, { account: account.accountName, live: true, ...(parsed.flags["now"] === true ? { now: true } : {}), ...(parsed.flags["json"] === true ? { json: true } : {}) });
    } catch (error) {
      return refuseError("youtube post", error);
    }
  },
};

export const YOUTUBE_DELETE_USAGE = [
  "Usage: log youtube delete --account <accountName> --id <videoId> [--approvedBy <who>] [--live] [--now] [--json]",
  "Deletes one of the account's own videos for good, through the account's own browser (the youtubeDelete flow), recorded from a real delete (inspect 20261203T205029): the video's Studio edit page, Options, Delete, then in \"Permanently delete this video?\" Tab to the \"I understand\" checkbox and Space to tick it, then Delete forever. There is no undo.",
  "On --live it first checks the session on the direct-API engine (loggedIn), then opens the account's browser for the flow. A dry run unless --live, which needs --approvedBy (rule 8). YouTube's answer decides: video/delete must answer success true, and anything else stops the run with nothing retried (rules 73, 94). --id is the 11-character video id (watch?v=<id>, or the id in its Studio link). --now skips the 10-minute launch gap (rule 35).",
].join("\n");

const YOUTUBE_DELETE_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Delete one of the account's own YouTube videos for good through the account's own browser; a dry run unless --live",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The YOUTUBE socialAccount's accountName" },
        { name: "id", kind: "string", required: true, description: "The video's id: the 11 characters after watch?v= or in its Studio link" },
        APPROVED_BY,
        { name: "live", kind: "boolean", live: true, description: "Delete it in the account's browser, only when the owner asked (rule 8); without it a dry run sends nothing" },
        { name: "now", kind: "boolean", description: "Skip the 10-minute launch gap only (rule 35)" },
        JSON_FLAG,
      ],
    },
  ],
};

export const youtubeDeleteCommand: Command = {
  usage: YOUTUBE_DELETE_USAGE,
  platform: "youtube",
  name: "delete",
  effect: "delete",
  input: YOUTUBE_DELETE_INPUT,
  summary: "Delete one of the account's own YouTube videos for good through the account's own browser, checked on YouTube's video/delete answer; a dry run unless --live",
  args: "--account <a> --id <videoId> [--approvedBy <who>] [--live] [--now] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(YOUTUBE_DELETE_INPUT));
    if (!parsed.ok) return refuseInput("youtube delete", parsed.error, YOUTUBE_DELETE_USAGE);
    if (parsed.positionals.length) return refuseInput("youtube delete", "takes no words, only flags", YOUTUBE_DELETE_USAGE);
    const ref = parsed.flags["account"];
    const idFlag = parsed.flags["id"];
    if (typeof ref !== "string" || typeof idFlag !== "string") return refuseInput("youtube delete", "--account and --id are needed", YOUTUBE_DELETE_USAGE);
    const videoId = idFlag.trim();
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return refuse("youtube delete", "itemIdInvalid", `--id ${videoId} isn't a YouTube video id (11 letters, digits, - or _)`);
    const live = parsed.flags["live"] === true;
    const approvedBy = typeof parsed.flags["approvedBy"] === "string" ? parsed.flags["approvedBy"] : "";
    if (live && !approvedBy) return refuse("youtube delete", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    try {
      const account = await findYoutubeAccount(context.accounts, ref);
      const gate = youtubeGate(account);
      if (!gate.ok) return refuse("youtube delete", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!live) return { code: 0, stdout: `log youtube delete: dry run: ${account.accountName} would delete video ${videoId} for good in its own browser through the youtubeDelete flow. Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
      const flow = loadFlow("youtubeDelete");
      if (!flow) return refuse("youtube delete", "engineNotBuilt", "the youtubeDelete flow is missing (src/browser/flow/definitions/youtubeDelete.json)");
      if (!context.directYoutube) return refuse("youtube delete", "engineNotBuilt", "the direct-API engine isn't wired in this context");
      context.err(`${account.accountName}: checking the session on the direct-API engine before opening the browser`);
      const ping = context.directYoutube(account, { action: "ping" });
      for (const line of await recordYoutubeSession(context.accounts, account, ping, context.now?.() ?? new Date())) context.err(line);
      if (!ping.answer.ok || ping.answer.loginState !== "loggedIn") return refuse("youtube delete", isErrorCode(ping.answer.code) ? ping.answer.code : "sessionExpired", `YouTube didn't accept the session: ${ping.answer.code ?? ping.answer.loginState ?? "not loggedIn"}${ping.answer.detail ? `: ${ping.answer.detail}` : ""}. Sign in with log sessions signIn --platform youtube, then try again.`);
      context.err(`${account.accountName}: deleting video ${videoId} in the account's browser through the youtubeDelete flow (approved by ${approvedBy})`);
      return runFlow(context, flow, { videoId }, { account: account.accountName, live: true, ...(parsed.flags["now"] === true ? { now: true } : {}), ...(parsed.flags["json"] === true ? { json: true } : {}) });
    } catch (error) {
      return refuseError("youtube delete", error);
    }
  },
};
