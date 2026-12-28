import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createLog } from "../../src/sdk/index.ts";
import type { LogAnswer } from "../../src/sdk/index.ts";
import { METHODS } from "../../src/sdk/client/generated/methods.ts";
import type { ToolName } from "../../src/sdk/client/generated/methods.ts";
import { requestOf, runStepOf, verdictOf } from "../../src/sdk/client/helpers/index.ts";
import type { CallRequest, Outcome, RunStep, RunView, Verdict } from "../../src/sdk/client/helpers/index.ts";

const root = join(import.meta.dir, "..", "..");
const HELPERS = "src/sdk/client/helpers";
const SOURCE = `${HELPERS}/decisions.ts`;
const TRANSLATED = "decisions.types.lean";
const PROOFS = [`${HELPERS}/decisions.proof.lean`, `${HELPERS}/methods.proof.lean`];
const LAKE_FILE = /^(lakefile|lake-manifest|lean-toolchain|\.lake$)/;
const PROOF_FOLDERS = ["src/sdk/client/helpers", "src/sdk/client/generated"];
const LSC = join(process.env.PDD_KIT_TOOLS_HOME ?? join(homedir(), ".pdd-kit", "tools"), "lemmascript", "0.6.19", "node_modules", "lemmascript", "tools", "dist", "lsc.js");
const STAND_IN = `${HELPERS}/lean/LemmaScript.lean`;
const PLAN = "plans/sdk/actions.md";
const TABLE = "src/sdk/client/generated/methods.table.lean";
const PLAIN_AXIOMS = ["propext", "Classical.choice", "Quot.sound"];
const FORBIDDEN = /\b(sorry|admit|axiom|native_decide|implemented_by|extern|unsafe|private|lemma|macro|elab|syntax|notation|skipKernelTC|run_cmd)\b|#eval/;

interface Ran {
  code: number;
  text: string;
}

function run(command: string, args: string[], cwd: string): Promise<Ran> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, windowsHide: true });
    let text = "";
    child.stdout.on("data", (chunk) => (text += chunk));
    child.stderr.on("data", (chunk) => (text += chunk));
    child.on("error", (error) => resolve({ code: 1, text: error.message }));
    child.on("close", (code) => resolve({ code: code ?? 1, text }));
  });
}

const flat = (text: string) => text.replace(/\r\n/g, "\n");

async function translate(source: string): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), "logSdkTranslate"));
  try {
    writeFileSync(join(folder, "decisions.ts"), source);
    const made = await run("node", [LSC, "gen", "--backend=lean", "decisions.ts"], folder);
    if (made.code !== 0) throw new Error(`lsc: ${made.text.trim()}`);
    return flat(readFileSync(join(folder, TRANSLATED), "utf8"));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function translationIsCurrent(): Promise<string> {
  const fresh = await translate(readFileSync(join(root, SOURCE), "utf8"));
  if (fresh !== flat(readFileSync(join(root, HELPERS, TRANSLATED), "utf8"))) throw new Error(`${TRANSLATED} is not what lsc writes from ${SOURCE} now`);
  return `${TRANSLATED} is what lsc writes from ${SOURCE}`;
}

async function methodsAreTheTools(): Promise<string> {
  const checked = await run(process.execPath, ["run", "check:docs"], root);
  if (checked.code !== 0) throw new Error(checked.text.trim());
  return "the methods and the proven table are what log's own tools give now";
}

async function leanAccepts(): Promise<string> {
  rmSync(join(root, ".lake", "build"), { recursive: true, force: true });
  const built = await run("lake", ["build", "--wfail"], root);
  if (built.code !== 0) throw new Error(built.text.trim());
  return "lake build --wfail exits 0 from an empty build folder";
}

async function leanSays(name: string, body: string): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), "logSdkAsk"));
  try {
    const file = join(folder, `${name}.lean`);
    writeFileSync(file, body);
    const said = await run("lake", ["env", "lean", file], root);
    if (said.code !== 0) throw new Error(`${name}: ${said.text.trim()}`);
    return flat(said.text).trim();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function noHiddenAssumptions(): Promise<string> {
  if (flat(readFileSync(join(root, STAND_IN), "utf8")).replace(/\/-[\s\S]*?-\//g, "").trim()) throw new Error(`${STAND_IN} must stay empty`);
  const texts = PROOFS.map((file) => flat(readFileSync(join(root, file), "utf8")));
  for (const [at, text] of texts.entries()) {
    const found = FORBIDDEN.exec(text);
    if (found) throw new Error(`${PROOFS[at]} uses ${found[0]}`);
  }
  const theorems = texts.flatMap((text) => [...text.matchAll(/^theorem (\S+)/gm)].map((match) => match[1]));
  const promised = [...readFileSync(join(root, PLAN), "utf8").matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((match) => match[1]);
  const gone = promised.filter((name) => !theorems.includes(name));
  if (!promised.length || gone.length) throw new Error(`${PLAN} names theorems that are not there: ${gone.join(", ")}`);
  const said = await leanSays("axioms", `import «decisions.proof»\n${theorems.map((name) => `#print axioms ${name}`).join("\n")}\n`);
  const reports = said.split(/\n(?=')/);
  if (reports.length !== theorems.length) throw new Error(`Lean reported ${reports.length} theorems, not ${theorems.length}`);
  for (const report of reports) {
    if (report.includes("does not depend on any axioms")) continue;
    const used = /\[([\s\S]*)\]/.exec(report)?.[1].split(",").map((axiom) => axiom.trim()) ?? ["unread"];
    const extra = used.filter((axiom) => !PLAIN_AXIOMS.includes(axiom));
    if (extra.length) throw new Error(`${report.split(" ")[0]} rests on ${extra.join(", ")}`);
  }
  return `${theorems.length} theorems rest on Lean's own three axioms or none`;
}

async function tableIsTheClients(): Promise<string> {
  const said = await leanSays("table", 'import «methods.table»\n#eval IO.println (String.intercalate "\\n" (sdkMethods.map fun m => s!"{m.tool} {m.path} {m.json} {m.confirm}"))\n');
  const client = (Object.keys(METHODS) as ToolName[]).map((tool) => `${tool} ${METHODS[tool].path} ${METHODS[tool].json} ${METHODS[tool].confirm}`);
  if (said !== client.join("\n")) throw new Error("the proven table and the client's methods differ");
  return `the proven table is the client's ${client.length} methods`;
}

const BOTH = [false, true];
const NAMES = [[], ["json"], ["account"], ["account", "confirmLive"], ["confirmLive", "json", "text"]];
const VERDICTS: Verdict[] = [{ kind: "finished" }, { kind: "running" }, { kind: "refused", code: "accountNotUsable" }];
const requests = BOTH.flatMap((json) => BOTH.flatMap((confirm) => BOTH.flatMap((confirmed) => NAMES.map((given) => ({ row: { tool: "twitterPostLive", json, confirm }, given, confirmed })))));
const outcomes: Outcome[] = [-2, -1, 0, 1, 2, 5].flatMap((exit) => BOTH.flatMap((ok) => BOTH.flatMap((isError) => BOTH.flatMap((hasJob) => ["", "rateLimited"].map((code) => ({ exit, ok, isError, hasJob, code }))))));
const views = ["j1", "j2"].flatMap((id) => ["running", "completed", "failed", "cancelled", "lost", ""].flatMap((status) => BOTH.flatMap((hasResult) => VERDICTS.map((result) => ({ view: { id, status, hasResult, afterLine: 7 } as RunView, result })))));

const quoted = (words: readonly string[]) => `#[${words.map((word) => JSON.stringify(word)).join(", ")}]`;
const verdictLean = (verdict: Verdict) => (verdict.kind === "refused" ? `(.refused ${JSON.stringify(verdict.code)})` : `.${verdict.kind}`);
const requestLine = (request: CallRequest) => (request.kind === "send" ? `send ${request.tool} [${request.fields.join(",")}]` : `unconfirmed ${request.tool}`);
const verdictLine = (verdict: Verdict) => (verdict.kind === "refused" ? `refused ${verdict.code}` : verdict.kind);
const stepLine = (step: RunStep) => (step.kind === "wait" ? `wait ${step.afterLine}` : step.kind === "lost" ? `lost ${step.why}` : step.kind === "refused" ? `refused ${step.code}` : step.kind);

async function leanAndTypeScriptAgree(): Promise<string> {
  const body = [
    "import «decisions.types»",
    'def requestLine : CallRequest → String | .send tool fields => s!"send {tool} [{String.intercalate "," fields.toList}]" | .unconfirmed tool => s!"unconfirmed {tool}"',
    'def verdictLine : Verdict → String | .finished => "finished" | .running => "running" | .refused code => s!"refused {code}"',
    'def stepLine : RunStep → String | .wait line => s!"wait {line}" | .finished => "finished" | .refused code => s!"refused {code}" | .lost why => s!"lost {why}"',
    "def lines : List String := [",
    [
      ...requests.map(({ row, given, confirmed }) => `requestLine (Pure.requestOf ⟨${JSON.stringify(row.tool)}, ${row.json}, ${row.confirm}⟩ ${quoted(given)} ${confirmed})`),
      ...outcomes.map((o) => `verdictLine (Pure.verdictOf ⟨${o.exit}, ${o.ok}, ${o.isError}, ${o.hasJob}, ${JSON.stringify(o.code)}⟩)`),
      ...views.map(({ view, result }) => `stepLine (Pure.runStepOf "j1" ⟨${JSON.stringify(view.id)}, ${JSON.stringify(view.status)}, ${view.hasResult}, ${view.afterLine}⟩ ${verdictLean(result)})`),
    ].join(",\n"),
    "]",
    '#eval IO.println (String.intercalate "\\n" lines)',
    "",
  ].join("\n");
  const lean = (await leanSays("compare", `set_option maxRecDepth 100000\n${body}`.replace(/^(set_option .*\n)(import .*\n)/, "$2$1"))).split("\n");
  const typescript = [...requests.map(({ row, given, confirmed }) => requestLine(requestOf(row, given, confirmed))), ...outcomes.map((o) => verdictLine(verdictOf(o))), ...views.map(({ view, result }) => stepLine(runStepOf("j1", view, result)))];
  const at = typescript.findIndex((line, index) => line !== lean[index]);
  if (at >= 0 || lean.length !== typescript.length) throw new Error(`case ${at}: TypeScript says "${typescript[at]}", Lean says "${lean[at]}"`);
  return `Lean and TypeScript give the same answer on ${typescript.length} inputs`;
}

const OK = { exit: 0, ok: true, code: null, platform: null, capability: null, stdout: "done", stderr: "", log: [], progress: [], browsers: [], next: null, needsOwner: null };

interface Sent {
  name: string;
  arguments?: Record<string, unknown>;
}

async function clientOf(answerTo: (sent: Sent) => { isError?: boolean; structuredContent?: Record<string, unknown> }) {
  const [near, far] = InMemoryTransport.createLinkedPair();
  const server = new Server({ name: "recorder", version: "1" }, { capabilities: { tools: {} } });
  server.setRequestHandler(CallToolRequestSchema, async (request) => ({ content: [{ type: "text", text: "" }], ...answerTo(request.params) }));
  await server.connect(far);
  return createLog({ transport: near });
}

const ending = (work: Promise<unknown>) => work.then(() => "answered", (error) => String(error.code ?? error.name));

async function badAnswersOnTheRealClient(): Promise<string> {
  const running = (id: string) => ({ ...OK, exit: -1, ok: false, job: { id, status: "running", afterLine: 1 } });
  const job = (id: string, status: string, result: unknown) => ({ ...OK, json: { job: { id, tool: "warmup", status, progress: [], afterLine: 2, result, text: "" } } });
  const failed = { ...OK, exit: 1, ok: false, code: "rateLimited" };
  const single: [string, { isError?: boolean; structuredContent?: Record<string, unknown> }, string][] = [
    ["a good answer", { structuredContent: OK }, "answered"],
    ["ok with an error mark", { isError: true, structuredContent: OK }, "commandFailed"],
    ["ok with a failed exit", { structuredContent: { ...OK, exit: 1 } }, "commandFailed"],
    ["not ok with exit 0", { structuredContent: { ...OK, ok: false } }, "commandFailed"],
    ["ok as a word", { structuredContent: { ...OK, ok: "false" } }, "commandFailed"],
    ["not ok as a word with no exit", { structuredContent: { ok: "false", code: "rateLimited" } }, "rateLimited"],
    ["running with an empty run id", { structuredContent: running("") }, "commandFailed"],
    ["an exit that is a word", { structuredContent: { exit: "1", code: "rateLimited" } }, "rateLimited"],
    ["a code and nothing else", { structuredContent: { code: "rateLimited" } }, "rateLimited"],
    ["not ok with no exit", { structuredContent: { ok: false, code: "rateLimited" } }, "rateLimited"],
    ["running with no run id", { structuredContent: { ...OK, exit: -1, ok: false } }, "commandFailed"],
  ];
  const followed: [string, Record<string, unknown>[], string][] = [
    ["its own good result", [job("j1", "running", null), job("j1", "completed", OK)], "answered"],
    ["its own refusal", [job("j1", "failed", failed)], "rateLimited"],
    ["another run's success", [job("j2", "completed", OK)], "LogAnswerLost"],
    ["a failed run with a good result", [job("j1", "failed", OK)], "LogAnswerLost"],
    ["a cancelled run", [job("j1", "cancelled", null)], "LogAnswerLost"],
    ["a run that ended still running", [job("j1", "completed", running("j1"))], "LogAnswerLost"],
    ["its own result with an error mark", [job("j1", "completed", { ...OK, isError: true })], "commandFailed"],
    ["a status that is itself still running", [{ ...running("j2"), ...job("j1", "completed", OK), exit: -1, ok: false }], "LogAnswerLost"],
    ["no run at all", [{ ...OK, json: {} }], "LogAnswerLost"],
  ];
  for (const [what, answer, expected] of single) {
    const log = await clientOf(() => answer);
    const ended = await ending(log.version());
    await log.close();
    if (ended !== expected) throw new Error(`${what} ended as ${ended}, not ${expected}`);
  }
  for (const [what, answers, expected] of followed) {
    const waiting = [...answers];
    const log = await clientOf(({ name }) => ({ structuredContent: name === "jobStatus" ? waiting.shift() : running("j1") }));
    const ended = await ending(log.version().then((answer) => log.finish(answer)));
    await log.close();
    if (ended === "answered" && waiting.length) throw new Error(`following to ${what} stopped early`);
    if (ended !== expected) throw new Error(`following to ${what} ended as ${ended}, not ${expected}`);
  }
  const log = await clientOf(() => ({ structuredContent: OK }));
  const refused = await ending(log.finish({ ...failed, data: null, text: "", images: [] } as LogAnswer));
  await log.close();
  if (refused !== "rateLimited") throw new Error(`following a refused answer ended as ${refused}`);
  const marked = await clientOf(() => ({ isError: true, structuredContent: OK }));
  const caught = await marked.version().catch((error) => error.answer as LogAnswer);
  const again = await ending(marked.finish(caught));
  await marked.close();
  if (again !== "commandFailed") throw new Error(`following an answer refused for its error mark ended as ${again}`);
  return `the real client ended ${single.length + followed.length + 2} good and bad answers as the proofs say`;
}

async function everyMethodOnTheRealClient(): Promise<string> {
  const seen: Sent[] = [];
  let answer: Record<string, unknown> = OK;
  const log = await clientOf((sent) => {
    seen.push(sent);
    return { isError: answer.ok !== true, structuredContent: answer };
  });
  const methodAt = (path: string) => path.split(".").reduce<unknown>((at, word) => (at as Record<string, unknown>)[word], log) as (input?: object) => Promise<unknown>;
  const input = { account: "someAccount", nested: { list: [1, "two"] } };
  let held = 0;
  for (const tool of Object.keys(METHODS) as ToolName[]) {
    const { path, json, confirm } = METHODS[tool];
    const method = methodAt(path);
    const expect = (what: string, right: boolean) => {
      if (!right) throw new Error(`log.${path}: ${what}`);
    };
    if (confirm) {
      for (const unconfirmed of [undefined, input, { ...input, confirmLive: false }, { ...input, confirmLive: "true" }]) {
        seen.length = 0;
        expect("an unconfirmed call was not refused", (await ending(method(unconfirmed))) === "liveNotConfirmed");
        expect("an unconfirmed call reached the server", seen.length === 0);
      }
      held++;
    }
    const given = confirm ? { ...input, confirmLive: true } : input;
    seen.length = 0;
    answer = OK;
    expect("a good answer was refused", (await ending(method(given))) === "answered");
    expect("it did not send exactly one call", seen.length === 1);
    expect(`it called ${seen[0].name}`, seen[0].name === tool);
    expect("the input changed on the way", JSON.stringify(seen[0].arguments) === JSON.stringify(json ? { json: true, ...given } : given));
    if (json) {
      seen.length = 0;
      await method({ ...given, json: undefined });
      expect("an undefined json hid the one the client adds", seen[0].arguments?.json === true);
      seen.length = 0;
      await method({ ...given, json: false });
      expect("the caller's own json was changed", seen[0].arguments?.json === false);
    }
    answer = { ...OK, exit: 1, ok: false, code: "rateLimited" };
    seen.length = 0;
    expect("a refusal was not reported as one", (await ending(method(given))) === "rateLimited");
    expect("a refused call was sent again", seen.length === 1);
  }
  await log.close();
  return `the real client did the right thing on all ${Object.keys(METHODS).length} methods, and held back all ${held} that need confirming`;
}

const BROKEN: readonly { what: string; from: string; to: string }[] = [
  { what: "a live call goes out unconfirmed", from: "if (row.confirm && !confirmed)", to: "if (row.confirm && confirmed)" },
  { what: "the confirmation is ignored", from: "row.confirm && !confirmed", to: "row.confirm && false" },
  { what: "every call goes to one tool", from: 'tool: row.tool, fields: given }', to: 'tool: "twitterPostLive", fields: given }' },
  { what: "the given fields are dropped", from: '["json", ...given]', to: '["json"]' },
  { what: "json is added for a tool without it", from: 'row.json && !given.includes("json")', to: '!given.includes("json")' },
  { what: "the SDK confirms by itself", from: '["json", ...given]', to: '["confirmLive", ...given]' },
  { what: "an error mark is ignored", from: "outcome.exit === 0 && !outcome.isError", to: "outcome.exit === 0" },
  { what: "a failed exit counts as done", from: "outcome.ok && outcome.exit === 0 &&", to: "outcome.ok &&" },
  { what: "an answer that isn't ok counts as done", from: "outcome.ok && outcome.exit === 0 &&", to: "outcome.exit === 0 &&" },
  { what: "running with no run to follow", from: "outcome.exit === -1 && outcome.hasJob &&", to: "outcome.exit === -1 &&" },
  { what: "the refusal's code is lost", from: '"commandFailed" : outcome.code', to: '"commandFailed" : "commandFailed"' },
  { what: "another run's answer is taken", from: "if (view.id !== id)", to: "if (view.id === id && view.id !== id)" },
  { what: "a cancelled run counts as done", from: 'if (view.status !== "completed")', to: 'if (view.status === "failed")' },
  { what: "a run with no result counts as done", from: "if (!view.hasResult)", to: "if (view.hasResult && !view.hasResult)" },
  { what: "a failed run counts as done", from: 'return { code: result.code, kind: "refused" }', to: 'return { kind: "finished" }' },
  { what: "following stops early", from: 'if (view.status === "running")', to: 'if (view.status === "started")' },
];

const BROKEN_TABLES: readonly { what: string; from: RegExp; to: string }[] = [
  { what: "a live method needs no confirming", from: /(⟨"twitterDmLive", .*?, true, )true⟩/, to: "$1false⟩" },
  { what: "two methods call one tool", from: /⟨"twitterDms", /, to: '⟨"twitterPosts", ' },
];

async function brokenTablesFail(): Promise<string> {
  const table = flat(readFileSync(join(root, TABLE), "utf8"));
  for (const broken of BROKEN_TABLES) {
    const folder = mkdtempSync(join(tmpdir(), "logSdkTable"));
    try {
      for (const path of [...readdirSync(root).filter((name) => LAKE_FILE.test(name)), ...PROOF_FOLDERS]) cpSync(join(root, path), join(folder, path), { recursive: true });
      const changed = table.replace(broken.from, broken.to);
      if (changed === table) throw new Error(`"${broken.what}" no longer matches ${TABLE}`);
      writeFileSync(join(folder, TABLE), changed);
      const proof = await run("lake", ["build", "--wfail"], folder);
      if (proof.code === 0) throw new Error(`the proofs still pass when ${broken.what}`);
      if (!/error: src.sdk.client.helpers.methods\.proof\.lean/.test(proof.text)) throw new Error(`"${broken.what}" failed for another reason: ${proof.text.trim()}`);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }
  return `the proofs reject ${BROKEN_TABLES.length} broken tables`;
}

async function brokenVersionsFail(): Promise<string> {
  const source = flat(readFileSync(join(root, SOURCE), "utf8"));
  const waiting = [...BROKEN];
  const worker = async () => {
    const folder = mkdtempSync(join(tmpdir(), "logSdkBroken"));
    try {
      for (const path of [...readdirSync(root).filter((name) => LAKE_FILE.test(name)), ...PROOF_FOLDERS]) cpSync(join(root, path), join(folder, path), { recursive: true });
      for (let broken = waiting.shift(); broken; broken = waiting.shift()) {
        if (source.split(broken.from).length !== 2) throw new Error(`"${broken.what}" no longer matches ${SOURCE}`);
        writeFileSync(join(folder, HELPERS, TRANSLATED), await translate(source.replace(broken.from, broken.to)));
        const types = await run("lake", ["build", "«decisions.types»"], folder);
        if (types.code !== 0) throw new Error(`"${broken.what}" does not even translate: ${types.text.trim()}`);
        const proof = await run("lake", ["build", "--wfail"], folder);
        if (proof.code === 0) throw new Error(`the proofs still pass when ${broken.what}`);
        if (!/error: src.sdk.client.helpers.decisions\.proof\.lean/.test(proof.text)) throw new Error(`"${broken.what}" failed for another reason: ${proof.text.trim()}`);
      }
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  };
  await Promise.all([worker(), worker()]);
  return `the proofs reject all ${BROKEN.length} broken versions`;
}

async function main(): Promise<number> {
  if (!existsSync(LSC)) {
    console.error(`proveSdk: lsc 0.6.19 isn't at ${LSC}. Install it with pdd-kit (pdd-kit tool lemmascript knowledge says how).`);
    return 1;
  }
  let failed = 0;
  const step = async (work: () => Promise<string>) => {
    const from = Date.now();
    await work().then(
      (said) => console.log(`ok   ${said} (${((Date.now() - from) / 1000).toFixed(1)} s)`),
      (error) => {
        failed++;
        console.error(`FAIL ${error.message}`);
      },
    );
  };
  await Promise.all([step(methodsAreTheTools), step(translationIsCurrent), step(leanAccepts), step(everyMethodOnTheRealClient), step(badAnswersOnTheRealClient)]);
  if (!failed) await Promise.all([step(noHiddenAssumptions), step(tableIsTheClients), step(leanAndTypeScriptAgree)]);
  if (!failed) await Promise.all([step(brokenVersionsFail), step(brokenTablesFail)]);
  console.log(failed ? `proveSdk: ${failed} step(s) failed` : "proveSdk: the SDK's actions are proven");
  return failed ? 1 : 0;
}

process.exit(await main());
