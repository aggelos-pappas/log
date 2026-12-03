import type { ZodType } from "zod";
import type { Trail } from "../../../../../vendor/hermesGenui/web/src/core/fields.ts";
import type { ExtraBlockEntry } from "../../../../../vendor/hermesGenui/web/src/registry.tsx";
import { peopleBlock, personBlock, reachOutBlock, threadBlock } from "../../../../people/cards/schema.ts";
import { PEOPLE_BLOCK, PERSON_BLOCK, REACH_OUT_BLOCK, THREAD_BLOCK } from "../../../../people/cards/types.ts";
import type { PeopleBlock, PersonBlock, ReachOutBlock, ThreadBlock } from "../../../../people/cards/types.ts";
import { PeopleList, PersonCard, ReachOut, Thread } from "./peopleCards.tsx";

function readWith<T>(schema: ZodType, type: string, raw: unknown, here: Trail): T | null {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data as T;
  const issue = parsed.error.issues[0];
  return here.drop(`${type} ${issue?.path.join(".") ?? ""}: ${issue?.message ?? "unreadable"}`);
}

export const PERSON_GENUI_ENTRY: ExtraBlockEntry = {
  read: (raw, here) => readWith<PersonBlock>(personBlock, PERSON_BLOCK, raw, here),
  Component: ({ block }: { block: PersonBlock }) => <PersonCard block={block} />,
};

export const PEOPLE_GENUI_ENTRY: ExtraBlockEntry = {
  read: (raw, here) => readWith<PeopleBlock>(peopleBlock, PEOPLE_BLOCK, raw, here),
  Component: ({ block }: { block: PeopleBlock }) => <PeopleList block={block} />,
};

export const REACH_OUT_GENUI_ENTRY: ExtraBlockEntry = {
  read: (raw, here) => readWith<ReachOutBlock>(reachOutBlock, REACH_OUT_BLOCK, raw, here),
  Component: ({ block }: { block: ReachOutBlock }) => <ReachOut block={block} />,
};

export const THREAD_GENUI_ENTRY: ExtraBlockEntry = {
  read: (raw, here) => readWith<ThreadBlock>(threadBlock, THREAD_BLOCK, raw, here),
  Component: ({ block }: { block: ThreadBlock }) => <Thread block={block} />,
};
