import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { argvOfInput } from "../../cli/runner/helpers/commandInput.ts";
import { COMMANDS } from "../../cli/runner/index.ts";
import { commandTools } from "../../mcp/server/helpers/toolsFromCommands.ts";

type FirstRead = { tool: string; args: (account: string) => Record<string, unknown> };

describe("the read the console's home page runs for each account", () => {
  test("sends only fields its tool takes", async () => {
    const page = join(import.meta.dir, "../../../site/apps/web/src/pages/console/homeReads.ts");
    const { READ_TOOLS } = (await import(page)) as { READ_TOOLS: Record<string, FirstRead> };
    const tools = commandTools(COMMANDS);
    expect(Object.keys(READ_TOOLS).length).toBeGreaterThan(0);
    for (const read of Object.values(READ_TOOLS)) {
      const form = tools.find((entry) => entry.tool === read.tool)?.form;
      expect(form, read.tool).toBeTruthy();
      expect(argvOfInput(form!, read.args("someone") as never), read.tool).toMatchObject({ ok: true });
    }
  });
});
