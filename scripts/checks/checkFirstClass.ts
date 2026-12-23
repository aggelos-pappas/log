import { join } from "node:path";
import { PLATFORMS } from "../../src/cli/runner/helpers/platforms.ts";
import { firstClassProblems } from "../../src/platformKit/firstClass/index.ts";

const problems = firstClassProblems(join(import.meta.dir, "..", ".."));

if (problems.length) {
  console.error(`firstClass: a platform lacks something nobody has written down, or the list is out of date (docs/platforms/firstClass.md):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`firstClass: ${PLATFORMS.length} platforms measured, and every piece each one lacks is listed with its reason.`);
