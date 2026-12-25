import { loadPlatformSchema, SchemaError, schemaView, thingsOf, thingView } from "../../platformKit/schema/index.ts";
import type { PlatformSchemaView, ReadView, SessionNeeds } from "../../platformKit/schema/index.ts";
import { loadPlatformMessages, messageLines } from "../../platformKit/messages/index.ts";
import { isPlatform, PLATFORMS } from "../runner/helpers/platforms.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export const PLATFORM_USAGE = [
  "Usage: log platform schema [<platform>] [--thing <name>] [--json]",
  `What log can do and read on a platform, from its src/<platform>/schema.yaml: ${PLATFORMS.join(", ")}.`,
  "An account action is one of log's own tools: it acts as a connected account and needs that account's session cookies. A public read needs no account: it goes through treg and is paid from the treg balance.",
  "For one platform it also lists every type of message it has and the kind a card draws each as, from src/<platform>/messages.yaml.",
  "Without a platform it lists every platform. --thing shows one thing (user, post, video…), on one platform or on every platform that has it, with its fields and the treg providers that return them. Reading it calls nothing and spends nothing.",
].join("\n");

export const PLATFORM_INPUT: CommandInput = {
  forms: [
    {
      words: ["schema"],
      summary: "What log can do and read on a platform: its account actions with the cookies they need, and its public reads through treg with their fields and providers",
      positionals: [{ name: "platform", kind: "enum", values: PLATFORMS, description: "The platform (left out: every platform in one list)" }],
      flags: [{ name: "thing", kind: "string", description: "One thing on the platform (user, post, video…): its fields and where each comes from" }, JSON_FLAG],
    },
  ],
};

export function needsLine(needs: SessionNeeds): string {
  const parts = [...(needs.cookies.length ? [`cookies ${needs.cookies.join(", ")}`] : []), ...(needs.storage.length ? [`page storage ${needs.storage.join(", ")}`] : [])];
  return parts.length ? parts.join(" and ") : "its saved session";
}

function readLines(read: ReadView): string[] {
  const head = `  ${read.capability} (public read, paid from the treg balance${read.providers.length ? `; providers: ${read.providers.join(", ")}` : ""})`;
  if (!read.contract) return [head, "    no fixed shape yet: each provider returns its own"];
  const named = (read.identity ?? []).map((variant) => variant.join(" + ")).join(" | ");
  const fields = Object.entries(read.fields ?? {}).map(([name, field]) => `${name}: ${field.type}${field.required ? " (always)" : ""}`);
  return [head, `    asked by: ${named}`, `    fields: ${fields.join(", ")}`];
}

export function overviewLines(views: readonly PlatformSchemaView[]): string[] {
  return views.map((view) => `  ${view.label.padEnd(10)} ${String(view.actions.length).padStart(3)} account actions (need ${needsLine(view.session)}), ${String(view.reads.length).padStart(3)} public reads${view.reads.length ? ` through treg (things: ${thingsOf(view).join(", ") || "none named"})` : ""}`);
}

export function platformLines(view: PlatformSchemaView): string[] {
  const actions = view.actions.map((action) => `  ${action.tool} (account action, ${action.effect}${action.fills ? `; does treg's ${action.fills}` : ""})`);
  const reads = view.reads.flatMap(readLines);
  return [
    `${view.label}: every account action needs ${needsLine(view.session)}.`,
    `Account actions (${actions.length}):`,
    ...actions,
    view.reads.length ? `Public reads (${view.reads.length}), from treg ${view.treg.commit.slice(0, 7)}:` : "Public reads: none. treg has nothing for this platform, so log's own tools are the only source.",
    ...reads,
  ];
}

export const platformCommand: Command = {
  usage: PLATFORM_USAGE,
  platform: "any",
  name: "platform",
  effect: "read",
  input: PLATFORM_INPUT,
  summary: "What log can do and read on each platform, from its schema.yaml: account actions and the cookies they need, public reads through treg",
  args: "schema [<platform>] [--thing <name>] [--json]",
  async run(_context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(PLATFORM_INPUT));
    if (!parsed.ok) return refuseInput("platform", parsed.error, PLATFORM_USAGE);
    const [what, platform, ...rest] = parsed.positionals;
    if (what !== "schema" || rest.length || (platform !== undefined && !isPlatform(platform))) return refuseInput("platform", `inputInvalid: give schema and, to see one, a platform of ${PLATFORMS.join(", ")}`, PLATFORM_USAGE);
    const thing = typeof parsed.flags["thing"] === "string" ? (parsed.flags["thing"] as string) : undefined;
    const json = parsed.flags["json"] === true;
    try {
      if (!platform) {
        const views = PLATFORMS.map((name) => schemaView(loadPlatformSchema(name)));
        if (thing) {
          const having = views.filter((view) => thingsOf(view).includes(thing)).map((view) => thingView(view, thing));
          if (!having.length) throw new SchemaError("schemaThingUnknown", `no platform has ${thing}: the things are ${[...new Set(views.flatMap(thingsOf))].sort().join(", ")}`);
          if (json) return { code: 0, stdout: JSON.stringify({ thing, platforms: having }, null, 2) };
          return { code: 0, stdout: having.flatMap((one) => [`log platform schema ${one.platform} --thing ${thing}:`, ...one.reads.flatMap(readLines)]).join("\n") };
        }
        if (json) return { code: 0, stdout: JSON.stringify({ platforms: views.map((view) => ({ platform: view.platform, label: view.label, session: view.session, actions: view.actions.length, reads: view.reads.length, things: thingsOf(view) })) }, null, 2) };
        return { code: 0, stdout: ["log platform schema: an account action needs that account's cookies; a public read needs no account and is paid from the treg balance.", ...overviewLines(views)].join("\n") };
      }
      const view = schemaView(loadPlatformSchema(platform));
      if (thing) {
        const one = thingView(view, thing);
        if (json) return { code: 0, stdout: JSON.stringify(one, null, 2) };
        return { code: 0, stdout: [`log platform schema ${platform} --thing ${thing}:`, ...one.reads.flatMap(readLines)].join("\n") };
      }
      const messages = loadPlatformMessages(platform);
      if (json) return { code: 0, stdout: JSON.stringify({ ...view, messages }, null, 2) };
      return { code: 0, stdout: ["log platform schema:", ...platformLines(view), ...messageLines(messages)].join("\n") };
    } catch (error) {
      if (error instanceof SchemaError) return refuseInput("platform", error.message);
      throw error;
    }
  },
};
