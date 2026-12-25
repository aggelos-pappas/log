import { deleteState, putState } from "../../storage/state/index.ts";
import { runningCards, tellApp } from "./client.ts";
import { followCards, recentCards } from "./feed.ts";
import { serveCards } from "./server.ts";
import { readSettings } from "./settings.ts";
import { DESKTOP_SCOPE, type DesktopRun, type DesktopSaid } from "./types.ts";

tellApp();
putState(DESKTOP_SCOPE, "run", { pid: process.pid, appPid: process.ppid, startedAt: new Date().toISOString() } satisfies DesktopRun);

let going = true;
const say = (said: DesktopSaid): void => void process.stdout.write(`${JSON.stringify(said)}\n`);
const end = (): void => {
  if (!going) return;
  going = false;
  if (runningCards()?.pid === process.pid) deleteState(DESKTOP_SCOPE, "run");
  process.exit(0);
};
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, end);
process.stdin.on("end", end).on("close", end).resume();

const server = await serveCards(say);
const { place, atLogin } = readSettings();
say({ say: "ready", url: server.url, place, atLogin });
server.show(recentCards());
await followCards(server.show, () => going);
