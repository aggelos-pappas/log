import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PYTHON_VENDORS } from "./index.ts";

const read = (path: string) => readFileSync(join(import.meta.dir, "../../..", path), "utf8");

describe("every place that installs the Python engines", () => {
  test("gives Instagram its curl transport, with the curl_cffi the other engines need", () => {
    for (const install of [PYTHON_VENDORS.join(" "), read("docker/hostedWorkspace/Dockerfile"), read(".github/actions/setup/action.yml")]) {
      expect(install).toContain("./vendor/instagrapi[curl]");
      expect(install).toContain("--overrides vendor/pythonOverrides.txt");
    }
    expect(read("vendor/pythonOverrides.txt")).toContain("curl_cffi>=0.17");
  });
});
