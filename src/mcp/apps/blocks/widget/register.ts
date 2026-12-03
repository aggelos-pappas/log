import { registerBlock } from "../../../../../vendor/hermesGenui/web/src/registry.tsx";
import { MAP_BLOCK } from "../../../../relate/map/types.ts";
import { MACHINE_BLOCK } from "../../../../relate/machine/types.ts";
import { MACHINE_GENUI_ENTRY } from "../../report/view/genuiMachine.tsx";
import { NETWORK_MAP_GENUI_ENTRY } from "../../report/view/genuiNetwork.tsx";

let registered = false;

export function registerLogBlocks(): void {
  if (registered) return;
  registered = true;
  registerBlock(MACHINE_BLOCK, MACHINE_GENUI_ENTRY);
  registerBlock(MAP_BLOCK, NETWORK_MAP_GENUI_ENTRY);
}
