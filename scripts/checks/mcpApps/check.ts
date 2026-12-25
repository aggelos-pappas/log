import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import type { JsonSchemaType } from "@modelcontextprotocol/sdk/validation";
import { appCsp } from "../../../src/mcp/apps/report/view/appBridge.ts";
import { buildGraph } from "../../../src/relate/graph/index.ts";
import { stopGraphOwner } from "../../../src/relate/owner/client.ts";
import { MACHINE_NOW, seedMachineWorld } from "../../../src/relate/machine/fixtures/machineWorld.ts";
import { openDatabase } from "../../../src/storage/schema/index.ts";
import { Chrome, freePort, type Tab } from "./render.ts";
import { HOST_STATE, INSPECT, mcpAppsPage, type Drawn } from "./hostPage.ts";
import { filmMorph } from "./film.ts";
import { biggerThenBack, foldBack, pressOpen, smallCard, smallTrouble } from "./smallCard.ts";
import { startHosted, type Hosted } from "./hosted.ts";
import { CONDENSED_MOST_HEIGHT } from "../../../src/mcp/apps/widgetKit/condensed/types.ts";
import { HERMES_STATE, PLUGIN_HOST, hermesPage } from "./hermesPage.ts";

const root = join(import.meta.dir, "..", "..", "..");
const shots = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? join(process.env.LOCALAPPDATA ?? ".", "logMcpAppsShots");
const UI_EXTENSION = "io.modelcontextprotocol/ui";
const APP_MIME = "text/html;profile=mcp-app";
const UI = { extensions: { [UI_EXTENSION]: { mimeTypes: [APP_MIME] } } };
const TEXT_HOST = ["no", "ui", "host"].join(" ");
const ACCOUNT = "benchAccount";

interface Case {
  name: string;
  tool: string;
  args: Record<string, unknown>;
  uri: string;
  view: boolean;
  refusal?: true;
  unknown?: true;
  brief?: true;
  result?: Record<string, unknown>;
  stubs?: Record<string, Record<string, unknown>>;
}

const madeUpPage = readFileSync(join(import.meta.dir, "madeUpSignIn.jpg")).toString("base64");
const signingIn = { account: ACCOUNT, platform: "linkedin", browser: null, phase: "signInRequired", needsHuman: true, generation: "madeUp", revision: "1", pageState: "loginForm", address: "https://example.com/login", width: 800, height: 500, canInteract: true, signIn: "open", location: "local", streamKind: "frames" };
const yours = { ...signingIn, phase: "ready", needsHuman: false, pageState: "unknown", address: "https://example.com/feed", signIn: null, ownerDriven: true };
const watched = { ...yours, ownerDriven: false, canInteract: false };
const answered = (structuredContent: Record<string, unknown>): Record<string, unknown> => ({ content: [{ type: "text", text: "Made up for the check" }], structuredContent });

const packed = (answer: unknown): Record<string, unknown> => answered({ gz: gzipSync(Buffer.from(JSON.stringify(answer))).toString("base64") });
const liveStubs = (browser: typeof signingIn): Record<string, Record<string, unknown>> => ({
  "showAroundRead /start": packed({ start: { connect: { platform: "linkedin", account: ACCOUNT } } }),
  "showAroundRead /api/connect": packed({ platform: "linkedin", label: "LinkedIn", account: ACCOUNT, accounts: [], standing: browser.signIn ? "signedOut" : "signedIn", step: null, said: null, browser }),
  browserViewFrame: answered({ data: madeUpPage, revision: "1", seq: 1, view: browser }),
  browserViewStream: answered({ stream: null }),
});

const signedOut = {
  "showAroundRead /start": packed({ start: { connect: { platform: "linkedin", account: ACCOUNT } } }),
  "showAroundRead /api/connect": packed({ platform: "linkedin", label: "LinkedIn", account: ACCOUNT, accounts: [], standing: "signedOut", step: null, said: null, browser: null }),
  "showAroundRead /api/connect/open": packed({ going: true }),
};

const EVERY_CASE: Case[] = [
  { name: "report", view: true, tool: "report", args: { title: "Who messaged me", subtitle: "Last 30 days", blocks: [{ type: "stat", items: [{ label: "Messages in", value: 120 }, { label: "People", value: 3 }] }, { type: "barChart", title: "Messages by person", unit: "msgs", data: [{ label: "linus_k", value: 64 }, { label: "grace_ships", value: 41 }] }] }, uri: "ui://log/around" },
  { name: "mapRelationships", view: true, tool: "logMap", args: { from: "relationships", person: "ivy_ops" }, uri: "ui://log/around" },
  { name: "mapRoom", view: true, tool: "logMap", args: { from: "relationships", room: "Agent Builders" }, uri: "ui://log/around" },
  { name: "mapCypher", view: true, tool: "logMap", args: { from: "relationships", cypher: "MATCH p = (i:Identity)-[:SAID]->(r:Room) RETURN p LIMIT 5" }, uri: "ui://log/around" },
  { name: "mapCypherWrite", view: true, refusal: true, tool: "logMap", args: { from: "relationships", cypher: "CREATE (n:Identity {key: 'x'}) RETURN n" }, uri: "ui://log/around" },
  { name: "browserMissing", view: true, unknown: true, tool: "browserView", args: { account: ACCOUNT }, uri: "ui://log/browserView" },
  { name: "signInPage", view: true, tool: "browserView", args: { account: ACCOUNT }, uri: "ui://log/browserView", result: answered({ exit: 0, json: signingIn }), stubs: liveStubs(signingIn) },
  { name: "signInAgain", view: true, tool: "browserView", args: { account: ACCOUNT }, uri: "ui://log/browserView", result: answered({ exit: 0, json: { ...signingIn, phase: "browserMissing", generation: null } }), stubs: signedOut },
  { name: "yourBrowser", view: true, tool: "browserView", args: { account: ACCOUNT }, uri: "ui://log/browserView", result: answered({ exit: 0, json: yours }), stubs: liveStubs(yours) },
  { name: "watchedBrowser", view: true, tool: "browserView", args: { account: ACCOUNT }, uri: "ui://log/browserView", result: answered({ exit: 0, json: watched }), stubs: liveStubs(watched) },
  { name: "signIn", view: false, tool: "sessionsSignIn", args: { account: ACCOUNT }, uri: "ui://log/browserView" },
  { name: "reportRefused", view: true, refusal: true, tool: "report", args: { title: "Nothing", blocks: [{ type: "nothing" }] }, uri: "ui://log/around" },
  { name: "blocks", view: true, tool: "showBlocks", args: { title: "Launch week", subtitle: "GenUI blocks in an MCP Apps host", blocks: [{ type: "kpis", items: [{ label: "Replies", value: 12 }, { label: "Calls booked", value: 3 }] }, { type: "checklist", title: "Before Friday", items: [{ text: "Record the demo" }, { text: "Post the thread" }] }, { type: "timeline", events: [{ time: "Mon", title: "Draft" }, { time: "Wed", title: "Record" }, { time: "Fri", title: "Ship" }] }, { type: "table", columns: ["Who", "Status"], rows: [["linus_k", "replied"], ["grace_ships", "waiting"]] }, { type: "callout", tone: "tip", text: "Reply to the two waiting before the demo." }] }, uri: "ui://log/blocks" },
  { name: "overview", view: true, tool: "logOverview", args: {}, uri: "ui://log/blocks" },
  { name: "blocksRefused", view: true, refusal: true, tool: "showBlocks", args: { blocks: [{ type: "nothing" }] }, uri: "ui://log/blocks" },
  { name: "logMap", view: true, tool: "logMap", args: { grouping: "people" }, uri: "ui://log/around" },
  { name: "ownView", view: true, tool: "showView", args: { title: "Who to answer", subtitle: "A view written in code", code: `import { Card, Page, Stat, Table } from "log";\nexport default function App({ title, subtitle }) { return <Page title={title} subtitle={subtitle}><Card><Stat label="Waiting" value="2" /></Card><Card title="People" pad={false}><Table rows={[{ who: "linus_k", said: "Can you look at the demo?" }, { who: "grace_ships", said: "Is Friday still on?" }]} columns={[{ key: "who", title: "Who" }, { key: "said", title: "Said" }]} /></Card></Page>; }` }, uri: "ui://log/report" },
  { name: "chat", view: true, tool: "showAround", args: { chat: "" }, uri: "ui://log/around" },
  { name: "notification", view: true, tool: "showAround", args: { platform: "twitter", notification: "mention" }, uri: "ui://log/around" },
  { name: "theMap", view: true, brief: true, tool: "showAround", args: { map: true }, uri: "ui://log/around" },
  { name: "apps", view: true, brief: true, tool: "showAround", args: {}, uri: "ui://log/around" },
  { name: "around", view: true, tool: "showAround", args: { person: "ivy_ops" }, uri: "ui://log/around" },
  { name: "connect", view: true, tool: "showAround", args: { platform: "linkedin", connect: true }, uri: "ui://log/around" },
  { name: "manyCards", view: true, tool: "showCards", args: { title: "Two things to settle", cards: [{ family: "ask", head: { title: "When do we ship?" }, parts: [{ kind: "text", markdown: "The demo is **ready**. Pick a day." }], buttons: [{ label: "Friday" }, { label: "Monday" }] }, { family: "ask", head: { title: "Who posts it?" }, parts: [{ kind: "text", markdown: "Ada wrote the thread." }], buttons: [{ label: "Ada" }, { label: "Me" }] }] }, uri: "ui://log/around" },
  { name: "cards", view: true, tool: "showCards", args: { cards: [{ family: "ask", head: { title: "Which one?", lead: { kind: "glyph", glyph: "ai" } }, parts: [{ kind: "text", markdown: "Pick one." }], buttons: [{ label: "The first" }, { label: "The second" }] }] }, uri: "ui://log/around" },
];

const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",");
const WIDTH = Number(process.argv.find((arg) => arg.startsWith("--width="))?.slice("--width=".length)) || 900;
const CASES = only ? EVERY_CASE.filter((spec) => only.includes(spec.name)) : EVERY_CASE;

const throughHosted = process.argv.includes("--hosted");
const filmed = process.argv.includes("--film");
const servedAt = Number(process.argv.find((arg) => arg.startsWith("--serve="))?.slice("--serve=".length)) || null;
const servedForMs = 600_000;
let hosted: Hosted | null = null;

const REFUSALS = /^(failed: )?[a-z][A-Za-z]+: /;
const problems: string[] = [];
const note = (problem: string) => problems.push(problem);

const env = (db: string): Record<string, string> => {
  const clean = { ...process.env } as Record<string, string | undefined>;
  for (const key of ["LOG_VOXL_URL", "LOG_INSPECT_CURRENT", "LOG_LOCAL_ACCOUNTS", "LOG_USER_ENV", "LOG_ENV_FILES", "LOG_RUNTIME_DIR"]) delete clean[key];
  const home = join(dirname(db), "home");
  return { ...(clean as Record<string, string>), LOG_HOME: home, LOG_TWITTER_STATE: join(home, "twitter"), LOG_PLATFORM_STATE: home, LOG_INBOX_STATE: join(home, "inbox"), LOG_DB: db, LOG_CONTEXT_SERVICE: "off", LOG_INBOX_POLL: "off", LOG_BROWSER_VIEW_LOCATION: throughHosted ? "remote" : "local", LOG_MCP_RELOAD: "off", LOG_MAP_KIT: "off" };
};

async function connect(name: string, capabilities: Record<string, unknown>, db: string): Promise<Client> {
  if (hosted) return hosted.connect(name, capabilities);
  const client = new Client({ name, version: "0.0.0" }, { capabilities: capabilities as never });
  const transport = new StdioClientTransport({ command: process.execPath, args: [join(root, "bin", "logMcp.ts"), "--child"], cwd: root, env: env(db) as never, stderr: "pipe", windowsHide: true });
  await client.connect(transport);
  return client;
}

const validator = new AjvJsonSchemaValidator();

interface Answer {
  result: Record<string, unknown>;
  text: string;
  isError: boolean;
}

async function answerOf(client: Client, spec: Case): Promise<Answer> {
  const result = (await client.callTool({ name: spec.tool, arguments: spec.args })) as Record<string, unknown>;
  const text = ((result.content ?? []) as { text?: string }[]).map((part) => part.text ?? "").join("\n");
  return { result, text, isError: result.isError === true };
}

function checkSchema(listed: Map<string, { outputSchema?: unknown }>, spec: Case, answer: Answer): void {
  const schema = listed.get(spec.tool)?.outputSchema as JsonSchemaType | undefined;
  if (!schema) {
    if (!throughHosted) note(`${spec.name}: ${spec.tool} lists no outputSchema`);
    return;
  }
  if (answer.isError && !REFUSALS.test(answer.text)) {
    note(`${spec.name}: ${spec.tool} answered isError: ${answer.text.slice(0, 200)}`);
    return;
  }
  if (answer.isError) return;
  const verdict = validator.getValidator(schema)(answer.result.structuredContent);
  if (verdict.valid === false) note(`${spec.name}: structuredContent does not match the listed outputSchema: ${verdict.errorMessage ?? "invalid"}`);
}

function viewOf(answer: Answer): Record<string, unknown> | null {
  const meta = answer.result._meta as Record<string, unknown> | undefined;
  const view = meta?.["log/view"];
  return view && typeof view === "object" ? (view as Record<string, unknown>) : null;
}

function troubleOf(drawn: Drawn & { fonts?: { family: string; status: string }[] }, theme: "light" | "dark", trouble: { text: string }[], name: string): void {
  for (const family of new Set((drawn.fonts ?? []).map((face) => face.family).filter((each) => drawn.family?.includes(each)))) {
    const statuses = (drawn.fonts ?? []).filter((face) => face.family === family).map((face) => face.status);
    if (statuses.includes("error") || !statuses.includes("loaded")) note(`${name} (${theme}): the ${family} font it draws with did not load`);
  }
  if (!drawn.initialized) note(`${name} (${theme}): the view never finished ui/initialize`);
  if (drawn.textLength < 20) note(`${name} (${theme}): drew almost nothing (${JSON.stringify(drawn.text)})`);
  if (drawn.raw) note(`${name} (${theme}): shows a raw value ${drawn.raw}`);
  if (drawn.scrollers.length) note(`${name} (${theme}): scrolls inside the card (${drawn.scrollers.slice(0, 3).join(", ")})`);
  if (drawn.scrollHeight > drawn.clientHeight + 2) note(`${name} (${theme}): taller than its frame (${drawn.scrollHeight} > ${drawn.clientHeight})`);
  if (drawn.lightness !== null && drawn.lightness < 0.5 !== (theme === "dark")) note(`${name} (${theme}): drawn ${drawn.lightness < 0.5 ? "dark" : "light"} on a ${theme} host`);
  if (drawn.unknown.length) note(`${name} (${theme}): the view sent methods the host does not answer (${drawn.unknown.join(", ")})`);
  for (const entry of trouble.slice(0, 4)) note(`${name} (${theme}): ${entry.text.slice(0, 300)}`);
}

const scratch = mkdtempSync(join(tmpdir(), "logMcpApps"));

async function main(): Promise<void> {
  mkdirSync(shots, { recursive: true });
  const db = join(scratch, "log.db");
  const handle = openDatabase(db);
  seedMachineWorld(handle);
  const chat = handle.query<{ chatId: string }, []>("SELECT chatId FROM messages GROUP BY chatId ORDER BY COUNT(*) DESC, chatId LIMIT 1").get()?.chatId;
  for (const spec of CASES) if (spec.args.chat === "") spec.args.chat = chat;
  buildGraph(db, new Date(MACHINE_NOW));

  if (throughHosted) hosted = await startHosted(scratch, env(db));
  const client = await connect("mcpAppsCheck", UI, db);
  const listed = new Map((await client.listTools()).tools.map((tool) => [tool.name, tool]));
  const appToolNames = [...listed.values()].filter((tool) => (tool._meta as { ui?: unknown } | undefined)?.ui).map((tool) => tool.name);
  for (const name of ["report", "showView", "showBlocks", "logOverview", "logMap", "showCards", "showAround", "showAroundRead", "browserView", "sessionsSignIn", "browserViewStream", "browserViewFrame", "browserViewInput", "browserViewDone"]) if (!appToolNames.includes(name)) note(`${name} is not offered as an MCP App tool`);
  for (const tool of listed.values()) {
    const ui = (tool._meta as { ui?: { resourceUri?: string; visibility?: string[] } } | undefined)?.ui;
    if (!ui?.resourceUri) continue;
    if (!ui.visibility && !(tool as { icons?: { src?: string }[] }).icons?.some((icon) => icon.src?.startsWith("data:image/svg+xml;base64,"))) note(`${tool.name}: lists no icon, so the chat app shows a letter for log`);
    if (!ui.resourceUri.startsWith("ui://log/")) note(`${tool.name}: its resource uri is ${ui.resourceUri}`);
  }

  const resources = new Map((await client.listResources()).resources.map((resource) => [resource.uri, resource]));
  for (const [uri, resource] of resources) if (uri.startsWith("ui://")) if (resource.mimeType !== APP_MIME) note(`${uri}: listed with ${resource.mimeType}, not ${APP_MIME}`);
  for (const [name, tool] of listed) {
    const uri = (tool._meta as { ui?: { resourceUri?: string } } | undefined)?.ui?.resourceUri;
    if (uri && !resources.has(uri)) note(`${name}: points at ${uri}, which resources/list does not offer`);
  }

  const rendered = new Map<string, { html: string; csp: { connectDomains: string[]; resourceDomains: string[]; frameDomains?: string[] } }>();
  for (const uri of new Set(CASES.filter((spec) => spec.view).map((spec) => spec.uri))) {
    const offered = resources.has(uri) ? uri : [...resources.keys()].find((each) => each.startsWith(`${uri}/`));
    if (!offered) {
      note(`${uri}: not in resources/list`);
      continue;
    }
    const read = (await client.readResource({ uri: offered })) as { contents: { uri: string; mimeType?: string; text?: string; _meta?: Record<string, unknown> }[] };
    const content = read.contents[0];
    if (!content) {
      note(`${uri}: reads back empty`);
      continue;
    }
    if (content.mimeType !== APP_MIME) note(`${uri}: read with ${content.mimeType}, not ${APP_MIME}`);
    if (!content.text || content.text.length < 200) note(`${uri}: the resource html is ${content.text?.length ?? 0} characters`);
    const ui = (content._meta?.ui ?? {}) as { csp?: { connectDomains?: string[]; resourceDomains?: string[]; frameDomains?: string[] } };
    if (!ui.csp) note(`${uri}: the resource declares no _meta.ui.csp`);
    if (!content.text?.includes("<div id=\"root\">") && !content.text?.includes("id=\"app\"") && !content.text?.includes("id=\"mapCanvas\"")) note(`${uri}: the html has no mount point`);
    rendered.set(uri, { html: content.text ?? "", csp: { connectDomains: ui.csp?.connectDomains ?? [], resourceDomains: ui.csp?.resourceDomains ?? [], frameDomains: ui.csp?.frameDomains ?? [] } });
  }

  const answers = new Map<string, Answer>();
  for (const spec of CASES) {
    const answer = await answerOf(client, spec);
    answers.set(spec.name, answer);
    if (spec.refusal && !answer.isError) note(`${spec.name}: ${spec.tool} drew a view instead of refusing`);
    checkSchema(listed, spec, answer);
    if (spec.view && spec.tool === "report" && !answer.isError && !viewOf(answer)) note(`${spec.name}: _meta contains no log view for the widget to draw`);
  }

  const virtual = (name: string, contents: string) => ({
    name: "mcpAppsShim",
    setup(build: { onResolve: (options: { filter: RegExp }, run: () => { path: string; namespace: string }) => void; onLoad: (options: { filter: RegExp; namespace: string }, run: () => { contents: string; loader: string }) => void }) {
      build.onResolve({ filter: new RegExp(`^${name}$`) }, () => ({ path: name, namespace: "mcpAppsShim" }));
      build.onLoad({ filter: /.*/, namespace: "mcpAppsShim" }, () => ({ contents, loader: "js" }));
    },
  });
  const bundles = new Map<string, Promise<string>>();
  const built = (file: string, source: string, external: string[]): Promise<string> => {
    let answer = bundles.get(file);
    if (!answer) {
      answer = Bun.build({ entrypoints: [file], target: "browser", format: "esm", external, minify: true, define: { "process.env.NODE_ENV": '"production"' }, plugins: [virtual(file, source)] as never }).then(async (output) => {
        if (!output.success || !output.outputs[0]) throw new Error(`mcpApps: could not bundle ${file}: ${output.logs.map((log) => log.message).join("; ")}`);
        return output.outputs[0].text();
      });
      bundles.set(file, answer);
    }
    return answer;
  };
  const named = (namespace: string, module: Record<string, unknown>, skip: Set<string>): string[] =>
    Object.keys(module)
      .filter((key) => key !== "default" && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) && !skip.has(key))
      .map((key) => `export const ${key} = ${namespace}.${key};`);
  const resolved = (namespace: string, probe: string): string => `const ${namespace} = Raw && typeof Raw.${probe} === "function" ? Raw : (Raw.default ?? Raw);`;
  const reactSource = [`import * as Raw from "react";`, resolved("React", "createElement"), "export default React;", ...named("React", (await import("react")) as Record<string, unknown>, new Set())].join("\n");
  const jsxShim = [
    `import React from "react";`,
    "export const Fragment = React.Fragment;",
    "export const jsx = (type, props, key) => React.createElement(type, key === undefined ? (props ?? {}) : { ...props, key });",
    "export const jsxs = jsx;",
    "export default { Fragment, jsx, jsxs };",
    "",
  ].join("\n");
  const domKeys = new Set(Object.keys((await import("react-dom")) as Record<string, unknown>));
  const domSource = [
    `import * as Raw from "react-dom";`,
    `import * as RawClient from "react-dom/client";`,
    resolved("Dom", "createPortal"),
    `const Client = RawClient && typeof RawClient.createRoot === "function" ? RawClient : (RawClient.default ?? RawClient);`,
    "export default Dom;",
    ...named("Dom", (await import("react-dom")) as Record<string, unknown>, new Set()),
    ...named("Client", (await import("react-dom/client")) as Record<string, unknown>, domKeys),
  ].join("\n");
  const pluginSdkShim = ["export const TRANSCRIPT_DIRECTIVE_AREA = \"transcript\";", "export const host = { composer: { send: () => {}, fill: () => {} } };", ""].join("\n");
  const pluginScript = await Bun.file(join(root, "hermesPlugin", "desktop", "plugin.js")).text();

  const port = servedAt ?? freePort();
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    idleTimeout: 120,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/page") {
        const name = url.searchParams.get("case") ?? "";
        const theme = url.searchParams.get("theme") === "dark" ? "dark" : "light";
        const spec = CASES.find((each) => each.name === name);
        const resource = spec ? rendered.get(spec.uri) : undefined;
        if (!spec || !resource) return new Response("missing case", { status: 404 });
        const answer = answers.get(name);
        return new Response(mcpAppsPage({ name, theme, html: resource.html, csp: resource.csp, tool: spec.tool, toolInput: spec.args, result: spec.result ?? ((answer?.result ?? {}) as Record<string, unknown>), width: WIDTH, stubs: spec.stubs }, appCsp(resource.csp)), { headers: { "content-type": "text/html; charset=utf-8" } });
      }
      if (url.pathname === "/hermes/plugin.js") return new Response(pluginScript, { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes/host.js") return new Response(PLUGIN_HOST, { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes/react.js") return new Response(await built("reactShim", reactSource, []), { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes/jsxRuntime.js") return new Response(jsxShim, { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes/reactDom.js") return new Response(await built("domShim", domSource, ["react"]), { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes/pluginSdk.js") return new Response(await built("pluginSdkShim", pluginSdkShim, []), { headers: { "content-type": "text/javascript" } });
      if (url.pathname === "/hermes") {
        const theme = url.searchParams.get("theme") === "dark" ? "dark" : "light";
        return new Response(hermesPage(theme, "aaaaaaaa", []), { headers: { "content-type": "text/html; charset=utf-8" } });
      }
      if (url.pathname === "/call") {
        const body = (await request.json()) as { name?: string; arguments?: Record<string, unknown> };
        if (typeof body.name !== "string") return new Response("missing tool", { status: 400 });
        const result = await client.callTool({ name: body.name, arguments: body.arguments ?? {} });
        return Response.json(result);
      }
      return new Response("not found", { status: 404 });
    },
  });

  if (servedAt) {
    for (const { name } of CASES.filter((each) => each.view)) console.log(`http://127.0.0.1:${port}/page?case=${name}&theme=dark`);
    await Bun.sleep(servedForMs);
    server.stop(true);
    await client.close();
    return;
  }

  const chrome = await Chrome.launch(join(scratch, "chrome"));
  const renders: { name: string; theme: string; file: string; drawn: Drawn; trouble: number }[] = [];
  try {
    const drawAll = async (theme: "light" | "dark", tab: Tab): Promise<void> => {
      await tab.media(theme);
      for (const spec of CASES.filter((each) => each.view)) {
        const told = (said: readonly string[]): void => said.forEach((one) => note(`${spec.name} (${theme}): ${one}`));
        await tab.open(`http://127.0.0.1:${port}/page?case=${encodeURIComponent(spec.name)}&theme=${theme}`);
        await tab.waitWithin("document.body !== null").catch(() => {});
        await tab.waitFor("window.__mcpHost && window.__mcpHost.initialized", 20_000).catch(() => {});
        const small = await smallCard(tab);
        if (filmed) {
          told(await filmMorph(tab, join(shots, `${spec.name}-${theme}`)));
          continue;
        }
        told(smallTrouble(small, spec.refusal === true));
        const drawnAs = async (name: string): Promise<Drawn> => {
          const inner = await tab.within<Omit<Drawn, "height" | "calls" | "unknown" | "initialized" | "ready">>(INSPECT);
          const host = await tab.evaluate<{ initialized: boolean; height: number | null; calls: string[]; callCount: number; unknown: string[] }>(HOST_STATE);
          const drawn: Drawn = { ...inner, ready: inner.textLength > 0, height: host.height, calls: host.calls, unknown: host.unknown, initialized: host.initialized };
          const file = await tab.screenshot(join(shots, `${name}-${theme}.png`), (host.height ?? drawn.scrollHeight) + 48);
          troubleOf(drawn, theme, tab.trouble, name);
          renders.push({ name, theme, file, drawn, trouble: tab.trouble.length });
          tab.trouble.length = 0;
          return drawn;
        };
        await drawnAs(spec.name);
        if (spec.unknown && !small.text.includes(ACCOUNT)) note(`${spec.name} (${theme}): doesn't say which account log has no record of`);
        if (spec.refusal || spec.unknown || small.shut) continue;
        told(await pressOpen(tab));
        await tab.waitWithin(`((document.body.innerText || '') + [...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument?.body?.innerText || ''; } catch { return ''; } }).join('')).trim().length >= ${spec.uri === "ui://log/around" ? 20 : 1} && (!document.getElementById('opening') || document.getElementById('opening').dataset.state === 'landed')`).catch(() => {});
        await Bun.sleep(900);
        await tab.waitWithin("document.documentElement.scrollHeight <= innerHeight + 1", 4000).catch(() => {});
        await drawnAs(`${spec.name}-open`);
        if (spec.name === "report" || spec.name === "signInPage") {
          const other = theme === "light" ? "dark" : "light";
          await tab.evaluate(`window.__setTheme(${JSON.stringify(other)})`);
          await Bun.sleep(700);
          const after = await tab.within<Omit<Drawn, "height" | "calls" | "unknown" | "initialized" | "ready">>(INSPECT);
          if (after.lightness !== null && after.lightness < 0.5 !== (other === "dark")) note(`${spec.name}: stayed ${after.lightness < 0.5 ? "dark" : "light"} when the host switched to ${other}`);
          const switched = await tab.screenshot(join(shots, `${spec.name}-switched-${other}.png`), Math.max(after.scrollHeight + 48, 320));
          renders.push({ name: `${spec.name}-switched`, theme: other, file: switched, drawn: { ...after, ready: true, height: null, calls: [], unknown: [], initialized: true }, trouble: 0 });
          for (const entry of tab.trouble.slice(0, 3)) note(`${spec.name} (switched to ${other}): ${entry.text.slice(0, 240)}`);
          tab.trouble.length = 0;
        }
        const openHeight = (await tab.evaluate<number | null>("window.__mcpHost.height")) ?? 0;
        told(await foldBack(tab, small));
        told(await biggerThenBack(tab, small, openHeight <= CONDENSED_MOST_HEIGHT));
        for (const entry of tab.trouble.slice(0, 3)) note(`${spec.name} (${theme}, closed again): ${entry.text.slice(0, 240)}`);
      }
      if (tab.blanks) console.log(`${theme}: Chrome handed back ${tab.blanks} blank picture(s), each taken again`);
    };
    const tab: Tab = await chrome.tab();
    await Promise.all([drawAll("light", tab), chrome.newWindow(tab).then((second) => drawAll("dark", second))]);
    for (const theme of throughHosted ? [] : (["light", "dark"] as const)) {
      await tab.open(`http://127.0.0.1:${port}/hermes?theme=${theme}`);
      await tab.media(theme);
      await tab.waitFor(`window.__hermes && window.__hermes.rendered`, 20_000).catch(() => {});
      await tab.waitFor("(document.body.innerText || '').trim().length > 0", 20_000).catch(() => {});
      await Bun.sleep(800);
      const state = await tab.evaluate<{ registered: { id: string; name?: string }[]; errors: string[]; rendered: boolean }>(HERMES_STATE);
      const drawn = await tab.evaluate<Omit<Drawn, "height" | "calls" | "unknown" | "initialized" | "ready">>(INSPECT);
      for (const entry of state.errors) note(`hermes plugin (${theme}): ${entry.split("\n")[0]?.slice(0, 240)}`);
      for (const tag of ["blocks", "logViewTag", "logAppTag", "logBrowserTag"]) {
        const seenTag = state.registered.some((entry) => (tag === "blocks" ? entry.name === "blocks" : entry.id === tag));
        if (!seenTag) note(`hermes plugin (${theme}): registers no ${tag}`);
      }
      troubleOf({ ...drawn, ready: drawn.textLength > 0, height: null, calls: [], unknown: [], initialized: true }, theme, tab.trouble, "hermes plugin");
      const height = Math.max(drawn.scrollHeight + 48, 320);
      const file = await tab.screenshot(join(shots, `hermesPlugin-${theme}.png`), height);
      renders.push({ name: "hermesPlugin", theme, file, drawn: { ...drawn, ready: true, height: null, calls: [], unknown: [], initialized: true }, trouble: tab.trouble.length });
      tab.trouble.length = 0;
    }
  } finally {
    chrome.stop();
    server.stop(true);
  }

  const textClient = await connect(TEXT_HOST, {}, db);
  for (const spec of CASES) {
    const answer = await answerOf(textClient, spec);
    if (answer.isError && !REFUSALS.test(answer.text)) note(`${spec.name}: a text-only host got an error: ${answer.text.slice(0, 200)}`);
    if (!spec.brief && answer.text.trim().length < 40) note(`${spec.name}: a text-only host got ${answer.text.trim().length} characters of text`);
    if (!throughHosted && /is shown to the person/i.test(answer.text)) note(`${spec.name}: a text-only host was told the view "is shown", so it has no fallback text`);
  }
  await textClient.close();

  const hermesClient = await connect("hermesAgent", UI, db);
  for (const spec of CASES.filter((each) => !throughHosted && each.view && each.tool === "report" && !each.refusal)) {
    const answer = await answerOf(hermesClient, spec);
    const directive = /::logapp\{tool="report" view="([0-9a-f]{8})"\}/.exec(answer.text);
    if (!directive) note(`hermes with MCP Apps (${spec.name}): the reply carries no ::logapp line, so Hermes Desktop draws nothing`);
    const view = (answer.result.structuredContent as { hermesView?: string } | undefined)?.hermesView;
    if (!view) note(`hermes with MCP Apps (${spec.name}): structuredContent carries no hermesView id`);
    else if (directive && directive[1] !== view) note(`hermes with MCP Apps (${spec.name}): the line names view ${directive[1]} but the answer stored ${view}`);
    if (answer.text.trim().length < 40) note(`hermes with MCP Apps (${spec.name}): ${answer.text.trim().length} characters of text for other chats`);
  }
  await hermesClient.close();
  await client.close();

  for (const render of renders) console.log(`${render.name} ${render.theme}: ${render.drawn.height ?? "no"} px frame, ${render.drawn.textLength} chars, ${render.drawn.frames} nodes, calls ${render.drawn.calls.join(",") || "none"} -> ${render.file}`);
  if (problems.length) {
    console.error(`mcpApps: ${problems.length} problem(s):\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`mcpApps: ${CASES.length} app tools drawn in an MCP Apps host${throughHosted ? " through the hosted service" : ""} and answered as text, light and dark, screenshots in ${shots}`);
}

async function clearUp(): Promise<void> {
  await hosted?.stop();
  const db = join(scratch, "log.db");
  if (existsSync(db)) {
    await stopGraphOwner(db);
    openDatabase(db).close();
  }
  for (let tries = 0; tries < 20 && existsSync(scratch); tries += 1) {
    try {
      rmSync(scratch, { recursive: true, force: true });
    } catch {
      await Bun.sleep(150);
    }
  }
  if (existsSync(scratch)) console.error(`mcpApps: could not remove ${scratch}; something still holds it open`);
}

await main().finally(clearUp);
process.exit(process.exitCode ?? 0);
