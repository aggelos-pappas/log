import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COMMANDS } from "../../src/cli/runner/index.ts";
import { commandKey, PLATFORM_LABELS, PLATFORM_SITES, PLATFORMS } from "../../src/cli/runner/helpers/platforms.ts";
import { DIRECT_ROUTES } from "../../src/directApi/engine/index.ts";
import { COMMAND_RULES } from "../../src/mcp/server/helpers/agentRules.ts";
import { EXTENDERS } from "../../src/storage/platform/helpers/extenders.ts";
import { missingConsolePieces } from "../../src/scaffold/platform/helpers/console.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const problems: string[] = [];
const has = (path: string) => existsSync(join(root, path));

for (const platform of PLATFORMS) if (!PLATFORM_SITES[platform]) problems.push(`${platform}: no PLATFORM_SITES entry (its account platform value, hosts, home, proxy and browser)`);

for (const platform of PLATFORMS) for (const piece of missingConsolePieces(root, platform)) problems.push(`${platform}: the console is missing ${piece.piece} (${piece.where})`);

for (const platform of PLATFORMS.filter((p) => p !== PLATFORMS[0])) {
  if (!PLATFORM_LABELS[platform]) problems.push(`${platform}: no PLATFORM_LABELS entry (src/cli/runner/helpers/platforms.ts)`);
  if (!has(`src/${platform}`)) problems.push(`${platform}: no src/${platform} (rule 64)`);
  if (!has(`src/cli/${platform}/index.ts`)) problems.push(`${platform}: no src/cli/${platform}/index.ts`);
  if (!EXTENDERS[platform]) problems.push(`${platform}: no extender in EXTENDERS (src/storage/platform/helpers/extenders.ts), so its events and reads don't reach the shared tables (#97)`);
  if (!has(`python/${platform}Api/engine.py`)) problems.push(`${platform}: no python/${platform}Api/engine.py`);
  else {
    const engine = readFileSync(join(root, `python/${platform}Api/engine.py`), "utf8");
    const keepsMedia = /^from platformKit import (?:\w+(?: as \w+)?, )*media\b/m.test(engine) && /"(attachments|media)"/.test(engine);
    if (/"messages"/.test(engine) && !keepsMedia) problems.push(`${platform}: python/${platform}Api/engine.py answers with messages but drops their attachments: keep each message's attachments and mark audio with python/platformKit/media.py (rule 126)`);
  }
  if (!has(`docs/platforms/${platform}/README.md`) && !has(`docs/${platform}Platform.md`)) problems.push(`${platform}: no docs/platforms/${platform}/README.md`);
  const commands = COMMANDS.filter((c) => c.platform === platform);
  if (!commands.length) problems.push(`${platform}: no command in COMMANDS has platform ${platform}`);
  if (!commands.some((c) => c.name === "session")) problems.push(`${platform}: no log ${platform} session check`);
  if (!DIRECT_ROUTES[`${platform}Session`]) problems.push(`${platform}: no DIRECT_ROUTES.${platform}Session`);
  for (const command of commands) {
    const key = commandKey(command);
    if (!COMMAND_RULES[key]) problems.push(`${platform}: log ${platform} ${command.name} has no COMMAND_RULES.${key}`);
    if (!DIRECT_ROUTES[key]) problems.push(`${platform}: log ${platform} ${command.name} has no DIRECT_ROUTES.${key} (every ${platform} command runs on the direct-API engine)`);
  }
}

if (problems.length) {
  console.error(`platforms: a platform is only half wired (rule 83; log new platform <name> wires one whole):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`platforms: ${PLATFORMS.join(", ")} are each wired whole (label, site, src, command, engine, routes, rules, docs, and the console's card, logo, preview and schema).`);
