import { buildApp, desktopHome, installedApp, newestInstaller, openInstaller, readSettings, runningCards, saveSettings, startCards, stopCards } from "../../desktop/cards/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult, FlagSpec } from "../runner/types.ts";

export const DESKTOP_USAGE = [
  "Usage: log desktop start [--json]",
  "       log desktop stop [--json]",
  "       log desktop status [--json]",
  "       log desktop mute <chat> [--undo] [--json]",
  "       log desktop install [--json]",
  "       log desktop build [--json]",
  "start opens log's desktop app: new messages, mentions, likes and follows stack up as cards in a corner of the screen as they land, with a sound. The little pill beside them holds the settings. stop closes it. mute keeps one chat off the cards, by its chat id, and --undo brings it back; log still reads and keeps that chat. install opens the installer, and builds one first when there is none. build makes a new installer for this computer, Windows or macOS, with Rust.",
].join("\n");

const UNDO: FlagSpec = { name: "undo", kind: "boolean", description: "Show this chat's cards again" };

export const DESKTOP_INPUT: CommandInput = {
  forms: [
    { words: ["start"], effect: "write", summary: "Open log's desktop app: its notification cards in a corner of the screen, with a sound as each lands", positionals: [], flags: [JSON_FLAG] },
    { words: ["stop"], effect: "write", summary: "Close log's desktop app", positionals: [], flags: [JSON_FLAG] },
    { words: ["status"], effect: "read", summary: "Show whether log's desktop app is installed and open, and its settings", positionals: [], flags: [JSON_FLAG] },
    { words: ["mute"], effect: "write", summary: "Keep one chat off the cards on the screen, or bring it back", positionals: [{ name: "chat", kind: "string", required: true, description: "The chat's id in log, as chatsList gives it" }], flags: [UNDO, JSON_FLAG] },
    { words: ["install"], effect: "write", summary: "Open the installer for log's desktop app, building it first when there is none", positionals: [], flags: [JSON_FLAG] },
    { words: ["build"], effect: "write", summary: "Build a new installer for log's desktop app on this computer", positionals: [], flags: [JSON_FLAG] },
  ],
};

function answered(json: boolean, code: number, body: object, words: string): CommandResult {
  return code ? { code, stderr: json ? JSON.stringify(body) : words } : { code, stdout: json ? JSON.stringify(body, null, 2) : words };
}

export const desktopCommand: Command = {
  usage: DESKTOP_USAGE,
  platform: "any",
  name: "desktop",
  effect: "write",
  input: DESKTOP_INPUT,
  summary: "Open log's desktop app: notification cards stacked in a corner of the screen, with a sound",
  args: "start|stop|status|mute <chat>|install|build [--undo] [--json]",
  async run(_context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(DESKTOP_INPUT));
    if (!parsed.ok) return refuseInput("desktop", parsed.error, DESKTOP_USAGE);
    const [sub] = parsed.positionals;
    const json = parsed.flags["json"] === true;
    if (sub === "status") {
      const run = runningCards();
      const installed = installedApp();
      const words = run ? `log's cards are on the screen since ${run.startedAt}.` : installed ? "log's desktop app is installed and closed." : "log's desktop app isn't installed yet. log desktop install sets it up.";
      return answered(json, 0, { running: run !== null, run, installed, settings: readSettings() }, words);
    }
    if (sub === "stop") {
      const run = stopCards();
      return answered(json, 0, { stopped: run !== null }, run ? "log's cards are off." : "log's cards were already off.");
    }
    if (sub === "mute") {
      const chat = parsed.positionals[1]?.trim();
      if (!chat) return refuseInput("desktop", "mute needs the chat's id", DESKTOP_USAGE);
      const undo = parsed.flags["undo"] === true;
      const rest = readSettings().muted.filter((one) => one !== chat);
      const settings = saveSettings({ muted: undo ? rest : [...rest, chat] });
      return answered(json, 0, { settings }, undo ? "That chat shows on the cards again." : "That chat stays off the cards. log still reads it.");
    }
    if (sub === "install" || sub === "build") {
      const ready = sub === "install" ? newestInstaller() : null;
      const built = ready ? { ok: true as const, installer: ready } : buildApp();
      if (!built.ok) return answered(json, 1, built, `${built.error}: ${built.detail}`);
      if (sub === "install") openInstaller(built.installer);
      return answered(json, 0, { installer: built.installer }, sub === "install" ? "The installer is open. After it finishes, log desktop start opens the app." : `The installer is ready: ${built.installer}`);
    }
    if (sub !== "start") return refuseInput("desktop", `expected start, stop, status, mute, install or build, got ${sub ?? "nothing"}`, DESKTOP_USAGE);
    if (!installedApp()) return answered(json, 1, { error: "desktopNotInstalled" }, "desktopNotInstalled: log's desktop app isn't on this computer yet. Run log desktop install first.");
    const run = await startCards();
    return run ? answered(json, 0, { running: true, run }, "log's cards are on the screen.") : answered(json, 1, { error: "desktopStartFailed" }, `desktopStartFailed: the cards did not open. The reason is in ${desktopHome()}/cards.log.`);
  },
};
