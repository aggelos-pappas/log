import { afterEach, expect, test } from "bun:test";
import { cardsOnly, statelessTools } from "./index.ts";

const before = process.env.LOG_MCP_TOOLS;

afterEach(() => {
  if (before === undefined) delete process.env.LOG_MCP_TOOLS;
  else process.env.LOG_MCP_TOOLS = before;
});

const names = () => statelessTools().map((tool) => String(tool.name));

test("card-only mode lists the tools that draw, and none of the catalog (#377)", () => {
  delete process.env.LOG_MCP_TOOLS;
  const full = names();
  process.env.LOG_MCP_TOOLS = "cards";
  const cards = names();
  expect(cards).toEqual(expect.arrayContaining(["browserView", "logMap", "showCards", "showBlocks", "report", "browserViewStream", "browserViewInput"]));
  expect(cards.length).toBeLessThan(full.length / 10);
  expect(cards).not.toContain("twitterDms");
  expect(full).toContain("twitterDms");
});

test("only the exact value turns card-only mode on", () => {
  expect(cardsOnly({ LOG_MCP_TOOLS: "cards" })).toBe(true);
  expect(cardsOnly({})).toBe(false);
  expect(cardsOnly({ LOG_MCP_TOOLS: "all" })).toBe(false);
});
