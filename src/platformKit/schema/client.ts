import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PLATFORM_LABELS, PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import { BROWSER_SESSION_NEEDS } from "../signIn/helpers/sessionShapes.ts";
import { ACTION_EFFECTS, FACEBOOK_SESSION_COOKIES, FIELD_TYPES, SCHEMA_FILE, TREG_BALANCE, TREG_PLATFORM_NAMES, TREG_REPO } from "./types.ts";
import type { ActionView, PlatformSchema, PlatformSchemaView, ReadView, SchemaErrorCode, SessionNeeds, ThingView } from "./types.ts";

const SOURCE_ROOT = join(import.meta.dir, "..", "..");
const CAMEL = /^[a-z][a-zA-Z0-9]*$/;
const CAPABILITY = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
const COMMIT = /^[0-9a-f]{7,40}$/;

export class SchemaError extends Error {
  constructor(
    readonly code: SchemaErrorCode,
    detail: string,
  ) {
    super(`${code}: ${detail}`);
  }
}

export function schemaPath(platform: Platform, sourceRoot: string = SOURCE_ROOT): string {
  return join(sourceRoot, platform, SCHEMA_FILE);
}

export function sessionNeedsOf(platform: Platform): SessionNeeds {
  if (platform === "facebook") return { cookies: [...FACEBOOK_SESSION_COOKIES], storage: [] };
  const needs = BROWSER_SESSION_NEEDS[platform];
  return { cookies: [...needs.sessionCookies], storage: needs.sessionStorage ? needs.sessionStorage.keys.map((key) => `${needs.sessionStorage!.origin} ${key}`) : [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function extraKeys(value: Record<string, unknown>, allowed: readonly string[], where: string): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map((key) => `${where} has the unknown key ${key}`);
}

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.length > 0);
}

function fieldProblems(fields: unknown, where: string): string[] {
  if (!isRecord(fields)) return [`${where}.fields is not a map of fields`];
  return Object.entries(fields).flatMap(([name, spec]) => {
    const at = `${where}.fields.${name}`;
    if (!CAMEL.test(name)) return [`${at} is not camelCase`];
    if (!isRecord(spec)) return [`${at} is not a field spec`];
    const problems = extraKeys(spec, ["type", "required"], at);
    if (!(FIELD_TYPES as readonly unknown[]).includes(spec.type)) problems.push(`${at}.type is ${String(spec.type)}, not one of ${FIELD_TYPES.join(", ")}`);
    if (spec.required !== undefined && typeof spec.required !== "boolean") problems.push(`${at}.required is not true or false`);
    return problems;
  });
}

function readProblems(capability: string, read: unknown): string[] {
  const where = `treg.reads.${capability}`;
  if (!CAPABILITY.test(capability)) return [`${where} is not a treg capability id`];
  if (!isRecord(read)) return [`${where} is not a map`];
  const problems = extraKeys(read, ["kind", "contract", "thing", "identity", "fields", "fieldsFrom", "providers"], where);
  if (read.kind !== "publicRead") problems.push(`${where}.kind must be publicRead`);
  if (typeof read.contract !== "boolean") problems.push(`${where}.contract must be true or false`);
  if (!isStrings(read.providers) || !read.providers.length) problems.push(`${where}.providers must name at least one provider`);
  if (read.thing !== undefined && (typeof read.thing !== "string" || !CAMEL.test(read.thing))) problems.push(`${where}.thing is not a camelCase name`);
  if (read.contract === false) {
    for (const key of ["identity", "fields", "fieldsFrom"]) if (read[key] !== undefined) problems.push(`${where}.${key} needs a treg contract, and this read has none`);
    return problems;
  }
  const identity = read.identity;
  const names = new Set<string>();
  if (!Array.isArray(identity) || !identity.length || !identity.every((variant) => isStrings(variant) && variant.length > 0)) problems.push(`${where}.identity must list at least one way to name the subject`);
  else for (const name of identity.flat() as string[]) names.add(name);
  problems.push(...fieldProblems(read.fields, where));
  if (isRecord(read.fields)) for (const name of Object.keys(read.fields)) names.add(name);
  for (const name of names) if (!CAMEL.test(name)) problems.push(`${where} names ${name}, which is not camelCase`);
  if (read.fieldsFrom !== undefined) {
    if (!isRecord(read.fieldsFrom)) problems.push(`${where}.fieldsFrom is not a map`);
    else
      for (const [ours, theirs] of Object.entries(read.fieldsFrom)) {
        if (!names.has(ours)) problems.push(`${where}.fieldsFrom.${ours} renames a field this read does not have`);
        if (typeof theirs !== "string" || !theirs) problems.push(`${where}.fieldsFrom.${ours} has no treg name`);
      }
  }
  return problems;
}

export function schemaProblems(raw: unknown, platform: Platform, tools?: ReadonlySet<string>): string[] {
  if (!isRecord(raw)) return ["the file is not a YAML map"];
  const problems = extraKeys(raw, ["platform", "actions", "treg"], "the file");
  if (raw.platform !== platform) problems.push(`platform is ${String(raw.platform)}, but the file is src/${platform}/${SCHEMA_FILE}`);
  if (!Array.isArray(raw.actions)) problems.push("actions is not a list");
  else {
    const seen = new Set<string>();
    raw.actions.forEach((action, index) => {
      const where = `actions[${index}]`;
      if (!isRecord(action)) return void problems.push(`${where} is not a map`);
      problems.push(...extraKeys(action, ["tool", "kind", "effect", "fills"], where));
      if (typeof action.tool !== "string" || !CAMEL.test(action.tool)) return void problems.push(`${where}.tool is not a tool name`);
      if (seen.has(action.tool)) problems.push(`${where}.tool ${action.tool} is listed twice`);
      seen.add(action.tool);
      if (action.kind !== "account") problems.push(`${where}.kind must be account: log's own tools act as a connected account`);
      if (!(ACTION_EFFECTS as readonly unknown[]).includes(action.effect)) problems.push(`${where}.effect is ${String(action.effect)}, not one of ${ACTION_EFFECTS.join(", ")}`);
      if (action.fills !== undefined && (typeof action.fills !== "string" || !CAPABILITY.test(action.fills))) problems.push(`${where}.fills is not a treg capability id`);
      if (tools && !tools.has(action.tool)) problems.push(`${where}.tool ${action.tool} is not a log tool`);
    });
  }
  const treg = raw.treg;
  if (!isRecord(treg)) return [...problems, "treg is not a map"];
  problems.push(...extraKeys(treg, ["repo", "commit", "platform", "reads"], "treg"));
  if (treg.repo !== TREG_REPO) problems.push(`treg.repo must be ${TREG_REPO}`);
  if (typeof treg.commit !== "string" || !COMMIT.test(treg.commit)) problems.push("treg.commit is not a commit id");
  const expected = TREG_PLATFORM_NAMES[platform] ?? null;
  if ((treg.platform ?? null) !== expected) problems.push(`treg.platform must be ${String(expected)}`);
  if (!isRecord(treg.reads)) problems.push("treg.reads is not a map");
  else {
    if (expected === null && Object.keys(treg.reads).length) problems.push("treg.reads must be empty: treg has no such platform");
    for (const [capability, read] of Object.entries(treg.reads)) {
      if (expected !== null && !capability.startsWith(`${expected}.`)) problems.push(`treg.reads.${capability} is not a ${expected} capability`);
      problems.push(...readProblems(capability, read));
    }
  }
  return problems;
}

export function parseSchema(text: string, platform: Platform, tools?: ReadonlySet<string>): PlatformSchema {
  let raw: unknown;
  try {
    raw = Bun.YAML.parse(text);
  } catch (error) {
    throw new SchemaError("schemaInvalid", `src/${platform}/${SCHEMA_FILE} is not YAML: ${error instanceof Error ? error.message : String(error)}`);
  }
  const problems = schemaProblems(raw, platform, tools);
  if (problems.length) throw new SchemaError("schemaInvalid", `src/${platform}/${SCHEMA_FILE}: ${problems.join("; ")}`);
  return raw as PlatformSchema;
}

export function loadPlatformSchema(platform: Platform, sourceRoot: string = SOURCE_ROOT, tools?: ReadonlySet<string>): PlatformSchema {
  const path = schemaPath(platform, sourceRoot);
  if (!existsSync(path)) throw new SchemaError("schemaMissing", `src/${platform}/${SCHEMA_FILE} does not exist`);
  return parseSchema(readFileSync(path, "utf8"), platform, tools);
}

export function loadPlatformSchemas(sourceRoot: string = SOURCE_ROOT, tools?: ReadonlySet<string>): PlatformSchema[] {
  return PLATFORMS.map((platform) => loadPlatformSchema(platform, sourceRoot, tools));
}

export function schemaView(schema: PlatformSchema): PlatformSchemaView {
  const session = sessionNeedsOf(schema.platform);
  const actions: ActionView[] = schema.actions.map((action) => ({ ...action, needs: session }));
  const reads: ReadView[] = Object.entries(schema.treg.reads).map(([capability, read]) => ({ capability, ...read, needs: TREG_BALANCE }));
  return { platform: schema.platform, label: PLATFORM_LABELS[schema.platform], session, treg: { repo: schema.treg.repo, commit: schema.treg.commit, platform: schema.treg.platform ?? null }, actions, reads };
}

export function schemaActionIndex(schemas: readonly PlatformSchema[] = loadPlatformSchemas()): Map<string, { tool: string; platform: Platform; effect: string; fills: string | null }> {
  return new Map(schemas.flatMap((schema) => schema.actions.map((action) => [action.tool, { tool: action.tool, platform: schema.platform, effect: action.effect, fills: action.fills ?? null }] as const)))
}

export function thingsOf(view: PlatformSchemaView): string[] {
  return [...new Set(view.reads.flatMap((read) => (read.thing ? [read.thing] : [])))].sort();
}

export function thingView(view: PlatformSchemaView, thing: string): ThingView {
  const reads = view.reads.filter((read) => read.thing === thing);
  if (!reads.length) throw new SchemaError("schemaThingUnknown", `${view.label} has no ${thing}: its things are ${thingsOf(view).join(", ") || "none"}`);
  return { platform: view.platform, thing, reads };
}
