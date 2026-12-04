import { AWAY_LOOK_READ, AWAY_SERVER_CHANNELS, addAwayRoom, awayLines, awayLookOf, awayOf, awayRoomName, removeAwayRoom, setAway } from "../../../discord/chat/away/index.ts";
import type { AwayLook, AwayRoomTarget } from "../../../discord/chat/away/index.ts";
import { findDiscordAccount } from "../../../discord/account/session/index.ts";
import type { ChannelMessage } from "../../../discord/chat/channelGate/index.ts";
import { normalizedName } from "../../../discord/chat/match/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult, FlagSpec } from "../../runner/types.ts";
import { serverByName, serverCommandStart } from "../index.ts";

export const DISCORD_AWAY_USAGE = [
  "Usage: log discord away on --account <accountName> --by <who> [--json]",
  "       log discord away off --account <accountName> --by <who> [--json]",
  "       log discord away status --account <accountName> [--json]",
  "       log discord away add --account <accountName> --server <name> [--channel <name>] --by <who> [--json]",
  "       log discord away look --account <accountName> [--json]",
  "       log discord away remove --account <accountName> --server <name> [--channel <name>] --by <who> [--json]",
  "away is the owner's switch for answering in server channels while he is not there, and the list of rooms it may answer in. on and off set the switch. add lists one channel of a server, or the whole server when no channel is named; remove takes it off the list. status shows the switch and the rooms by name. look reads each listed room once and shows who answered the owner there and which questions are still open, with how old each is and what others already said to them; a whole server is read as its most recently active text channels. Nothing is sent by any of these. add and look read from Discord on the direct-API engine (no browser): add reads the account's servers and that server's channels once to find the room, look reads each listed room's latest messages. on, off, status and remove read and write only log's own record.",
].join("\n");

const ACCOUNT: FlagSpec = { name: "account", kind: "string", required: true, description: "The DISCORD socialAccount's accountName (its handle)" };
const BY: FlagSpec = { name: "by", kind: "string", required: true, description: "Who asked for this change" };
const SERVER: FlagSpec = { name: "server", kind: "string", required: true, description: "The server by its name, as the owner says it" };
const CHANNEL: FlagSpec = { name: "channel", kind: "string", description: "One channel of that server by its name; without it the whole server is meant" };

export const DISCORD_AWAY_INPUT: CommandInput = {
  forms: [
    { words: ["on"], effect: "write", summary: "Turn away on, so the listed rooms may be answered", positionals: [], flags: [ACCOUNT, BY, JSON_FLAG] },
    { words: ["off"], effect: "write", summary: "Turn away off", positionals: [], flags: [ACCOUNT, BY, JSON_FLAG] },
    { words: ["status"], effect: "read", summary: "Show whether away is on and the rooms listed", positionals: [], flags: [ACCOUNT, JSON_FLAG] },
    { words: ["look"], effect: "read", summary: "Read the listed rooms once: who answered the owner, and which questions are still open", positionals: [], flags: [ACCOUNT, JSON_FLAG] },
    { words: ["add"], effect: "write", summary: "List a server channel, or a whole server, as a room away may answer in", positionals: [], flags: [ACCOUNT, SERVER, CHANNEL, BY, JSON_FLAG] },
    { words: ["remove"], effect: "write", summary: "Take a room off the away list", positionals: [], flags: [ACCOUNT, SERVER, CHANNEL, BY, JSON_FLAG] },
  ],
};

const SUBS = ["on", "off", "status", "look", "add", "remove"] as const;
type Sub = (typeof SUBS)[number];
const ANSWERABLE = new Set(["text", "announcement"]);

interface ChannelRow { id: string; name: string; kind: string; lastMessageAt?: string | null }
interface RoomLook extends AwayLook { room: string; channelId: string }

function shown(account: string, json: boolean): CommandResult {
  const state = awayOf(account);
  if (json) return { code: 0, stdout: JSON.stringify({ platform: "discord", account, away: state.on !== null, on: state.on, rooms: state.rooms.map((r) => ({ room: awayRoomName(r), by: r.by, at: r.at })) }, null, 2) };
  return { code: 0, stdout: awayLines(account, state).join("\n") };
}

function channelNamed(channels: readonly ChannelRow[], said: string): { ok: true; channel: ChannelRow } | { ok: false; code: "chatNotFound" | "chatAmbiguous"; detail: string } {
  const wanted = normalizedName(said.replace(/^#/, ""));
  const pool = channels.filter((c) => ANSWERABLE.has(c.kind));
  const exact = pool.filter((c) => normalizedName(c.name) === wanted);
  const found = exact.length ? exact : pool.filter((c) => wanted.split(" ").every((w) => normalizedName(c.name).split(" ").includes(w)));
  if (found.length === 1) return { ok: true, channel: found[0] };
  if (!found.length) return { ok: false, code: "chatNotFound", detail: `no text channel of that server matches "${said}"` };
  return { ok: false, code: "chatAmbiguous", detail: `${found.length} channels match "${said}": ${found.slice(0, 8).map((c) => `#${c.name}`).join(", ")}` };
}

export const discordAwayCommand: Command = {
  usage: DISCORD_AWAY_USAGE,
  platform: "discord",
  name: "away",
  effect: "write",
  input: DISCORD_AWAY_INPUT,
  summary: "Set the away switch and the server rooms it may answer in, sending nothing",
  args: "on|off|status|look|add|remove --account <a> [--server <name>] [--channel <name>] [--by <who>] [--json]",
  async run(context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(DISCORD_AWAY_INPUT));
    if (!parsed.ok) return refuseInput("discord away", parsed.error, DISCORD_AWAY_USAGE);
    const sub = parsed.positionals[0] as Sub | undefined;
    if (!sub || !SUBS.includes(sub)) return refuseInput("discord away", `expected on, off, status, look, add or remove, got ${sub ?? "nothing"}`, DISCORD_AWAY_USAGE);
    const json = parsed.flags["json"] === true;
    try {
      if (sub === "status") return shown((await findDiscordAccount(context.accounts, String(parsed.flags["account"]))).accountName, json);
      if (sub === "look") {
        const start = await serverCommandStart(context, String(parsed.flags["account"]), "discord away");
        if ("refused" in start) return start.refused;
        const name = start.account.accountName;
        const state = awayOf(name);
        if (!state.rooms.length) return shown(name, json);
        const looks: RoomLook[] = [];
        const read = new Set<string>();
        for (const room of state.rooms) {
          const channels: { id: string; name: string }[] = [];
          if (room.channelId) channels.push({ id: room.channelId, name: room.channel ?? room.channelId });
          else {
            const listed = start.direct(start.account, { action: "channels", server: room.serverId });
            if (!listed.answer.ok) return { code: 1, stdout: `log discord away: ${name}: reading ${room.server}'s channels: ${listed.answer.code}: ${listed.answer.detail ?? ""}. Stopped here; nothing is retried, and no further look runs on this account until the owner says to go on.` };
            const active = ((listed.answer.channels as ChannelRow[] | undefined) ?? []).filter((c) => ANSWERABLE.has(c.kind) && c.lastMessageAt).sort((a, b) => String(b.lastMessageAt).localeCompare(String(a.lastMessageAt)));
            channels.push(...active.slice(0, AWAY_SERVER_CHANNELS));
          }
          for (const channel of channels) {
            if (read.has(channel.id)) continue;
            read.add(channel.id);
            const heard = start.direct(start.account, { action: "read", channel: channel.id, limit: AWAY_LOOK_READ, saveAudio: false, saveImages: false } as never).answer as { ok: boolean; code?: string; detail?: string; messages?: ChannelMessage[] };
            if (!heard.ok) return { code: 1, stdout: `log discord away: ${name}: reading ${room.server} #${channel.name}: ${heard.code}: ${heard.detail ?? ""}. Stopped here; nothing is retried, and no further look runs on this account until the owner says to go on.` };
            looks.push({ room: `${room.server} #${channel.name}`, channelId: channel.id, ...awayLookOf(heard.messages ?? []) });
          }
        }
        if (json) return { code: 0, stdout: JSON.stringify({ platform: "discord", account: name, away: state.on !== null, rooms: looks }, null, 2) };
        const lines = [`log discord away: ${name} is ${state.on ? "away" : "not away"}; looked in ${looks.length} room(s)`];
        for (const one of looks) {
          lines.push(`  "${one.room}": ${one.toYou.length} answered the owner, ${one.openings.length} open question(s)`);
          for (const m of one.toYou) lines.push(`    to the owner, ${m.ageMinutes} min ago, ${m.from} · ${m.id}: ${m.text.replace(/\s+/g, " ").slice(0, 200)}`);
          for (const m of one.openings) {
            lines.push(`    open, ${m.ageMinutes} min ago, ${m.from}${m.talkedBefore ? " (talked before)" : ""} · ${m.id}: ${m.text.replace(/\s+/g, " ").slice(0, 200)}${m.answers.length ? ` · ${m.answers.length} answer(s) from ${[...new Set(m.answers.map((a) => a.from))].join(", ")}` : " · nobody answered"}`);
            for (const a of m.answers) lines.push(`      ${a.from}: ${a.text.replace(/\s+/g, " ").slice(0, 200)}`);
          }
        }
        return { code: 0, stdout: lines.join("\n") };
      }
      const by = parsed.flags["by"];
      if (typeof by !== "string" || !by.trim()) return refuseInput("discord away", `--by <who> is needed for ${sub}`, DISCORD_AWAY_USAGE);
      if (sub === "on" || sub === "off") {
        const account = (await findDiscordAccount(context.accounts, String(parsed.flags["account"]))).accountName;
        setAway(account, sub === "on", by.trim());
        return shown(account, json);
      }
      const said = parsed.flags["server"];
      if (typeof said !== "string" || !said.trim()) return refuseInput("discord away", `--server <name> is needed for ${sub}`, DISCORD_AWAY_USAGE);
      const saidChannel = typeof parsed.flags["channel"] === "string" ? String(parsed.flags["channel"]).trim() : "";
      if (sub === "remove") {
        const account = (await findDiscordAccount(context.accounts, String(parsed.flags["account"]))).accountName;
        const wanted = normalizedName(said);
        const wantedChannel = normalizedName(saidChannel.replace(/^#/, ""));
        const listed = awayOf(account).rooms.filter((r) => normalizedName(r.server) === wanted && (!wantedChannel || normalizedName(r.channel ?? "") === wantedChannel));
        if (!listed.length) return refuse("discord away", "chatNotFound", `no listed room matches "${said}${saidChannel ? ` #${saidChannel}` : ""}"`);
        for (const room of listed) removeAwayRoom(account, saidChannel ? room : { serverId: room.serverId, server: room.server });
        context.err(`took off the away list: ${listed.map(awayRoomName).join(", ")}`);
        return shown(account, json);
      }
      const start = await serverCommandStart(context, String(parsed.flags["account"]), "discord away");
      if ("refused" in start) return start.refused;
      const looked = serverByName(start.direct, start.account, said);
      if ("failed" in looked) return { code: 1, stdout: `log discord away: ${start.account.accountName}: reading its servers: ${looked.failed}` };
      if (!looked.found.ok) return refuse("discord away", looked.found.code, looked.found.detail);
      const server = looked.found.server;
      const target: AwayRoomTarget = { serverId: server.id, server: server.name ?? said };
      if (saidChannel) {
        const run = start.direct(start.account, { action: "channels", server: server.id });
        if (!run.answer.ok) return { code: 1, stdout: `log discord away: ${start.account.accountName}: reading ${server.name}'s channels: ${run.answer.code}: ${run.answer.detail ?? ""}` };
        const found = channelNamed((run.answer.channels as ChannelRow[] | undefined) ?? [], saidChannel);
        if (!found.ok) return refuse("discord away", found.code, found.detail);
        target.channelId = found.channel.id;
        target.channel = found.channel.name;
      }
      addAwayRoom(start.account.accountName, target, by.trim());
      context.err(`listed for away: ${awayRoomName(target)}`);
      return shown(start.account.accountName, json);
    } catch (error) {
      return refuseError("discord away", error);
    }
  },
};
