import { registerBlock } from "../../../../../vendor/hermesGenui/web/src/registry.tsx";
import { MAP_BLOCK } from "../../../../relate/map/types.ts";
import { MACHINE_BLOCK } from "../../../../relate/machine/types.ts";
import { MACHINE_GENUI_ENTRY } from "../../report/view/genuiMachine.tsx";
import { NETWORK_MAP_GENUI_ENTRY } from "../../report/view/genuiNetwork.tsx";
import { PEOPLE_GENUI_ENTRY, PERSON_GENUI_ENTRY, REACH_OUT_GENUI_ENTRY, THREAD_GENUI_ENTRY } from "../../report/view/genuiPeople.tsx";
import { PEOPLE_BLOCK, PERSON_BLOCK, REACH_OUT_BLOCK, THREAD_BLOCK } from "../../../../people/cards/types.ts";

let registered = false;

export function registerLogBlocks(): void {
  if (registered) return;
  registered = true;
  registerBlock(MACHINE_BLOCK, MACHINE_GENUI_ENTRY);
  registerBlock(MAP_BLOCK, NETWORK_MAP_GENUI_ENTRY);
  registerBlock(PERSON_BLOCK, PERSON_GENUI_ENTRY);
  registerBlock(PEOPLE_BLOCK, PEOPLE_GENUI_ENTRY);
  registerBlock(REACH_OUT_BLOCK, REACH_OUT_GENUI_ENTRY);
  registerBlock(THREAD_BLOCK, THREAD_GENUI_ENTRY);
}
