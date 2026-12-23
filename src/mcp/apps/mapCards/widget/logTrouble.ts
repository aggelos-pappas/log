export type LogTrouble = "restarting" | "busy" | "late" | "away" | "refused" | "unnamed";

export interface ReadFault {
  code?: number;
  message: string;
}

export interface ReadKind {
  repeatable: boolean;
  patienceMs: number;
}

const requestTimeout = -32001;
const connectionClosed = -32000;
const firstWaitMs = 400;
const longestWaitMs = 4000;
const unnamedTries = 3;

export function troubleOf({ code, message }: ReadFault): LogTrouble {
  if (/restarted|restarting|reloading/i.test(message)) return "restarting";
  if (/database is (locked|busy)|SQLITE_BUSY/i.test(message)) return "busy";
  if (code === requestTimeout || /timed? ?out/i.test(message)) return "late";
  if (code === connectionClosed || /connection (closed|lost|refused)|not connected|disconnected|transport|failed to fetch|server .*(unavailable|not found|not running)/i.test(message)) return "away";
  if (/denied|declined|not allowed|not permitted|permission|unauthori[sz]ed|forbidden/i.test(message)) return "refused";
  return "unnamed";
}

export function nextWait(trouble: LogTrouble, tries: number, waitedMs: number, { repeatable, patienceMs }: ReadKind): number | null {
  if (!repeatable || trouble === "refused" || waitedMs >= patienceMs) return null;
  if (trouble === "unnamed" && tries >= unnamedTries) return null;
  return Math.min(longestWaitMs, firstWaitMs * 2 ** Math.min(tries, 10));
}

const waitingWords: Readonly<Record<LogTrouble, string>> = {
  restarting: "log is restarting. This carries on by itself\u2026",
  busy: "log's database is busy. Trying again\u2026",
  late: "log is taking longer than usual. Still waiting\u2026",
  away: "log is disconnected from this chat. Waiting for it to come back\u2026",
  refused: "",
  unnamed: "That read failed. Trying again\u2026",
};

export const waitingOn = (trouble: LogTrouble): string => waitingWords[trouble];

const howLong = (ms: number): string => (ms < 90_000 ? `${Math.max(1, Math.round(ms / 1000))} seconds` : `${Math.round(ms / 60_000)} minutes`);

export function endedWords(trouble: LogTrouble, { message }: ReadFault, waitedMs: number, repeatable: boolean): string {
  const reason = message.replace(/^MCP error -?\d+:\s*/, "").trim().slice(0, 200);
  if (trouble === "refused") return `This chat app didn't let the card read from log: ${reason}`;
  if (trouble === "unnamed") return `The card couldn't read from log. The reason it gave: ${reason || "none"}`;
  if (!repeatable) return { restarting: "log restarted before it answered, so this may not have gone through. Try it again.", busy: "log's database was busy, so this didn't go through. Try it again.", late: "log took too long to answer, so this may not have gone through. Try it again.", away: "log is disconnected from this chat, so this didn't go through. Try it again." }[trouble];
  return { restarting: `log has been restarting for ${howLong(waitedMs)} and isn't back yet.`, busy: `log's database has been busy for ${howLong(waitedMs)}.`, late: `log hasn't answered for ${howLong(waitedMs)}.`, away: `log has been disconnected from this chat for ${howLong(waitedMs)}. Reconnect log in this chat app, then try again.` }[trouble];
}
