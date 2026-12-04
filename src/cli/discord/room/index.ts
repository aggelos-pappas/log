import { labelOf, matchChat, normalizedName } from "../../../discord/chat/match/index.ts";
import type { DiscordChat } from "../../../discord/chat/match/index.ts";
import { savedChatNames } from "../../../inbox/dbRead/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult, FlagSpec } from "../../runner/types.ts";
import { serverByName, serverCommandStart } from "../index.ts";
import { saidIn } from "./helpers.ts";

export const DISCORD_ROOM_USAGE = [
  "Usage: log discord room join --account <accountName> --server <name> --room <name> [--approvedBy <who>] [--live] [--json]",
  "       log discord room join --account <accountName> --chat <name> [--approvedBy <who>] [--live] [--json]",
  "       log discord room leave --account <accountName> [--approvedBy <who>] [--live] [--json]",
  "       log discord room status --account <accountName> [--json]",
  "room is a server's voice channel or stage (--server and --room), or a call running in a DM or group chat (--chat). A call is joined only when someone else started it and this watch saw it start: log never starts or rings a call, and it leaves when the call ends. join sits in it with the microphone off and saves each stretch of speech as its own audio file, named by who spoke; nothing is said or played. Each stretch is turned into text by AssemblyAI as it lands, by the watch that holds the room, and kept with the file. leave walks out. status shows the room, who is in it and what each person said. join and leave are a dry run unless --live, which needs --approvedBy (rule 8). The room is joined on the account's one live Discord connection, the one log discord watch holds, so the watch has to be running; join finds the server and its voice channel by name on the direct-API engine (no browser). Any refusal stops it and nothing is retried (rule 94).",
].join("\n");

const ACCOUNT: FlagSpec = { name: "account", kind: "string", required: true, description: "The DISCORD socialAccount's accountName (its handle)" };
const SERVER: FlagSpec = { name: "server", kind: "string", description: "The server by its name, as the owner says it; with --room" };
const ROOM: FlagSpec = { name: "room", kind: "string", description: "The voice channel or stage of that server by its name; with --server" };
const CHAT: FlagSpec = { name: "chat", kind: "string", description: "A DM or group chat by its name, to join the call running in it; in place of --server and --room" };
const APPROVED: FlagSpec = { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" };
const LIVE: FlagSpec = { name: "live", kind: "boolean", live: true, description: "Do it on Discord, only when the owner asked (rule 8); without it a dry run contacts nothing" };

export const DISCORD_ROOM_INPUT: CommandInput = {
  forms: [
    { words: ["join"], effect: "write", summary: "Sit in a server's voice channel, or in a call running in a DM or group chat, with the microphone off and save what each person says; a dry run unless --live", positionals: [], flags: [ACCOUNT, SERVER, ROOM, CHAT, APPROVED, LIVE, JSON_FLAG] },
    { words: ["leave"], effect: "write", summary: "Leave the voice channel the account is in; a dry run unless --live", positionals: [], flags: [ACCOUNT, APPROVED, LIVE, JSON_FLAG] },
    { words: ["status"], effect: "read", summary: "Show the voice channel the account is in, who is there and what was heard", positionals: [], flags: [ACCOUNT, JSON_FLAG] },
  ],
};

const SUBS = ["join", "leave", "status"] as const;
type Sub = (typeof SUBS)[number];
const VOICE_KINDS = new Set(["voice", "stage"]);

interface ChannelRow { id: string; name: string; kind: string }
interface Heard { at: string; from: string; seconds: number; file: string; said?: string | null }
interface Wire { encryption?: string | null; daveVersion?: number; daveGroupReady?: boolean; packets?: number; lastPacketAt?: string | null; speakersMapped?: number; speakersWithKey?: number; speakersDecoded?: number; framesDecoded?: number; warnings?: string[] }
interface Call { chatId: string; ringing?: boolean; people?: string[]; since?: string }
interface RoomState { wire?: Wire; calls?: Call[]; kind?: string; state?: string; at?: string; detail?: string; server?: string; room?: string; since?: string; people?: { id: string; name: string }[]; heardCount?: number; heard?: Heard[] }
interface RoomAnswer { ok: boolean; code?: string; detail?: string; room?: RoomState }

function roomNamed(channels: readonly ChannelRow[], said: string): { ok: true; channel: ChannelRow } | { ok: false; code: "chatNotFound" | "chatAmbiguous"; detail: string } {
  const wanted = normalizedName(said.replace(/^#/, ""));
  const pool = channels.filter((c) => VOICE_KINDS.has(c.kind));
  const exact = pool.filter((c) => normalizedName(c.name) === wanted);
  const found = exact.length ? exact : pool.filter((c) => wanted.split(" ").every((w) => normalizedName(c.name).split(" ").includes(w)));
  if (found.length === 1) return { ok: true, channel: found[0] };
  if (!found.length) return { ok: false, code: "chatNotFound", detail: `no voice channel of that server matches "${said}"; it has: ${pool.slice(0, 12).map((c) => c.name).join(", ") || "none"}` };
  return { ok: false, code: "chatAmbiguous", detail: `${found.length} voice channels match "${said}": ${found.slice(0, 8).map((c) => c.name).join(", ")}` };
}

export function callLines(account: string, calls: readonly Call[]): string[] {
  if (!calls.length) return [];
  const names = new Map(savedChatNames("discord", account).map((c) => [c.id, c.name]));
  return [`  calls running now: ${calls.map((c) => `"${names.get(c.chatId) ?? "a chat with no saved name"}"${c.ringing ? " (ringing the account)" : ""}, ${c.people?.length ?? 0} in it since ${c.since ?? "?"}`).join("; ")}`];
}

export function roomLines(account: string, room: RoomState): string[] {
  const where = room.room ? `"${room.server ?? ""} ${room.room}"`.replace('" ', '"') : "no room";
  const lines = [`log discord room: ${account} is ${room.state ?? "idle"}${room.state && room.state !== "idle" ? ` in ${where}` : ""}${room.since && room.state === "listening" ? ` since ${room.since}` : ""}${room.detail ? `: ${room.detail}` : ""}`];
  lines.push(...callLines(account, room.calls ?? []));
  if (room.state === "listening") lines.push(`  in the ${room.kind === "call" ? "call" : "room"}: ${(room.people ?? []).map((p) => p.name).join(", ") || "nobody seen yet"}`);
  if (room.wire) {
    const w = room.wire;
    lines.push(`  on the wire: ${w.packets ?? 0} packet(s) from Discord${w.lastPacketAt ? `, the last at ${w.lastPacketAt}` : ""}; ${w.speakersMapped ?? 0} speaker(s) named by Discord, ${w.speakersWithKey ?? 0} with a key, ${w.speakersDecoded ?? 0} decoded, ${w.framesDecoded ?? 0} frame(s) of sound; encryption ${w.encryption ?? "unknown"}, DAVE version ${w.daveVersion ?? 0}${w.daveVersion ? (w.daveGroupReady ? ", group ready" : ", group not ready") : ""}`);
    for (const line of w.warnings ?? []) lines.push(`    ${line}`);
  }
  if (room.heardCount) lines.push(`  heard ${room.heardCount} stretch(es) of speech; the latest:`);
  for (const h of (room.heard ?? []).slice(-10)) lines.push(`    ${h.at} ${h.from}, ${h.seconds} s: ${h.said ? `"${h.said}"` : h.said === "" ? "(no words)" : `not text yet, ${h.file}`}`);
  return lines;
}

function answered(account: string, given: RoomAnswer, json: boolean): CommandResult {
  const answer: RoomAnswer = given.room?.heard ? { ...given, room: { ...given.room, heard: given.room.heard.map((h) => ({ ...h, said: saidIn(h.file) })) } } : given;
  const code = answer.ok ? 0 : 1;
  if (json) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "discord", account, ...answer }, null, 2) };
  if (!answer.ok) return { code, stdout: `log discord room: ${account}: ${answer.code}: ${answer.detail ?? ""}. Nothing is retried (rule 94).` };
  return { code, stdout: roomLines(account, answer.room ?? {}).join("\n") };
}

export const discordRoomCommand: Command = {
  usage: DISCORD_ROOM_USAGE,
  platform: "discord",
  name: "room",
  effect: "write",
  input: DISCORD_ROOM_INPUT,
  summary: "Sit in a server's voice channel with the microphone off and save what is said; a dry run unless --live",
  args: "join|leave|status --account <a> [--server <name> --room <name> | --chat <name>] [--approvedBy <who>] [--live] [--json]",
  async run(context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(DISCORD_ROOM_INPUT));
    if (!parsed.ok) return refuseInput("discord room", parsed.error, DISCORD_ROOM_USAGE);
    const sub = parsed.positionals[0] as Sub | undefined;
    if (!sub || !SUBS.includes(sub)) return refuseInput("discord room", `expected join, leave or status, got ${sub ?? "nothing"}`, DISCORD_ROOM_USAGE);
    const json = parsed.flags["json"] === true;
    const live = parsed.flags["live"] === true;
    const approvedBy = typeof parsed.flags["approvedBy"] === "string" ? parsed.flags["approvedBy"].trim() : "";
    if (live && !approvedBy) return refuse("discord room", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    try {
      const start = await serverCommandStart(context, String(parsed.flags["account"]), "discord room");
      if ("refused" in start) return start.refused;
      const name = start.account.accountName;
      if (sub === "status") return answered(name, start.direct(start.account, { action: "roomStatus" } as never).answer as RoomAnswer, json);
      if (sub === "leave") {
        if (!live) return { code: 0, stdout: `log discord room: dry run: ${name} would leave the voice channel it is in. Nothing was done. --live --approvedBy <who> does it (rule 8).` };
        context.err(`${name}: leaving its voice channel, approved by ${approvedBy}`);
        return answered(name, start.direct(start.account, { action: "room", do: "leave", live: true, approvedBy } as never).answer as RoomAnswer, json);
      }
      const saidChat = String(parsed.flags["chat"] ?? "").trim();
      if (saidChat) {
        if (parsed.flags["server"] || parsed.flags["room"]) return refuseInput("discord room", "--chat joins a call in a DM or group chat; --server and --room join a server's voice channel: give one or the other", DISCORD_ROOM_USAGE);
        const chats = start.direct(start.account, { action: "chats" });
        if (!chats.answer.ok) return { code: 1, stdout: `log discord room: ${name}: reading its chats to find "${saidChat}": ${chats.answer.code}: ${chats.answer.detail ?? ""}` };
        const matched = matchChat((chats.answer.chats as DiscordChat[] | undefined) ?? [], saidChat);
        if (!matched.ok) return refuse("discord room", matched.code, [matched.detail, ...matched.candidates.map((c) => `  ${c.label}`)].join("\n"));
        const label = labelOf(matched.chat);
        if (!live) return { code: 0, stdout: `log discord room: dry run: ${name} would join the call running in "${label}" with the microphone off and save what is said, only if someone else started it. Nothing was done. --live --approvedBy <who> does it (rule 8).` };
        context.err(`${name}: joining the call in "${label}" with the microphone off, approved by ${approvedBy}`);
        return answered(name, start.direct(start.account, { action: "room", do: "join", kind: "call", channel: matched.chat.id, roomName: label, live: true, approvedBy } as never).answer as RoomAnswer, json);
      }
      const saidServer = String(parsed.flags["server"] ?? "").trim();
      const saidRoom = String(parsed.flags["room"] ?? "").trim();
      if (!saidServer || !saidRoom) return refuseInput("discord room", "join needs --server <name> and --room <name>, or --chat <name>", DISCORD_ROOM_USAGE);
      const looked = serverByName(start.direct, start.account, saidServer);
      if ("failed" in looked) return { code: 1, stdout: `log discord room: ${name}: reading its servers: ${looked.failed}` };
      if (!looked.found.ok) return refuse("discord room", looked.found.code, looked.found.detail);
      const server = looked.found.server;
      const listed = start.direct(start.account, { action: "channels", server: server.id });
      if (!listed.answer.ok) return { code: 1, stdout: `log discord room: ${name}: reading ${server.name}'s channels: ${listed.answer.code}: ${listed.answer.detail ?? ""}` };
      const found = roomNamed((listed.answer.channels as ChannelRow[] | undefined) ?? [], saidRoom);
      if (!found.ok) return refuse("discord room", found.code, found.detail);
      const shown = `"${server.name ?? saidServer} ${found.channel.name}"`;
      if (!live) return { code: 0, stdout: `log discord room: dry run: ${name} would join the voice channel ${shown} with the microphone off and save what is said. Nothing was done. --live --approvedBy <who> does it (rule 8).` };
      context.err(`${name}: joining the voice channel ${shown} with the microphone off, approved by ${approvedBy}`);
      return answered(name, start.direct(start.account, { action: "room", do: "join", server: server.id, channel: found.channel.id, serverName: server.name ?? saidServer, roomName: found.channel.name, live: true, approvedBy } as never).answer as RoomAnswer, json);
    } catch (error) {
      return refuseError("discord room", error);
    }
  },
};
