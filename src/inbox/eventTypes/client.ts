import { DERIVED_EVENT_TYPES } from "../../storage/platform/types";
import { INTERNAL_TYPES, KNOWN_TYPES } from "../store/types";
import { DOER_TEXT, EVENT_TYPES, UNRECOGNISED_LABEL } from "./types";
import type { EventTypeDoc } from "./types";

export function recordedEventTypes(): string[] {
  return [...new Set([...Object.values(KNOWN_TYPES).flat(), ...INTERNAL_TYPES, ...DERIVED_EVENT_TYPES])].sort();
}

export function eventTypeOf(type: string, platform: string): EventTypeDoc {
  const doc = EVENT_TYPES[type];
  if (doc) return doc;
  return { label: UNRECOGNISED_LABEL, by: "them", about: `${platform} sent "${type}", which log doesn't recognise yet; its raw payload is kept for analysis.` };
}

export function eventTypeProblems(): string[] {
  const recorded = recordedEventTypes();
  const missing = recorded.filter((type) => !EVENT_TYPES[type]?.label || !EVENT_TYPES[type]?.about);
  const stale = Object.keys(EVENT_TYPES).filter((type) => !recorded.includes(type));
  return [
    ...missing.map((type) => `event type ${type} is recorded but has no name or description in EVENT_TYPES (src/inbox/eventTypes/types.ts)`),
    ...stale.map((type) => `EVENT_TYPES names ${type}, but no list in KNOWN_TYPES, INTERNAL_TYPES or DERIVED_EVENT_TYPES records it`),
  ];
}

export function eventTypesMarkdown(): string {
  const platforms = (type: string) => Object.entries(KNOWN_TYPES).filter(([, types]) => types.includes(type)).map(([platform]) => platform);
  const source = (type: string) => (INTERNAL_TYPES.includes(type) ? "log, internal" : DERIVED_EVENT_TYPES.includes(type) ? "log, from other events" : platforms(type).join(", "));
  const rows = recordedEventTypes().map((type) => `| \`${type}\` | ${EVENT_TYPES[type].label} | ${source(type)} | ${DOER_TEXT[EVENT_TYPES[type].by]} | ${EVENT_TYPES[type].about} |`);
  return [
    "# Event types",
    "",
    "Every type the workspace event journal (the `events` table in log.db) records, with the name and meaning the console's Events page shows.",
    "Written by `bun run docs:build` from `EVENT_TYPES` in `src/inbox/eventTypes/types.ts`; `bun run check:docs` fails when a recorded type has no name or description. Not edited by hand.",
    "",
    `A platform event log doesn't recognise yet is stored with its raw payload and shows on Events as "${UNRECOGNISED_LABEL}", with its raw type, so it can be looked into and named here.`,
    "",
    "Done by says who did what the event records. For your own account's messages and X activity, Events tells the two apart per event: log when log's own record of what it sent (the `partSent` and `logWrite` actions) holds that message or post, and you by hand otherwise.",
    "",
    "| Type | Name | Recorded from | Done by | What it means |",
    "|---|---|---|---|---|",
    ...rows,
    "",
    "## Related",
    "",
    "- Up: [How log works](howItWorks.md) · [log's README](../README.md)",
    "- Across: [The live inbox](liveInbox.md) · [Pipeline labels: who and where](pipelineLabels.md)",
    "",
  ].join("\n");
}
