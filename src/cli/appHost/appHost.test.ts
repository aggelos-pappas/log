import { describe, expect, test } from "bun:test";
import { COMMAND_INDEX } from "../runner/helpers/commandIndex.ts";
import { COMMANDS } from "../runner/index.ts";
import { APP_HOST_INPUT, appHostCommand } from "./index.ts";

describe("log appHost", () => {
  test("is wired as a terminal-only command, so no MCP tool runs it", () => {
    expect(COMMANDS).toContain(appHostCommand);
    expect(COMMAND_INDEX.find((entry) => entry.name === "appHost")).toMatchObject({ platform: "any", module: "src/cli/appHost/index.ts", exportName: "appHostCommand" });
    expect(appHostCommand.terminalOnly).toBeString();
    expect(APP_HOST_INPUT.forms).toHaveLength(1);
    expect(APP_HOST_INPUT.forms[0].terminalOnly).toBeString();
  });
});
