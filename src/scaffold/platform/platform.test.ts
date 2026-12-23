import { describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkAnchors, unpairedSpecs } from "../../specs/index.ts";
import { addImport, addToArray, addToInterface, addToObject, addToReturnedObject, AstEditError, applyPlan, BORN_WITHOUT, namesOf, planNewPlatform } from "./index.ts";
import { SCANS_REPO_MS } from "../../../scripts/tests/timeouts.ts";

const REPO = join(import.meta.dir, "..", "..", "..");
const PROBE = "scaffoldProbe";

describe("the syntax-tree edits", () => {
  test("an array gains an element, multi-line or on one line, `as const` kept", () => {
    expect(addToArray(`export const A = [\n  "a",\n  "b",\n] as const;\n`, "A", `"c"`)).toBe(`export const A = [\n  "a",\n  "b",\n  "c",\n] as const;\n`);
    expect(addToArray(`export const A = ["a", "b"] as const;\n`, "A", `"c"`)).toBe(`export const A = ["a", "b", "c"] as const;\n`);
    expect(addToArray(`const C: X[] = [\n  one,\n  two\n];\n`, "C", "three")).toBe(`const C: X[] = [\n  one,\n  two,\n  three\n];\n`);
  });

  test("an object, a returned object and an interface gain a member; an import is added", () => {
    expect(addToObject(`export const R: Readonly<Record<string, number[]>> = {\n  a: [1],\n  b: [2],\n};\n`, "R", "c", "[3]")).toContain("  b: [2],\n  c: [3],\n};");
    expect(addToReturnedObject(`export function make(o: O) {\n  return {\n    a: o.a,\n    b: o.b,\n  };\n}\n`, "make", "c", "o.c ?? z")).toContain("    b: o.b,\n    c: o.c ?? z,\n  };");
    expect(addToInterface(`export interface Ctx {\n  a: string;\n  b?: number;\n}\n`, "Ctx", "c", "c?: boolean;")).toBe(`export interface Ctx {\n  a: string;\n  b?: number;\n  c?: boolean;\n}\n`);
    expect(addImport(`import { a } from "./a.ts";\nimport { b } from "./b.ts";\n\nconst x = 1;\n`, "./c.ts", "c")).toBe(`import { a } from "./a.ts";\nimport { b } from "./b.ts";\nimport { c } from "./c.ts";\n\nconst x = 1;\n`);
  });

  test("an edit that is already there, or whose target is missing, is refused", () => {
    expect(() => addToArray(`const A = ["a"];\n`, "A", `"a"`)).toThrow(AstEditError);
    expect(() => addToObject(`const R = { a: 1 };\n`, "R", "a", "2")).toThrow(AstEditError);
    expect(() => addToArray(`const B = ["a"];\n`, "A", `"b"`)).toThrow(AstEditError);
  });
});

function copyOfRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "newPlatform"));
  for (const path of ["src/platformKit/firstClass/helpers/gaps.ts", "src/cli/runner/helpers/platforms.ts", "src/cli/runner/index.ts", "src/cli/runner/client.ts", "src/cli/runner/helpers/commandIndex.ts", "src/cli/runner/types.ts", "src/directApi/engine/client.ts", "src/mcp/server/helpers/agentRules.ts", "src/mcp/server/helpers/guides.ts", "src/storage/platform/helpers/extenders.ts", "src/platformKit/signIn/helpers/sessionShapes.ts", "src/surface/scorecard/helpers/platformWords.ts", "site/apps/web/src/pages/console/ConnectionsPage.tsx", "site/apps/web/src/pages/console/EventLogo.tsx", "site/apps/web/src/landing/PlatformDemos.tsx", "site/apps/web/src/lib/brandIcons.ts"]) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    cpSync(join(REPO, path), join(root, path));
  }
  return root;
}

describe("log new platform", () => {
  test("names follow the platform's name", () => {
    expect(namesOf({ name: "blueSky" })).toMatchObject({ pascal: "BlueSky", constant: "BLUE_SKY", label: "BlueSky", accountPlatform: "BLUESKY", seam: "directBlueSky", sessionKey: "blueSkySession", cookieDomain: ".bluesky.com" });
  });

  test("the plan wires every registration through the syntax tree and writes the platform's files", () => {
    const root = copyOfRepo();
    const plan = planNewPlatform(root, { name: PROBE, sessionCookies: ["probe_session"] });
    applyPlan(root, plan);
    const read = (p: string) => readFileSync(join(root, p), "utf8");
    expect(read("src/cli/runner/helpers/platforms.ts")).toContain(`"${PROBE}"`);
    expect(read("src/cli/runner/helpers/platforms.ts")).toContain(`${PROBE}: "ScaffoldProbe"`);
    expect(read("src/cli/runner/index.ts")).toContain(`import { ${PROBE}SessionCommand } from "../${PROBE}/index.ts";`);
    expect(read("src/cli/runner/client.ts")).toContain("directScaffoldProbe: overrides.directScaffoldProbe ?? runScaffoldProbeEngine");
    expect(read("src/cli/runner/helpers/commandIndex.ts")).toContain(`{ name: "session", platform: "${PROBE}", module: "src/cli/${PROBE}/index.ts", exportName: "${PROBE}SessionCommand" }`);
    expect(read("src/platformKit/signIn/helpers/sessionShapes.ts")).toContain(`${PROBE}: SCAFFOLD_PROBE_PLATFORM`);
    expect(read("src/cli/runner/types.ts")).toContain("directScaffoldProbe?: (account:");
    expect(read("src/directApi/engine/client.ts")).toContain(`${PROBE}Session: { platform: '${PROBE}'`);
    expect(read("src/mcp/server/helpers/agentRules.ts")).toContain(`${PROBE}Session: [13, 63, 64, 73, 83]`);
    for (const file of [`src/${PROBE}/account/session/client.ts`, `src/cli/${PROBE}/index.ts`, `src/cli/${PROBE}/${PROBE}.test.ts`, `python/${PROBE}Api/engine.py`, `python/${PROBE}Api/__init__.py`, `docs/platforms/${PROBE}/README.md`]) expect(existsSync(join(root, file))).toBe(true);
    expect(read(`src/${PROBE}/account/session/client.ts`)).toContain("sessionCookies: ['probe_session']");
    expect(read("src/storage/platform/helpers/extenders.ts")).toContain(`${PROBE}: makeExtender({ platform: '${PROBE}', chatKind: () => 'dm' })`);
    expect(read("site/apps/web/src/pages/console/ConnectionsPage.tsx")).toContain(`{ service: '${PROBE}', label: 'ScaffoldProbe', icon: faPlug,`);
    expect(read("site/apps/web/src/landing/PlatformDemos.tsx")).toContain(`${PROBE}: sessionCheckDemo({ label: 'ScaffoldProbe',`);
    expect(read("src/cli/runner/client.ts")).toContain("directScaffoldProbeLive: overrides.directScaffoldProbeLive ?? runScaffoldProbeEngineLive");
    const gaps = read("src/platformKit/firstClass/helpers/gaps.ts");
    const readme = read(`docs/platforms/${PROBE}/README.md`);
    const born = gaps.slice(gaps.indexOf(`${PROBE}: {`));
    for (const id of BORN_WITHOUT) {
      expect(born).toContain(`${id}: { status: 'missing', why: 'not built yet' }`);
      expect(readme).toContain(`(\`${id}\`)`);
    }
  }, SCANS_REPO_MS);

  test("a new platform gets its spec and anchors, and every anchor is proved by the syntax tree on what was written", async () => {
    const root = copyOfRepo();
    cpSync(join(REPO, "src/specs/types.ts"), join(root, "src/specs/types.ts"));
    symlinkSync(join(REPO, "node_modules"), join(root, "node_modules"), "junction");
    applyPlan(root, planNewPlatform(root, { name: PROBE, sessionCookies: ["probe_session"] }));
    expect(existsSync(join(root, `docs/specs/${PROBE}.md`))).toBe(true);
    expect(unpairedSpecs(root)).toEqual([]);
    const spec = (await import(pathToFileURL(join(root, "src/specs", PROBE, "index.ts")).href))[PROBE];
    expect(Object.keys(spec.rubrics).sort()).toEqual([...Object.keys(spec.anchors), "unspecifiedBehavior"].sort());
    const report = checkAnchors(root, PROBE, spec.anchors);
    expect(report.findings).toEqual([]);
    expect(report.checked).toBeGreaterThan(8);
    for (const id of Object.keys(spec.anchors)) expect(readFileSync(join(root, `docs/specs/${PROBE}.md`), "utf8")).toContain(`### ${id}:`);
  }, SCANS_REPO_MS);

  test("an existing platform, a bad name or a missing library is refused before anything is written", () => {
    const root = copyOfRepo();
    expect(() => planNewPlatform(root, { name: "twitter" })).toThrow("already a platform");
    expect(() => planNewPlatform(root, { name: "Red-dit" })).toThrow("camelCase");
    expect(() => planNewPlatform(root, { name: PROBE, library: "vendor/nothingHere" })).toThrow("doesn't exist");
  });
});
