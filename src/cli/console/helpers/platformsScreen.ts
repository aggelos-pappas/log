import { loadConsolePlatforms } from "../../../console/platforms/index.ts";
import type { ConsolePlatformRow, ConsolePlatforms } from "../../../console/platforms/index.ts";
import { platformLines } from "../../platform/index.ts";
import { renderTable } from "../../runner/helpers/index.ts";
import type { ConsoleUi } from "./ui.ts";
import { BACK } from "./ui.ts";

function needsText(row: ConsolePlatformRow): string {
  return [...row.session.cookies, ...row.session.storage].join(", ") || "none";
}

function accountsText(row: ConsolePlatformRow): string {
  return row.accounts ? `${row.signedIn} of ${row.accounts} signed in` : "none yet";
}

export function renderPlatforms(data: ConsolePlatforms): string {
  if (data.detail) return platformLines(data.detail).join("\n");
  const rows = data.platforms.map((row) => [row.label, accountsText(row), String(row.actions), String(row.writes), needsText(row), String(row.reads), row.things.join(", ") || "none"]);
  return [
    "What log can do and read on each platform. An account action needs that account's cookies; a public read needs no account and is paid from the treg balance.",
    renderTable(["Platform", "Accounts", "Account actions", "Of them writes", "Cookies needed", "Public reads", "Things"], rows),
  ].join("\n");
}

export async function runPlatformsScreen(ui: ConsoleUi): Promise<void> {
  const data = loadConsolePlatforms();
  ui.context.out(renderPlatforms(data));
  const picked = await ui.pick("Pick a platform to see its actions and reads", [
    ...data.platforms.map((row) => ({ value: row.platform, label: row.label, hint: `${row.actions} account actions · ${row.reads} public reads` })),
    { value: BACK, label: "Back" },
  ]);
  if (picked === null || picked === BACK) return;
  ui.context.out(renderPlatforms(loadConsolePlatforms({ platform: picked })));
}

export { loadConsolePlatforms };
