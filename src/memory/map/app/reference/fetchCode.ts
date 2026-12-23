import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

interface CodeSource {
  repo: string;
  commit: string;
  paths: string[];
}

const sources: Record<string, CodeSource> = {
  wizMap: { repo: "poloclub/wizmap", commit: "f0f4af47a80bc64b0d81151d5a5040497ba7afcc", paths: ["/LICENSE", "/src/components/embedding/", "/src/components/search-panel/"] },
  embeddingAtlas: { repo: "apple/embedding-atlas", commit: "54e201151894020ebc4d8ee1c4df7a6fcb807522", paths: ["/LICENSE", "/packages/component/src/lib/embedding_view/", "/packages/component/src/lib/dynamic_label_placement/", "/packages/component/src/lib/text_summarizer/"] },
  infiniteCanvas: { repo: "edoardolunardi/infinite-canvas", commit: "528d811a39eafe574917ed45f697f51c62942758", paths: ["/LICENSE", "/src/infinite-canvas/"] },
  pixPlot: { repo: "pleonard212/pix-plot", commit: "b61b25aa94bb2477cfac1784b1dff50e09626478", paths: ["/LICENSE", "/pixplot/web/assets/js/"] },
};

const codeFolder = fileURLToPath(new URL("./code/", import.meta.url));

function git(folder: string, ...words: string[]): void {
  const ran = Bun.spawnSync(["git", "-C", folder, ...words], { stdout: "ignore", stderr: "pipe", windowsHide: true });
  if (ran.exitCode !== 0) throw new Error(`git ${words[0]} failed in ${folder}: ${ran.stderr.toString().trim()}`);
}

for (const [name, source] of Object.entries(sources)) {
  const folder = `${codeFolder}${name}`;
  if (existsSync(`${folder}/.git`)) {
    console.log(`${name}: already here`);
    continue;
  }
  mkdirSync(folder, { recursive: true });
  git(folder, "init", "--quiet");
  git(folder, "remote", "add", "origin", `https://github.com/${source.repo}.git`);
  git(folder, `${"sparse"}-checkout`, "set", "--no-cone", ...source.paths);
  git(folder, "fetch", "--quiet", "--depth", "1", "--filter=blob:none", "origin", source.commit);
  git(folder, "checkout", "--quiet", "FETCH_HEAD");
  console.log(`${name}: ready at ${source.commit.slice(0, 8)}`);
}
