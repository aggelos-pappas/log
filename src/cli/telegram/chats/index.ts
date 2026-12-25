import { storeRead } from "../../../inbox/catchUp/index.ts";
import { keepPictureBytes, pictureHolders } from "../../../inbox/store/index.ts";
import { chatMessageCount, chatMessages, markBackfilled, readSourceFor, savedChatNames, sourceLine } from "../../../inbox/dbRead/index.ts";
import { numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";
import { ACCOUNT_FLAG, CHAT_FLAG, JSON_FLAG, engineJson, failedLine, openTelegram } from "../helpers.ts";

interface ChatRow { id: string; kind: string; title: string; username?: string | null; unread?: number; members?: number | null; lastAt?: string | null; last?: string | null; left?: boolean }
interface MessageRow { id: string; at: string | null; from: string; fromId: string; fromMe: boolean; text: string; replyTo?: number | null; content?: unknown }

const PEER_KEY = /^(user|chat|channel):\d+$/;

function localChat(account: string, said: string): { id: string; title: string } | null {
  if (PEER_KEY.test(said)) return { id: said, title: savedChatNames("telegram", account).find((c) => c.id === said)?.name ?? said };
  const wanted = said.replace(/\s+/g, " ").trim().toLowerCase();
  const found = savedChatNames("telegram", account).filter((c) => (c.name ?? "").replace(/\s+/g, " ").trim().toLowerCase() === wanted);
  return found.length === 1 ? { id: found[0].id, title: found[0].name ?? said } : null;
}

export const TELEGRAM_CHATS_USAGE = [
  "Usage: log telegram chats --account <accountName> [--limit <n>] [--archived] [--json]",
  "Lists the account's chats newest first, on the direct-API engine (telegramClient speaking Telegram Web A's schema, messages.getDialogs, no browser): each chat's id, kind (user, bot, group, supergroup, channel), title, unread count and newest message. --archived lists the Archive folder. Sends nothing.",
].join("\n");

export const TELEGRAM_CHATS_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "A Telegram account's chats newest first, with their ids, sending nothing",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        { name: "limit", kind: "number", description: "How many chats, newest first (default 100, at most 500)" },
        { name: "archived", kind: "boolean", description: "The Archive folder instead of the main list" },
        JSON_FLAG,
      ],
    },
  ],
};

export const telegramChatsCommand: Command = {
  usage: TELEGRAM_CHATS_USAGE,
  platform: "telegram",
  name: "chats",
  effect: "read",
  input: TELEGRAM_CHATS_INPUT,
  summary: "List a Telegram account's chats newest first with their ids, on the direct-API engine, sending nothing",
  args: "--account <a> [--limit <n>] [--archived] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_CHATS_INPUT));
    if (!parsed.ok) return refuseInput("telegram chats", parsed.error, TELEGRAM_CHATS_USAGE);
    if (parsed.positionals.length) return refuseInput("telegram chats", "takes no words, only flags", TELEGRAM_CHATS_USAGE);
    try {
      const opened = await openTelegram(context, "telegram chats", String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      context.err(`${opened.account.accountName}: chats on the direct-API engine (messages.getDialogs)`);
      const run = opened.direct({ action: "chats", limit: numberOf(parsed, "limit") ?? 100, archived: parsed.flags["archived"] === true, photos: true, skipPhotos: pictureHolders("telegram") });
      let photos = 0;
      for (const person of (run.answer.people as { userId?: string; pictureData?: string }[] | undefined) ?? []) if (person.userId && person.pictureData && (await keepPictureBytes("telegram", opened.account.accountName, person.userId, new Uint8Array(Buffer.from(person.pictureData, "base64"))))) photos++;
      if (photos) context.err(`${opened.account.accountName}: saved ${photos} profile photo(s)`);
      if (parsed.flags["json"]) return { code: run.answer.ok ? 0 : 1, stdout: engineJson(opened.account, run.answer) };
      if (!run.answer.ok) return failedLine("telegram chats", opened.account, run.answer);
      const chats = (run.answer.chats as ChatRow[] | undefined) ?? [];
      return {
        code: 0,
        stdout: [
          `log telegram chats: ${opened.account.accountName} has ${chats.length} chat(s), newest first`,
          ...chats.map((c) => `  ${c.id.padEnd(22)} ${c.kind.padEnd(10)} ${c.title}${c.username ? ` @${c.username}` : ""}${c.members ? ` · ${c.members} members` : ""}${c.unread ? ` · ${c.unread} unread` : ""}${c.left ? " · left" : ""}`),
        ].join("\n"),
      };
    } catch (error) {
      return refuseError("telegram chats", error);
    }
  },
};

export const TELEGRAM_READ_USAGE = [
  "Usage: log telegram read --account <accountName> --chat <id|@username|title> [--limit <n>] [--offsetId <messageId>] [--json]",
  "Reads a chat's latest messages, oldest first: who sent each, when and its text. When the account's watcher is live and caught up and this chat was read once before, it answers from log.db (rule 160); otherwise it reads Telegram on the direct-API engine (messages.getHistory, no browser) and stores what it read. --offsetId pages back from that message, always from Telegram. A title is matched against the account's chats, and more than one match refuses with the candidates (rule 79). Sends nothing and marks nothing read.",
].join("\n");

export const TELEGRAM_READ_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "A Telegram chat's latest messages, oldest first, sending nothing",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        CHAT_FLAG,
        { name: "limit", kind: "number", description: "How many messages (default 30, at most 100)" },
        { name: "offsetId", kind: "number", description: "Page back: messages older than this message id" },
        JSON_FLAG,
      ],
    },
  ],
};

export const telegramReadCommand: Command = {
  usage: TELEGRAM_READ_USAGE,
  platform: "telegram",
  name: "read",
  effect: "read",
  input: TELEGRAM_READ_INPUT,
  summary: "Read a Telegram chat's latest messages, on the direct-API engine, sending nothing",
  args: "--account <a> --chat <id|@username|title> [--limit <n>] [--offsetId <id>] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_READ_INPUT));
    if (!parsed.ok) return refuseInput("telegram read", parsed.error, TELEGRAM_READ_USAGE);
    if (parsed.positionals.length) return refuseInput("telegram read", "takes no words, only flags", TELEGRAM_READ_USAGE);
    try {
      const opened = await openTelegram(context, "telegram read", String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      const said = String(parsed.flags["chat"]).trim();
      const limit = numberOf(parsed, "limit") ?? 30;
      const offsetId = numberOf(parsed, "offsetId") ?? 0;
      const account = opened.account.accountName;
      const started = performance.now();
      const known = localChat(account, said);
      if (known && !offsetId) {
        const source = await readSourceFor("telegram", account, known.id, chatMessageCount("telegram", account, known.id), limit);
        if (source.from === "refused") return refuse("telegram read", "accountBehind", source.refused);
        if (source.from === "db") {
          const stored = chatMessages("telegram", account, known.id, limit);
          context.err(sourceLine(source, "Telegram", account, performance.now() - started));
          if (parsed.flags["json"]) return { code: 0, stdout: JSON.stringify({ engine: "db", platform: "telegram", account, ok: true, source, chat: known, messages: stored }, null, 2) };
          return { code: 0, stdout: [`log telegram read: ${stored.length} message(s) in ${known.title} (${known.id}), from the .db`, ...stored.map((m) => [`  ${m.at} ${m.from} · ${m.id}`, ...(m.text ? m.text.split("\n").map((l) => `    ${l}`) : [])].join("\n"))].join("\n") };
        }
        context.err(sourceLine(source, "Telegram", account, 0));
      }
      context.err(`${account}: reading "${said}" on the direct-API engine (messages.getHistory)`);
      const run = opened.direct({ action: "read", chat: said, limit, offsetId });
      if (parsed.flags["json"] && !run.answer.ok) return { code: 1, stdout: engineJson(opened.account, run.answer) };
      if (!run.answer.ok) return failedLine("telegram read", opened.account, run.answer);
      const chat = run.answer.chat as ChatRow;
      const messages = (run.answer.messages as MessageRow[] | undefined) ?? [];
      const now = context.now?.() ?? new Date();
      const box = chat.kind === "user" || chat.kind === "bot" ? "dm" : chat.kind === "channel" ? "channel" : "group";
      for (const m of messages) if (m.at) storeRead("telegram", account, chat.id, box, { id: m.id, at: m.at, from: m.from, fromId: m.fromId, fromMe: m.fromMe, text: m.text, chatName: chat.title, content: m.content }, now, "backfill");
      if (!offsetId) markBackfilled("telegram", account, chat.id, now);
      if (parsed.flags["json"]) return { code: 0, stdout: engineJson(opened.account, run.answer) };
      return {
        code: 0,
        stdout: [
          `log telegram read: ${messages.length} message(s) in ${chat.title} (${chat.id}, ${chat.kind})`,
          ...messages.map((m) => [`  ${m.at} ${m.from} · ${m.id}${m.replyTo ? ` ↩${m.replyTo}` : ""}`, ...(m.text ? m.text.split("\n").map((l) => `    ${l}`) : [])].join("\n")),
        ].join("\n"),
      };
    } catch (error) {
      return refuseError("telegram read", error);
    }
  },
};
