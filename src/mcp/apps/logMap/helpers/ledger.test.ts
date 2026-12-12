import { describe, expect, test } from "bun:test";
import { LOG_MAP_LEDGER_ENV } from "../types.ts";
import { ledgerOn } from "./ledger.ts";

describe("the log map ledger", () => {
  test("shows only when the setting is 1, hidden by default", () => {
    expect(ledgerOn({})).toBe(false);
    expect(ledgerOn({ [LOG_MAP_LEDGER_ENV]: "0" })).toBe(false);
    expect(ledgerOn({ [LOG_MAP_LEDGER_ENV]: " 1 " })).toBe(true);
  });
});
