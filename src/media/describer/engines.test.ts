import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SPAWNS_PROCESS_MS } from "../../../scripts/tests/timeouts.ts";

const python = process.env.LOG_PYTHON || "python";
const root = join(import.meta.dir, "..", "..", "..", "python");

function run(script: string): unknown {
  const out = spawnSync(python, ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(root)})\n${script}`], { encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
  if (out.status !== 0) throw new Error(out.stderr);
  return JSON.parse(out.stdout);
}

const canImport = (code: string): boolean => Boolean(process.env.CI) || spawnSync(python, ["-c", code], { encoding: "utf8" }).status === 0;

describe("the engines keep a local copy of what the describer needs (rule 139)", () => {
  test("images and videos are visual, audio and documents are not", () => {
    const got = run(`from platformKit import media
print(json.dumps([media.is_visual(a) for a in [{"name": "a.png"}, {"name": "x", "type": "video/mp4"}, {"name": "v.ogg", "type": "audio/ogg"}, {"name": "clip.webm", "type": "video/webm"}, {"name": "doc.pdf"}]]))`);
    expect(got).toEqual([true, true, false, true, false]);
  });

  test.skipIf(!canImport("import instagrapi"))("Instagram's realtime item names its image, video or gif to keep", () => {
    const got = run(`from instagramApi import engine
items = [
  {"item_id": "1", "item_type": "media", "media": {"image_versions2": {"candidates": [{"url": "https://cdn/p.jpg"}]}}},
  {"item_id": "2", "item_type": "raven_media", "visual_media": {"media": {"video_versions": [{"url": "https://cdn/v.mp4"}]}}},
  {"item_id": "3", "item_type": "animated_media", "animated_media": {"images": {"fixed_height": {"url": "https://cdn/g.gif"}}}},
  {"item_id": "4", "item_type": "text", "text": "yo"},
]
print(json.dumps([engine.media_ref_of(i) for i in items]))`);
    expect(got).toEqual([{ url: "https://cdn/p.jpg", name: "1.jpg", type: "image/jpeg" }, { url: "https://cdn/v.mp4", name: "2.mp4", type: "video/mp4" }, { url: "https://cdn/g.gif", name: "3.gif", type: "image/gif" }, null]);
  }, SPAWNS_PROCESS_MS);

  test.skipIf(!canImport("import sys; sys.path.insert(0, " + JSON.stringify(root) + "); from discordApi import engine"))("Discord keeps each image or video someone sends through its own REST session, and leaves audio and files to their own paths", () => {
    const state = mkdtempSync(join(tmpdir(), "discordMedia"));
    const got = run(`from discordApi import engine
from pathlib import Path
class Client:
    def __init__(self): self.fetched = []
    def get_file(self, url, folder, name):
        self.fetched.append(url)
        Path(folder).mkdir(parents=True, exist_ok=True)
        (Path(folder) / name).write_bytes(b"\\x89PNG\\r\\n\\x1a\\nxx")
        return str(Path(folder) / name)
client = Client()
spec = {"stateRoot": ${JSON.stringify(state)}, "account": "acct"}
out = engine.with_visuals(client, spec, "D1", "m1", [{"name": "meme.png", "type": "image/png", "url": "https://cdn/a"}, {"name": "doc.pdf", "url": "https://cdn/b"}])
print(json.dumps({"fetched": client.fetched, "kept": [bool(a.get("path")) for a in out]}))`);
    expect(got).toEqual({ fetched: ["https://cdn/a"], kept: [true, false] });
  }, SPAWNS_PROCESS_MS);
});
