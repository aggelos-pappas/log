import type { PlatformNames } from "../types.ts";
import { PIECE_IDS, PIECES } from "../../../platformKit/firstClass/types.ts";
import { MESSAGES_GUIDE } from "../../../platformKit/messages/index.ts";

export const BORN_WITHOUT = PIECE_IDS.filter((id) => id !== "session");

export function bornGaps(): string {
  return `{\n${BORN_WITHOUT.map((id) => `    ${id}: { status: 'missing', why: 'not built yet' },`).join("\n")}\n  }`;
}

export function sessionClient(n: PlatformNames): string {
  return `import { join } from 'node:path'
import { findPlatformAccount, platformGate, recordPlatformSession, runPlatformEngine, runPlatformEngineLive } from '../../../platformKit/session/index'
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate, PlatformShape } from '../../../platformKit/session/index'
import type { AccountStore } from '../../../accounts/store/index'

export const ${n.constant}_PLATFORM: PlatformShape = {
  platform: '${n.name}',
  accountPlatform: '${n.accountPlatform}',
  label: '${n.label}',
  engine: join(import.meta.dir, '..', '..', '..', '..', 'python', '${n.name}Api', 'engine.py'),
  sessionCookies: [${n.sessionCookies.map((c) => `'${c}'`).join(", ")}]
}

export const ${n.constant}_COOKIE_DOMAIN = '${n.cookieDomain}'

export function find${n.pascal}Account(store: AccountStore, ref: string): Promise<PlatformAccount> {
  return findPlatformAccount(store, ${n.constant}_PLATFORM, ref)
}

export function ${n.name}Gate(account: PlatformAccount): PlatformGate {
  return platformGate(account, ${n.constant}_PLATFORM)
}

export function run${n.pascal}Engine(account: PlatformAccount, spec: PlatformEngineSpec): PlatformEngineRun {
  return runPlatformEngine(${n.constant}_PLATFORM, account, spec)
}

export function run${n.pascal}EngineLive(account: PlatformAccount, spec: PlatformEngineSpec, onLive: (event: Record<string, unknown>) => void): Promise<PlatformEngineRun> {
  return runPlatformEngineLive(${n.constant}_PLATFORM, account, spec, onLive)
}

export function record${n.pascal}Session(store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date): Promise<string[]> {
  return recordPlatformSession(store, ${n.constant}_PLATFORM, account, run, now, ${n.constant}_COOKIE_DOMAIN)
}
`;
}

export const sessionIndex = () => `export * from './client'\n`;

export const accountIndex = () => `export * as session from "./session/index.ts";\n`;

export function cliIndex(n: PlatformNames): string {
  return `import { find${n.pascal}Account, record${n.pascal}Session, ${n.name}Gate } from "../../${n.name}/account/session/index.ts";
import type { PlatformAnswer } from "../../platformKit/session/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export const ${n.constant}_SESSION_USAGE = [
  "Usage: log ${n.name} session check --account <accountName> [--json]",
  "Checks that ${n.label} still accepts the account's saved session, on the direct-API engine (${n.libraryText}, no browser). Sends nothing.",
  "${n.label}'s own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.",
].join("\\n");

export const ${n.constant}_SESSION_INPUT: CommandInput = {
  forms: [
    {
      words: ["check"],
      summary: "Check that ${n.label} still accepts one account's saved session, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The ${n.accountPlatform} socialAccount's accountName (its handle)" },
        JSON_FLAG,
      ],
    },
  ],
};

function render(accountName: string, answer: PlatformAnswer): string {
  if (answer.ok) return \`log ${n.name} session check: \${accountName} is loggedIn\${answer.screenName ? \` as \${answer.screenName}\` : ""}, via the direct-API engine (${n.libraryText}, no browser).\`;
  return \`log ${n.name} session check: \${accountName}: \${answer.code}\${answer.loginState ? \` (\${answer.loginState})\` : ""}: \${answer.detail ?? ""}\`;
}

export const ${n.name}SessionCommand: Command = {
  usage: ${n.constant}_SESSION_USAGE,
  platform: "${n.name}",
  name: "session",
  effect: "read",
  input: ${n.constant}_SESSION_INPUT,
  summary: "Check that ${n.label} still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row",
  args: "check --account <a> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(${n.constant}_SESSION_INPUT));
    if (!parsed.ok) return { code: 1, stderr: \`log ${n.name} session: \${parsed.error}\\n\${${n.constant}_SESSION_USAGE}\` };
    if (parsed.positionals[0] !== "check" || parsed.positionals.length > 1) return { code: 1, stderr: \`log ${n.name} session: give check\\n\${${n.constant}_SESSION_USAGE}\` };
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, stderr: \`log ${n.name} session check: --account is needed\\n\${${n.constant}_SESSION_USAGE}\` };
    try {
      const account = await find${n.pascal}Account(context.accounts, ref);
      const gate = ${n.name}Gate(account);
      if (!gate.ok) return refuse("${n.name} session check", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!context.${n.seam}) return { code: 1, stderr: "log ${n.name} session check: the direct-API engine isn't wired in this context" };
      context.err(\`\${account.accountName}: session check on the direct-API engine (${n.libraryText})\`);
      const run = context.${n.seam}(account, { action: "ping" });
      for (const line of await record${n.pascal}Session(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "${n.name}", account: account.accountName, ...run.answer }, null, 2) };
      return { code, stdout: render(account.accountName, run.answer) };
    } catch (error) {
      return refuseError("${n.name} session check", error);
    }
  },
};
`;
}

export function cliTest(n: PlatformNames): string {
  return `import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { ${n.constant}_PLATFORM } from "../../${n.name}/account/session/index.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "${n.name}One", accountName: "${n.name}One", platform: "${n.accountPlatform}", cookies: { ${n.sessionCookies.length ? n.sessionCookies.map((c) => `${JSON.stringify(c)}: "x".repeat(20)`).join(", ") : `session: "x".repeat(20)`} }, proxy: null } as never);
  return store;
}

async function run(argv: string[], engine?: PlatformEngineRun, store = fixture()) {
  const out: string[] = [];
  const err: string[] = [];
  const calls: string[] = [];
  const code = await runCli(argv, {
    accounts: store,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    ${n.seam}: (account, spec) => {
      calls.push(\`\${account.accountName}:\${spec.action}\`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "${n.name}One")!;
  return { code, out: out.join("\\n"), err: err.join("\\n"), calls, row };
}

describe("log ${n.name} session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["${n.name}", "session", "check", "--account", "${n.name}One"], { answer: { ok: true, loginState: "loggedIn", screenName: "${n.name}One" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["${n.name}One:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["${n.name}", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("the generated engine answers engineNotBuilt until its client is wired in", () => {
    const dir = mkdtempSync(join(tmpdir(), "${n.name}Engine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ session: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "ping", account: "${n.name}One", platform: "${n.name}", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [${n.constant}_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) return;
    expect(JSON.parse(engine.stdout.trim().split("\\n").pop()!)).toMatchObject({ ok: false, code: "engineNotBuilt" });
  });
});
`;
}

export function pythonEngine(n: PlatformNames): string {
  return `from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from platformKit import engine as kit
from platformKit import media

PLATFORM = "${n.name}"
LIBRARY = ${n.library ? `"${n.library}"` : "None"}
WRITES: tuple[str, ...] = ()


def message_of(message_id: str, at: str | None, sender: str | None, from_me: bool, text: str | None, attachments: list[dict[str, Any]]) -> dict[str, Any]:
    return {"id": message_id, "at": at, "from": sender, "fromMe": from_me, "text": media.text_with_audio(text, attachments), "attachments": [{k: v for k, v in a.items() if k != "url"} for a in attachments]}


async def ping(spec: dict[str, Any], cookies: dict[str, str]) -> dict[str, Any]:
    return kit.not_built(PLATFORM, "ping")


ACTIONS = {"ping": ping}


if __name__ == "__main__":
    raise SystemExit(kit.main(ACTIONS, WRITES, LIBRARY))
`;
}

export function platformDoc(n: PlatformNames): string {
  return `# ${n.label}

Made by \`log new platform ${n.name}\`. ${n.label} is a platform of its own: every command is \`log ${n.name} <command> …\`, and each one is an MCP tool named \`${n.name}<Command>\`.

## What is here

| Part | Where |
| --- | --- |
| The accounts | The account store \`socialAccounts\` with platform \`${n.accountPlatform}\` |
| The session (find the account, its gate, its engine, the answer back to the account store) | \`src/${n.name}/account/session\`, on the shared \`src/platformKit/session\` |
| The commands | \`src/cli/${n.name}/index.ts\`: \`log ${n.name} session check\` (MCP \`${n.name}SessionCheck\`) |
| The engine | \`python/${n.name}Api/engine.py\`, on the shared \`python/platformKit/engine.py\`; each account's governor is under \`~/.logCli/${n.name}/<account>\` |
| The client | ${n.library ? `\`${n.library}\`` : "not vendored yet"} |

## Next

1. Vendor ${n.label}'s client under \`vendor/<library>\` and set \`LIBRARY\` in \`python/${n.name}Api/engine.py\`. Its one curl_cffi session takes \`impersonate=browserIdentity.curl_target(\"${n.name}\")\` and \`headers=browserIdentity.headers(\"${n.name}\")\` from \`python/identity/browserIdentity.py\`, never a target or user agent of its own (\`bun run check:oneIdentity\`).
2. Fill in \`ping\` there: call ${n.label} with the account's cookies and answer \`loginState\` from ${n.label}'s own answer.
3. Add each family as an action in the engine, a command in \`src/cli/${n.name}\` and its rules in \`COMMAND_RULES\`, with a \`…Live\` flag for anything that acts on ${n.label}.

## Making it first class

X is the platform log does everything for. ${n.label} starts without the pieces below, each listed in \`FIRST_CLASS_GAPS\` and in [First-class platforms](../firstClass.md) with what the owner notices because of it. Build them in this order, and take each one out of the list as it lands: \`bun run check:firstClass\` fails when the list and the code disagree.

${BORN_WITHOUT.map((id, i) => `${i + 1}. **${PIECES[id].title}** (\`${id}\`). ${PIECES[id].build}`).join("\n")}

The live watch is the piece everything else leans on. Its \`message\` events carry \`chat\`, \`id\`, \`at\`, \`from\`, \`fromId\`, \`fromMe\`, \`text\`, \`title\` and \`attachments\`; \`quiet\` keeps one in log.db without waking anyone, and \`bot\` marks an automated sender. \`python/gmailApi/engine.py\` is the example to copy where there is no push connection, \`python/telegramApi/watch.py\` where there is one.
`;
}

export function messagesYaml(n: PlatformNames): string {
  return [
    `# Every type of message this platform has, and what each one is read as. Format: ${MESSAGES_GUIDE}.`,
    "# When log starts reading its messages, bun run check:messageTypes fails until every type is listed here with an example.",
    `platform: ${n.name}`,
    "reads: none",
    `why: ${JSON.stringify("only the session check is built")}`,
    "",
  ].join("\n");
}

export function schemaYaml(n: PlatformNames, tregCommit: string): string {
  return [
    "# What log can do and read on this platform. Format: docs/platforms/schemaYaml.md.",
    "# actions is written by hand (log's own tools; fills names the treg capability a tool does the job of).",
    "# treg is written by `bun scripts/schema/fromTreg.ts --treg <checkout>`: never edit it by hand.",
    `platform: ${n.name}`,
    "actions:",
    `  - {tool: ${n.name}SessionCheck, kind: account, effect: read}`,
    "treg:",
    "  repo: superdesigndev/treg",
    `  commit: ${tregCommit}`,
    "  platform: null",
    "  reads: {}",
    "",
  ].join("\n");
}

export function specDoc(n: PlatformNames): string {
  const id = n.constant.replace(/_/g, "");
  return `---
title: "${n.label}"
---

# ${n.label}

What \`log new platform ${n.name}\` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

## The account's session

### REQ-${id}-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, ${n.accountPlatform}, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-${id}-02: The engine runs the account through the shared platform kit

Every ${n.label} call goes through \`python/${n.name}Api/engine.py\` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-${id}-03: ${n.label}'s own answer is what gets recorded

\`log ${n.name} session check\` sends nothing, and writes ${n.label}'s own answer to the account's sessionState. Refreshed cookies for ${n.cookieDomain} are merged back into the row.

Checked by: code and SubQ

## Wiring

### REQ-${id}-04: The platform is wired into the CLI and the direct-API routes

${n.name} is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ

## What it still lacks

### REQ-${id}-05: Every missing piece is listed until it is built

What ${n.label} lacks next to X is in FIRST_CLASS_GAPS, each piece with its reason. A piece leaves the list only when the code has it, and the spec gains a requirement for it in the same change (rule 117).

Checked by: code and \`check:firstClass\`
`;
}

export function specIndex(n: PlatformNames): string {
  const id = n.constant.replace(/_/g, "");
  return `import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const SESSION = 'src/${n.name}/account/session/client.ts'
const COMMAND = 'src/cli/${n.name}/index.ts'
const PLATFORMS = 'src/cli/runner/helpers/platforms.ts'
const ROUTES = 'src/directApi/engine/client.ts'
const GAPS = 'src/platformKit/firstClass/helpers/gaps.ts'

export const ${n.name} = {
  description: '${n.label}: the account session, its engine, its own answer recorded, and its wiring',
  specPath: 'docs/specs/${n.name}.md',
  codePaths: [SESSION, COMMAND, PLATFORMS, ROUTES, GAPS],
  anchors: {
    'REQ-${id}-01': [
      { kind: 'symbol', file: SESSION, name: '${n.constant}_PLATFORM' },
      { kind: 'symbol', file: SESSION, name: 'find${n.pascal}Account' },
      { kind: 'symbol', file: SESSION, name: '${n.name}Gate' },
      { kind: 'string', file: SESSION, includes: '${n.accountPlatform}' },
    ],
    'REQ-${id}-02': [
      { kind: 'symbol', file: SESSION, name: 'run${n.pascal}Engine' },
      { kind: 'string', file: SESSION, includes: '${n.name}Api' },
    ],
    'REQ-${id}-03': [
      { kind: 'symbol', file: SESSION, name: 'record${n.pascal}Session' },
      { kind: 'symbol', file: COMMAND, name: '${n.name}SessionCommand' },
    ],
    'REQ-${id}-04': [
      { kind: 'string', file: PLATFORMS, includes: '${n.name}' },
      { kind: 'string', file: ROUTES, includes: '${n.name}' },
    ],
    'REQ-${id}-05': [
      { kind: 'symbol', file: GAPS, name: 'FIRST_CLASS_GAPS' },
      { kind: 'string', file: SESSION, includes: '${n.name}' },
    ],
  },
  rubrics: {
    'REQ-${id}-01': noul('Does find${n.pascal}Account find the account through findPlatformAccount with ${n.constant}_PLATFORM, whose accountPlatform is ${n.accountPlatform}, and does ${n.name}Gate check it with platformGate before the engine runs?'),
    'REQ-${id}-02': noul('Does run${n.pascal}Engine run the account through runPlatformEngine with ${n.constant}_PLATFORM, whose engine is python/${n.name}Api/engine.py?'),
    'REQ-${id}-03': noul('Does the ${n.name} session check command send nothing to ${n.label} beyond the check, and record the answer ${n.label} gave through record${n.pascal}Session, which merges refreshed cookies for ${n.constant}_COOKIE_DOMAIN back into the row?'),
    'REQ-${id}-04': noul('Is ${n.name} listed in PLATFORMS and PLATFORM_SITES, and does DIRECT_ROUTES have a ${n.sessionKey} route for platform ${n.name}?'),
    'REQ-${id}-05': noul('Does FIRST_CLASS_GAPS have an entry for ${n.name} that names each piece it lacks with a reason?'),
    unspecifiedBehavior: noul('Does the ${n.label} code call ${n.label} outside the engine and its governor, or record anything but the answer ${n.label} gave, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-${id}-01': MET,
    'REQ-${id}-02': MET,
    'REQ-${id}-03': MET,
    'REQ-${id}-04': MET,
    'REQ-${id}-05': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
`;
}
