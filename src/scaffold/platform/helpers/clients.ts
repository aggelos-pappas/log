import { execFile } from "node:child_process";

export interface ClientCandidate {
  name: string;
  url: string;
  stars: number;
  language: string | null;
  pushedAt: string;
  description: string | null;
}

export type GhJson = (path: string) => Promise<unknown>;

export const CLIENT_QUERIES = ["api", "private api", "unofficial api", "api client"] as const;

export const CLIENT_LIMIT = 8;

export const ghJson: GhJson = (path) => new Promise((resolve, reject) => {
  execFile("gh", ["api", path], { windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, GIT_CONFIG_COUNT: "0" } }, (error, stdout, stderr) => {
    if (error) return reject(new Error((stderr || error.message).trim().split(/\r?\n/).pop() ?? "gh failed"));
    try {
      resolve(JSON.parse(stdout));
    } catch {
      reject(new Error("gh answered with something that isn't JSON"));
    }
  });
});

function candidatesOf(body: unknown): ClientCandidate[] {
  const items = (body as { items?: unknown[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((raw) => {
    const item = raw as Record<string, unknown>;
    if (typeof item.full_name !== "string" || typeof item.html_url !== "string") return [];
    return [{ name: item.full_name, url: item.html_url, stars: Number(item.stargazers_count) || 0, language: typeof item.language === "string" ? item.language : null, pushedAt: typeof item.pushed_at === "string" ? item.pushed_at.slice(0, 10) : "", description: typeof item.description === "string" ? item.description.slice(0, 120) : null }];
  });
}

export async function closestClients(label: string, gh: GhJson = ghJson): Promise<{ candidates: ClientCandidate[]; failed: string | null }> {
  const term = label.trim().toLowerCase();
  const answers = await Promise.allSettled(CLIENT_QUERIES.map((query) => gh(`search/repositories?q=${encodeURIComponent(`${term} ${query}`)}+in:name,description&sort=stars&order=desc&per_page=10`)));
  const seen = new Map<string, ClientCandidate>();
  for (const answer of answers) if (answer.status === "fulfilled") for (const candidate of candidatesOf(answer.value)) if (!seen.has(candidate.name)) seen.set(candidate.name, candidate);
  const failures = answers.filter((answer): answer is PromiseRejectedResult => answer.status === "rejected");
  const squashed = term.replace(/[^a-z0-9]/g, "");
  const about = (c: ClientCandidate) => `${c.name} ${c.description ?? ""}`;
  const candidates = [...seen.values()].filter((c) => c.language !== null && about(c).toLowerCase().replace(/[^a-z0-9]/g, "").includes(squashed) && !/\b(clone|landing|portfolio|website|template|awesome)\b/i.test(about(c))).sort((a, b) => b.stars - a.stars).slice(0, CLIENT_LIMIT);
  return { candidates, failed: failures.length === answers.length ? String(failures[0]?.reason instanceof Error ? failures[0].reason.message : failures[0]?.reason ?? "no answer") : null };
}

export function clientStepText(name: string, label: string, found: { candidates: ClientCandidate[]; failed: string | null }): string[] {
  const lines = [`STEP 1: find ${label}'s internal API client. The closest clients on GitHub:`];
  if (found.failed) lines.push(`  couldn't search GitHub (${found.failed}); search it for "${label} private api" and "${label} unofficial api" by hand.`);
  else if (!found.candidates.length) lines.push(`  none found for "${label}"; read ${label}'s own site calls with log inspect, then look again under the internal API's name.`);
  for (const c of found.candidates) lines.push(`  ${c.name}  ${c.stars} stars  ${c.language ?? "?"}  updated ${c.pushedAt}  ${c.url}${c.description ? `  ${c.description}` : ""}`);
  lines.push(`  Read their code for ${label}'s real internal endpoint names, vendor the closest into vendor/<folder>, switch its HTTP to curl_cffi (as vendor/twikit and check:twikitTransport do), then run log new platform ${name} --library vendor/<folder>.`);
  return lines;
}
