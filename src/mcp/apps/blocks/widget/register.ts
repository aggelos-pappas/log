import { registerBlock } from "../../../../../vendor/hermesGenui/web/src/registry.tsx";
import { PEOPLE_GENUI_ENTRY, PERSON_GENUI_ENTRY, REACH_OUT_GENUI_ENTRY, THREAD_GENUI_ENTRY } from "../../report/view/genuiPeople.tsx";
import { PEOPLE_BLOCK, PERSON_BLOCK, REACH_OUT_BLOCK, THREAD_BLOCK } from "../../../../people/cards/types.ts";

let registered = false;

export function registerLogBlocks(): void {
  if (registered) return;
  registered = true;
  registerBlock(PERSON_BLOCK, PERSON_GENUI_ENTRY);
  registerBlock(PEOPLE_BLOCK, PEOPLE_GENUI_ENTRY);
  registerBlock(REACH_OUT_BLOCK, REACH_OUT_GENUI_ENTRY);
  registerBlock(THREAD_BLOCK, THREAD_GENUI_ENTRY);
}
