import { isErrorCode } from "../../../errors/catalog/index.ts";
import { findInstagramAccount, recordInstagramSession, instagramGate } from "../../../instagram/account/session/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";

export const COMMENT_MAX = 2200;
export const INSTAGRAM_POST_REF = /^(https:\/\/(www\.)?instagram\.com\/(p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?(\?\S*)?|[A-Za-z0-9_-]{5,40})$/;

export const INSTAGRAM_COMMENT_USAGE = [
  'Usage: log instagram comment --account <accountName> --post <link|code> --text "<comment>" [--approvedBy <who>] [--live] [--json]',
  "       log instagram comment delete --account <accountName> --post <link|code> --id <commentId> [--approvedBy <who>] [--live] [--json]",
  "Comments on one post or Reel, or deletes one comment, on the direct-API engine (instagrapi media_comment and comment_bulk_delete; no browser). The post is its link (instagram.com/p/<code>/ or /reel/<code>/) or its code. A comment's id is printed when it is made.",
  "A dry run unless --live, which needs --approvedBy (rule 8). Instagram's answer decides: a comment counts only when the answer names it, a delete only when it answers ok, and a refusal stops the run with nothing retried (rule 94). Comments to accounts that don't know this one go out a few a day, minutes apart.",
].join("\n");

export const INSTAGRAM_COMMENT_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Comment on one Instagram post or Reel with no browser; a dry run unless --live",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The INSTAGRAM account's accountName" },
        { name: "post", kind: "string", required: true, description: "The post's or Reel's link, or its code" },
        { name: "text", kind: "string", required: true, description: "The comment, at most 2200 characters" },
        { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" },
        { name: "live", kind: "boolean", live: true, description: "Comment on Instagram, only when the owner asked (rule 8)" },
        JSON_FLAG,
      ],
    },
    {
      words: ["delete"],
      summary: "Delete one comment from an Instagram post or Reel with no browser; a dry run unless --live",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The INSTAGRAM account's accountName" },
        { name: "post", kind: "string", required: true, description: "The post's or Reel's link, or its code" },
        { name: "id", kind: "string", required: true, description: "The comment's id (a number)" },
        { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" },
        { name: "live", kind: "boolean", live: true, description: "Delete it on Instagram, only when the owner asked (rule 8)" },
        JSON_FLAG,
      ],
    },
  ],
};

export const instagramCommentCommand: Command = {
  usage: INSTAGRAM_COMMENT_USAGE,
  platform: "instagram",
  name: "comment",
  effect: "write",
  input: INSTAGRAM_COMMENT_INPUT,
  summary: "Comment on an Instagram post or Reel, or delete one comment, with no browser; a dry run unless --live",
  args: '[delete] --account <a> --post <link|code> (--text "<comment>" | --id <commentId>) [--approvedBy <who>] [--live] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(INSTAGRAM_COMMENT_INPUT));
    if (!parsed.ok) return refuseInput("instagram comment", parsed.error, INSTAGRAM_COMMENT_USAGE);
    const [word, ...rest] = parsed.positionals;
    const deleting = word === "delete";
    if (rest.length || (word !== undefined && !deleting)) return { code: 1, error: "inputInvalid", stderr: `log instagram comment: takes only delete as a word\n${INSTAGRAM_COMMENT_USAGE}` };
    const ref = parsed.flags["account"];
    const post = parsed.flags["post"];
    if (typeof ref !== "string" || typeof post !== "string") return { code: 1, error: "inputInvalid", stderr: `log instagram comment: --account and --post are needed\n${INSTAGRAM_COMMENT_USAGE}` };
    if (!INSTAGRAM_POST_REF.test(post.trim())) return refuse("instagram comment", "commentInvalid", `${post} isn't an Instagram post or Reel link or code`);
    const text = typeof parsed.flags["text"] === "string" ? parsed.flags["text"].trim() : "";
    const id = typeof parsed.flags["id"] === "string" ? parsed.flags["id"].trim() : "";
    if (deleting && !/^\d+$/.test(id)) return refuse("instagram comment", "commentInvalid", "delete needs --id, the comment's id (a number)");
    if (!deleting && (!text || [...text].length > COMMENT_MAX)) return refuse("instagram comment", "commentInvalid", `--text is needed, at most ${COMMENT_MAX} characters`);
    const live = parsed.flags["live"] === true;
    const approvedBy = typeof parsed.flags["approvedBy"] === "string" ? parsed.flags["approvedBy"].trim() : "";
    if (live && !approvedBy) return refuse("instagram comment", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    try {
      const account = await findInstagramAccount(context.accounts, ref);
      const gate = instagramGate(account);
      if (!gate.ok) return refuse("instagram comment", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      const what = deleting ? `delete comment ${id} on ${post}` : `comment ${JSON.stringify(text)} on ${post}`;
      if (!live) return { code: 0, stdout: parsed.flags["json"] ? JSON.stringify({ engine: "directApi", platform: "instagram", account: account.accountName, dryRun: true, post, ...(deleting ? { commentId: id } : { text }) }, null, 2) : `log instagram comment: dry run: ${account.accountName} would ${what}. Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
      if (!context.directInstagram) return { code: 1, error: "commandFailed", stderr: "log instagram comment: the direct-API engine isn't wired in this context" };
      context.err(`${account.accountName}: ${what} on the direct-API engine (instagrapi), no browser (approved by ${approvedBy})`);
      const run = context.directInstagram(account, deleting ? { action: "uncomment", live: true, approvedBy, post: post.trim(), commentId: id } : { action: "comment", live: true, approvedBy, post: post.trim(), text });
      for (const line of await recordInstagramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const answer = run.answer;
      if (!answer.ok) return { code: 1, error: isErrorCode(answer.code) ? answer.code : "commentRefused", stderr: `log instagram comment: ${account.accountName}: ${answer.code}: ${answer.detail ?? ""}. Nothing is retried (rule 94).` };
      if (parsed.flags["json"]) return { code: 0, stdout: JSON.stringify({ engine: "directApi", platform: "instagram", account: account.accountName, event: answer["event"], post, mediaPk: answer["mediaPk"], commentId: answer["commentPk"], text: answer["text"] }, null, 2) };
      return { code: 0, stdout: deleting ? `log instagram comment: ${account.accountName} deleted comment ${answer["commentPk"]} on ${post} (Instagram answered ok)` : `log instagram comment: ${account.accountName} commented on ${post}: comment ${answer["commentPk"]} (media ${answer["mediaPk"]}). Delete it with: log instagram comment delete --account ${account.accountName} --post ${post} --id ${answer["commentPk"]}` };
    } catch (error) {
      return refuseError("instagram comment", error);
    }
  },
};
