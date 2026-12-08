import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assign, createActor, fromPromise, setup, toPromise } from "xstate";
import { readCurrentInspect } from "../../browser/inspect/index.ts";
import { findRedditAccount, redditGate } from "../../reddit/account/session/index.ts";
import { inspectCommand } from "../inspect/index.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuseError, refuseGated, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult } from "../runner/types.ts";

const usage = "log reddit search --account <name> --query <text> [--limit <1-100>] --live [--json]";
const input: CommandInput = { forms: [{ words: [], positionals: [], summary: "Search Reddit globally for posts in display order", flags: [
  { name: "account", kind: "string", required: true, description: "Saved Reddit account" },
  { name: "query", kind: "string", required: true, description: "One global post search query" },
  { name: "limit", kind: "integer", description: "Maximum visible posts, default 10" },
  { name: "live", kind: "boolean", live: true, description: "Authorize browser search input" }, JSON_FLAG,
] }] };

export const redditSearchCommand: Command = {
  platform: "reddit", name: "search", effect: "read", input, usage,
  longRunning: true,
  args: "--account <name> --query <text> [--limit <n>] --live [--json]",
  summary: "Search Reddit globally in the signed-in browser and read the first Posts results",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(input));
    if (!parsed.ok) return refuseInput("reddit search", parsed.error, usage);
    const query = String(parsed.flags.query ?? "").trim();
    const limit = numberOf(parsed, "limit") ?? 10;
    if (!query || !parsed.flags.live || parsed.positionals.length || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) return refuseInput("reddit search", usage);
    const search = async (): Promise<CommandResult> => {
    try {
      const account = await findRedditAccount(context.accounts, String(parsed.flags.account));
      const gate = redditGate(account);
      if (!gate.ok) return refuseGated("reddit search", gate, "accountNotUsable");
      const home = "https://www.reddit.com/";
      const owner = ["--account", account.accountName];
      if (!readCurrentInspect(undefined, account.accountName)) {
        const opened = await inspectCommand.run(context, ["start", ...owner, "--url", home, "--detach"]);
        if (opened.code !== 0) return opened;
      }
      const step = async (action: string[]) => {
        context.err("Reddit global search: " + action[0]);
        const result = await inspectCommand.run(context, ["do", ...action, ...owner, "--live", "--json", "--timeout", "180"]);
        const record = JSON.parse(result.stdout ?? "{}");
        if (result.code !== 0) throw new Error(result.stderr || record.error || "Reddit browser step failed");
        const browserUrl = new URL(record.url);
        let url = browserUrl;
        if (browserUrl.pathname === "/search/") {
          const { log } = JSON.parse(readFileSync(join(record.folder, "network.har"), "utf8"));
          const document = log.entries.findLast((entry: { request: { url: string }; response: { status: number; content: { mimeType?: string } } }) => {
            const target = new URL(entry.request.url);
            return target.origin === browserUrl.origin && target.pathname === browserUrl.pathname
              && entry.response.status === 200 && entry.response.content.mimeType?.startsWith("text/html");
          });
          if (document) url = new URL(document.request.url);
        }
        if (url.origin !== home.slice(0, -1)) throw new Error("Reddit redirected away from its site");
        const snapshot = readFileSync(join(record.folder, "snapshot.yml"), "utf8");
        const exchanges = JSON.parse(readFileSync(join(record.folder, "exchanges.json"), "utf8")) as {status?: number; path: string}[];
        if (exchanges.some(row => row.status === 429 || (row.status === 403 && row.path.startsWith("/search"))) || /verify you are human|blocked by network security/i.test(snapshot)) throw new Error("Reddit refused the search");
        return { url, snapshot, exchanges };
      };
      const landing = await step(["goto", home]);
      if (landing.url.pathname !== "/" || !/button "User Avatar Expand user menu"/.test(landing.snapshot)) throw new Error("Signed-in Reddit home unavailable");
      const fields = [...landing.snapshot.matchAll(/- search \[ref=[^\n]+\n\s+- generic[^\n]*\n\s+- textbox \[ref=([^\]]+)\]/g)];
      if (fields.length !== 1) throw new Error("Reddit global search field unavailable or ambiguous");
      let result = await step(["submitSearch", fields[0][1], query]);
      const searchPage = (url: URL) => /^\/search\/?$/.test(url.pathname);
      if (!searchPage(result.url)) throw new Error("Reddit did not open search results");
      const exactLinks = [...result.snapshot.matchAll(/- text: Search for\s*\n\s*- link [^\n]*\[ref=([^\]]+)\][^\n]*\n\s*- \/url: (\/search\/\?[^\s]+)/g)]
        .filter(([, , href]) => {
          const target = new URL(href, home);
          return target.searchParams.get("q") === query && target.searchParams.get("disableSpellCorrection") === "true";
        });
      if (/- text: Showing results for\b/.test(result.snapshot) || exactLinks.length) {
        if (exactLinks.length !== 1) throw new Error("Reddit exact-query link unavailable or ambiguous");
        result = await step(["click", exactLinks[0][1]]);
      }
      if (!searchPage(result.url) || result.url.searchParams.get("q") !== query || /- text: Showing results for\b/.test(result.snapshot)) throw new Error("Reddit did not confirm the submitted query");
      const selected = /- tab \[selected\][^\n]*\n\s+- link "Posts"/;
      if (!selected.test(result.snapshot)) {
        const tabs = [...result.snapshot.matchAll(/- link "Posts" \[ref=([^\]]+)\]/g)];
        if (tabs.length !== 1) throw new Error("Reddit Posts tab unavailable or ambiguous");
        result = await step(["click", tabs[0][1]]);
      }
      if (!searchPage(result.url) || result.url.searchParams.get("q") !== query || /- text: Showing results for\b/.test(result.snapshot) || !selected.test(result.snapshot) || !result.exchanges.some(row => row.status === 200 && /search/i.test(row.path))) throw new Error("Reddit Posts response unconfirmed");
      const posts = [];
      const seen = new Set<string>();
      for (const match of result.snapshot.matchAll(/- heading "(.+)" \[level=2\][^\n]*\n\s+- link [^\n]+\n\s+- \/url: (\/r\/([^/]+)\/comments\/([a-z0-9]+)\/[^\s]*)/g)) {
        const [, title, path, subreddit, id] = match;
        if (seen.has(id)) continue;
        seen.add(id);
        posts.push({ id, title, subreddit, permalink: new URL(path, home).href });
        if (posts.length === limit) break;
      }
      if (!posts.length && !/couldn.t find any results|no results found/i.test(result.snapshot)) throw new Error("Unrecognized Reddit result layout");
      return { code: 0, stdout: parsed.flags.json ? JSON.stringify({ query, searchUrl: result.url.href, count: posts.length, posts }) : posts.map(post => post.title + " " + post.permalink).join("\n") };
    } catch (error) { return refuseError("reddit search", error); }
    };
    const machine = setup({
      actors: { search: fromPromise(search) },
      types: {} as { context: { result: CommandResult }; output: CommandResult },
    }).createMachine({
      initial: "searching",
      context: { result: { code: 1, error: "commandFailed", stderr: "Reddit search did not complete" } },
      states: {
        searching: { invoke: { src: "search", onDone: { target: "done", actions: assign({ result: ({ event }) => event.output }) } } },
        done: { type: "final" },
      },
      output: ({ context }) => context.result,
    });
    return toPromise(createActor(machine).start());
  },
};
