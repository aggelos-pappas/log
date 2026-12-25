import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { addImport, addToArray, addToInterface, addToObject, addToReturnedObject, arrayHasText, hasImport, interfaceHasMember, objectHasKey, returnedObjectHasKey } from "./helpers/index.ts";
import { consoleEdits } from "./helpers/index.ts";
import { accountIndex, bornGaps, cliIndex, cliTest, messagesYaml, platformDoc, pythonEngine, schemaYaml, sessionClient, sessionIndex, specDoc, specIndex } from "./helpers/index.ts";
import type { NewPlatformOptions, PlannedEdit, PlannedFile, PlatformNames, PlatformPlan } from "./types.ts";
import { NEW_PLATFORM_RULE } from "./types.ts";
import { BORN_WITHOUT } from "./helpers/index.ts";
import { loadPlatformSchema } from "../../platformKit/schema/index.ts";

export const PLATFORM_NAME = /^[a-z][a-zA-Z0-9]*$/;

const FILES = {
  platforms: "src/cli/runner/helpers/platforms.ts",
  runner: "src/cli/runner/index.ts",
  runnerCore: "src/cli/runner/client.ts",
  commandIndex: "src/cli/runner/helpers/commandIndex.ts",
  context: "src/cli/runner/types.ts",
  routes: "src/directApi/engine/client.ts",
  rules: "src/mcp/server/helpers/agentRules.ts",
  guides: "src/mcp/server/helpers/guides.ts",
  extenders: "src/storage/platform/helpers/extenders.ts",
  sessionShapes: "src/platformKit/signIn/helpers/sessionShapes.ts",
  platformWords: "src/surface/scorecard/helpers/platformWords.ts",
  gaps: "src/platformKit/firstClass/helpers/gaps.ts",
} as const;

export function namesOf(options: NewPlatformOptions): PlatformNames {
  const name = options.name;
  const pascal = name[0].toUpperCase() + name.slice(1);
  const constant = name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase();
  const library = options.library?.replace(/\\/g, "/").replace(/\/$/, "") || null;
  const hosts = options.hosts?.length ? options.hosts.map((h) => h.trim().toLowerCase().replace(/^\./, "")).filter(Boolean) : [`${name.toLowerCase()}.com`];
  return {
    name,
    pascal,
    constant,
    label: options.label?.trim() || pascal,
    accountPlatform: options.accountPlatform?.trim() || name.toUpperCase(),
    library,
    libraryText: library ? library.split("/").pop()! : "no client vendored yet",
    sessionCookies: options.sessionCookies ?? [],
    cookieDomain: options.cookieDomain?.trim() || `.${hosts[0]}`,
    seam: `direct${pascal}`,
    sessionKey: `${name}Session`,
    hosts,
    home: options.home?.trim() || `https://www.${hosts[0]}/`,
    proxy: options.noProxy ? "none" : "required",
    browser: !options.noBrowser,
  };
}

function read(root: string, path: string): string {
  return readFileSync(join(root, path), "utf8");
}

export function tregCommitOf(): string {
  return loadPlatformSchema("twitter").treg.commit;
}

export function planNewPlatform(root: string, options: NewPlatformOptions): PlatformPlan {
  if (!PLATFORM_NAME.test(options.name)) throw new Error(`${options.name} isn't a platform name: camelCase, starting with a lowercase letter (rule 1)`);
  const n = namesOf(options);
  const platformsSource = read(root, FILES.platforms);
  if (arrayHasText(platformsSource, "PLATFORMS", `"${n.name}"`)) throw new Error(`${n.name} is already a platform`);
  if (n.library && !existsSync(join(root, n.library))) throw new Error(`--library ${n.library} doesn't exist: vendor the client there first, or leave it out`);
  if (!/^https:\/\//.test(n.home) || !n.hosts.some((h) => new URL(n.home).hostname === h || new URL(n.home).hostname.endsWith(`.${h}`))) throw new Error(`--home ${n.home} must be a https URL on one of its hosts (${n.hosts.join(", ")})`);
  const files: PlannedFile[] = [
    { path: `src/${n.name}/account/session/client.ts`, content: sessionClient(n) },
    { path: `src/${n.name}/account/session/index.ts`, content: sessionIndex() },
    { path: `src/${n.name}/account/index.ts`, content: accountIndex() },
    { path: `src/${n.name}/schema.yaml`, content: schemaYaml(n, tregCommitOf()) },
    { path: `src/${n.name}/messages.yaml`, content: messagesYaml(n) },
    { path: `src/cli/${n.name}/index.ts`, content: cliIndex(n) },
    { path: `src/cli/${n.name}/${n.name}.test.ts`, content: cliTest(n) },
    { path: `python/${n.name}Api/__init__.py`, content: "" },
    { path: `python/${n.name}Api/engine.py`, content: pythonEngine(n) },
    { path: `docs/platforms/${n.name}/README.md`, content: platformDoc(n) },
    { path: `docs/specs/${n.name}.md`, content: specDoc(n) },
    { path: `src/specs/${n.name}/index.ts`, content: specIndex(n) },
  ];
  for (const file of files) if (existsSync(join(root, file.path))) throw new Error(`${file.path} already exists: nothing is overwritten`);
  const contextType = `import("../../platformKit/session/index.ts")`;
  const indexEntry = `{ name: "session", platform: "${n.name}", module: "src/cli/${n.name}/index.ts", exportName: "${n.name}SessionCommand" }`;
  const edits: PlannedEdit[] = [
    { path: FILES.platforms, what: `PLATFORMS gains "${n.name}"`, apply: (s) => addToArray(s, "PLATFORMS", `"${n.name}"`), landed: (s) => arrayHasText(s, "PLATFORMS", `"${n.name}"`) },
    { path: FILES.platforms, what: `PLATFORM_LABELS gains ${n.name}: "${n.label}"`, apply: (s) => addToObject(s, "PLATFORM_LABELS", n.name, JSON.stringify(n.label)), landed: (s) => objectHasKey(s, "PLATFORM_LABELS", n.name) },
    { path: FILES.platforms, what: `PLATFORM_SITES gains ${n.name} (${n.hosts.join(", ")}, proxy ${n.proxy}, ${n.browser ? "the account's browser" : "no browser"})`, apply: (s) => addToObject(s, "PLATFORM_SITES", n.name, `{ accountPlatform: ${JSON.stringify(n.accountPlatform)}, domain: ${JSON.stringify(n.cookieDomain)}, hosts: [${n.hosts.map((h) => JSON.stringify(h)).join(", ")}], home: ${JSON.stringify(n.home)}, proxy: ${JSON.stringify(n.proxy)}, browser: ${n.browser} }`), landed: (s) => objectHasKey(s, "PLATFORM_SITES", n.name) },
    { path: FILES.runner, what: `imports ${n.name}SessionCommand`, apply: (s) => addImport(s, `../${n.name}/index.ts`, `${n.name}SessionCommand`), landed: (s) => hasImport(s, `../${n.name}/index.ts`, `${n.name}SessionCommand`) },
    { path: FILES.runnerCore, what: `imports run${n.pascal}Engine`, apply: (s) => addImport(s, `../../${n.name}/account/session/index.ts`, `run${n.pascal}Engine`), landed: (s) => hasImport(s, `../../${n.name}/account/session/index.ts`, `run${n.pascal}Engine`) },
    { path: FILES.runnerCore, what: `imports run${n.pascal}EngineLive, for its live watch`, apply: (s) => addImport(s, `../../${n.name}/account/session/index.ts`, `run${n.pascal}EngineLive`), landed: (s) => hasImport(s, `../../${n.name}/account/session/index.ts`, `run${n.pascal}EngineLive`) },
    { path: FILES.runner, what: `COMMANDS gains ${n.name}SessionCommand`, apply: (s) => addToArray(s, "COMMANDS", `${n.name}SessionCommand`), landed: (s) => arrayHasText(s, "COMMANDS", `${n.name}SessionCommand`) },
    { path: FILES.runnerCore, what: `createContext wires context.${n.seam}`, apply: (s) => addToReturnedObject(s, "createContext", n.seam, `overrides.${n.seam} ?? run${n.pascal}Engine`), landed: (s) => returnedObjectHasKey(s, "createContext", n.seam) },
    { path: FILES.runnerCore, what: `createContext wires context.${n.seam}Live`, apply: (s) => addToReturnedObject(s, "createContext", `${n.seam}Live`, `overrides.${n.seam}Live ?? run${n.pascal}EngineLive`), landed: (s) => returnedObjectHasKey(s, "createContext", `${n.seam}Live`) },
    { path: FILES.commandIndex, what: `COMMAND_INDEX gains ${n.name} session, loaded only when run`, apply: (s) => addToArray(s, "COMMAND_INDEX", indexEntry), landed: (s) => arrayHasText(s, "COMMAND_INDEX", indexEntry) },
    { path: FILES.context, what: `CommandContext gains ${n.seam}`, apply: (s) => addToInterface(s, "CommandContext", n.seam, `${n.seam}?: (account: ${contextType}.PlatformAccount, spec: ${contextType}.PlatformEngineSpec) => ${contextType}.PlatformEngineRun;`), landed: (s) => interfaceHasMember(s, "CommandContext", n.seam) },
    { path: FILES.context, what: `CommandContext gains ${n.seam}Live`, apply: (s) => addToInterface(s, "CommandContext", `${n.seam}Live`, `${n.seam}Live?: (account: ${contextType}.PlatformAccount, spec: ${contextType}.PlatformEngineSpec, onLive: (event: Record<string, unknown>) => void) => Promise<${contextType}.PlatformEngineRun>;`), landed: (s) => interfaceHasMember(s, "CommandContext", `${n.seam}Live`) },
    { path: FILES.routes, what: `DIRECT_ROUTES gains ${n.sessionKey}`, apply: (s) => addToObject(s, "DIRECT_ROUTES", n.sessionKey, `{ platform: '${n.name}', library: '${n.libraryText}', only: true, surface: 'account', method: 'ping', when: 'session check', seam: '${n.seam}' }`), landed: (s) => objectHasKey(s, "DIRECT_ROUTES", n.sessionKey) },
    { path: FILES.rules, what: `COMMAND_RULES gains ${n.sessionKey}`, apply: (s) => addToObject(s, "SOURCE_COMMAND_RULES", n.sessionKey, `[13, 63, 64, 73, ${NEW_PLATFORM_RULE}]`), landed: (s) => objectHasKey(s, "SOURCE_COMMAND_RULES", n.sessionKey) },
    { path: FILES.extenders, what: `EXTENDERS gains ${n.name}, writing its events into the shared tables (#97)`, apply: (s) => addToObject(s, "EXTENDERS", n.name, `makeExtender({ platform: '${n.name}', chatKind: () => 'dm' })`), landed: (s) => objectHasKey(s, "EXTENDERS", n.name) },
    { path: FILES.sessionShapes, what: `imports ${n.constant}_PLATFORM`, apply: (s) => addImport(s, `../../../${n.name}/account/session/client.ts`, `${n.constant}_PLATFORM`), landed: (s) => hasImport(s, `../../../${n.name}/account/session/client.ts`, `${n.constant}_PLATFORM`) },
    { path: FILES.sessionShapes, what: `BROWSER_SESSION_NEEDS gains ${n.name}, so a sign-in in its browser is saved`, apply: (s) => addToObject(s, "BROWSER_SESSION_NEEDS", n.name, `${n.constant}_PLATFORM`), landed: (s) => objectHasKey(s, "BROWSER_SESSION_NEEDS", n.name) },
    { path: FILES.platformWords, what: `WORDS gains ${n.name}`, apply: (s) => addToObject(s, "WORDS", n.name, `[/\\b${n.name.toLowerCase()}\\b/i]`), landed: (s) => objectHasKey(s, "WORDS", n.name) },
    { path: FILES.guides, what: `GUIDE_TOPICS gains ${n.name}`, apply: (s) => addToObject(s, "GUIDE_TOPICS", n.name, `{ about: ${JSON.stringify(`A ${n.label} account's session`)}, commands: ["${n.name}:session"], skills: [] }`), landed: (s) => objectHasKey(s, "GUIDE_TOPICS", n.name) },
  ];
  edits.push({ path: FILES.gaps, what: `FIRST_CLASS_GAPS gains ${n.name}, every piece it still lacks listed from its first commit`, apply: (s) => addToObject(s, "FIRST_CLASS_GAPS", n.name, bornGaps()), landed: (s) => objectHasKey(s, "FIRST_CLASS_GAPS", n.name) });
  edits.push(...consoleEdits(root, n));
  const notes: string[] = [`${n.label} starts with ${BORN_WITHOUT.length} pieces missing, each listed in docs/platforms/firstClass.md after bun run docs:build with what it causes and how to build it. Take each one out of FIRST_CLASS_GAPS as it is built.`];
  if (!n.library) notes.push(`No client is vendored: python/${n.name}Api/engine.py answers engineNotBuilt until one is (--library vendor/<folder>).`);
  notes.push(`src/${n.name}/schema.yaml lists its session check only: add each new tool to its actions, and when treg has the platform, name it in TREG_PLATFORM_NAMES (src/platformKit/schema/types.ts) and run bun scripts/schema/fromTreg.ts.`);
  notes.push(`src/${n.name}/messages.yaml says no messages are read yet. Before its messages are read, list every type ${n.label} has there, each with a made-up example and the kind it is drawn as, and write its reader in python/platformKit/content: check:messageTypes fails every commit until they agree.`);
  return { names: n, files, edits, notes };
}

export function applyPlan(root: string, plan: Pick<PlatformPlan, "files" | "edits">): string[] {
  const sources = new Map<string, string>();
  for (const edit of plan.edits) sources.set(edit.path, sources.get(edit.path) ?? read(root, edit.path));
  for (const edit of plan.edits) sources.set(edit.path, edit.apply(sources.get(edit.path)!));
  const missed = plan.edits.filter((edit) => !edit.landed(sources.get(edit.path)!));
  if (missed.length) throw new Error(`the syntax tree didn't take: ${missed.map((e) => `${e.path}: ${e.what}`).join("; ")}`);
  for (const file of plan.files) {
    mkdirSync(dirname(join(root, file.path)), { recursive: true });
    writeFileSync(join(root, file.path), file.content, "utf8");
  }
  for (const [path, source] of sources) writeFileSync(join(root, path), source, "utf8");
  return [...plan.files.map((f) => `wrote ${f.path}`), ...plan.edits.map((e) => `${e.path}: ${e.what}`)];
}
