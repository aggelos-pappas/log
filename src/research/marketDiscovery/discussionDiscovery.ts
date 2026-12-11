import type { Evidence } from "../analysis/types.ts";
import type { MarketInventoryInput } from "./index.ts";

type Item = MarketInventoryInput["items"][number];
type Discussion = { item: Evidence; ref: string };
const englishWorkflows = ["grades", "timetable", "exam schedule", "exams", "assignments", "course registration", "course materials",
  "notes", "notifications", "student id", "virtual campus", "browser extension"];

export function marketDiscussionPlan(sector: string, region: string, language = "en") {
  const topic = sector === "higherEducation" ? "higher education" : sector;
  return {
    languages: [...new Set([language, "en"])],
    marketTerms: [region],
    workflowTerms: sector === "higherEducation" ? englishWorkflows : [topic],
    productTerms: [] as string[],
    queries: [`${topic} app ${region}`, `${topic} tools ${region}`, `${topic} recommendations ${region}`],
  };
}
export const discussionWords = (value: string) => value.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase()
  .replace(/ł/g, "l").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function hasTerm(value: string, term: string) {
  const termWords = discussionWords(term);
  return Boolean(termWords && ` ${value} `.includes(` ${termWords} `));
}

function linkedTools(item: Evidence) {
  return item.links.flatMap(link => {
    let target: URL;
    try { target = new URL(link.replace(/[.,;!?]+$/u, "")); } catch { return []; }
    if (!["http:", "https:"].includes(target.protocol) || target.username || target.password) return [];
    const host = target.hostname.replace(/^www\./, "");
    const extension = (host === "chromewebstore.google.com" || host === "chrome.google.com") && target.pathname.includes("/detail/")
      || host === "addons.mozilla.org" && target.pathname.includes("/addon/")
      || host === "microsoftedge.microsoft.com" && target.pathname.includes("/addons/detail/");
    if (!extension && /(?:^|\.)(?:reddit\.com|redd\.it|tiktok\.com|instagram\.com|facebook\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|apple\.com|google\.com|t\.co|bit\.ly)$/i.test(host)) return [];
    if (!host.includes(".") || /^(?:\d+\.)+\d+$/.test(host)) return [];
    target.hash = "";
    target.search = "";
    const webUrl = extension ? target.href : target.origin;
    const slug = extension ? target.pathname.match(/\/(?:detail|addon)\/([^/]+)/)?.[1] : undefined;
    const name = slug ? slug.replace(/[-_]+/g, " ") : host;
    return [{ name, kind: extension ? "browserExtension" as const : "webTool" as const, webUrl }];
  });
}

export function discoverDiscussionTools(
  evidence: Discussion[], plan: ReturnType<typeof marketDiscussionPlan>, fromUtc: string, toUtc: string,
) {
  const threads = new Map<string, Discussion[]>();
  const roots = new Map<string, Discussion>();
  for (const observation of evidence) {
    const { item } = observation;
    if (item.kind === "post" || item.kind === "video") roots.set(item.rootId, observation);
    const thread = threads.get(item.rootId) ?? [];
    thread.push(observation);
    threads.set(item.rootId, thread);
  }
  const products = new Map<string, Item>();
  const qualified = [];
  for (const [id, thread] of threads) {
    const root = roots.get(id);
    if (!root?.item.url || !root.item.date || root.item.date < fromUtc || root.item.date > toUtc) continue;
    const textOf = (item: Evidence) => `${item.title ?? ""} ${item.text}`;
    const joined = discussionWords(thread.map(({ item }) => textOf(item)).join(" "));
    if (!plan.marketTerms.some(term => hasTerm(joined, term))) continue;
    const workflows = plan.workflowTerms.filter(term => hasTerm(joined, term));
    if (!workflows.length) continue;
    const productTerms = new Set<string>();
    for (const { item, ref } of thread) {
      const sourceUrl = item.url ?? root.item.url;
      const text = textOf(item);
      const row = discussionWords(text);
      const terms = plan.productTerms.filter(term => hasTerm(row, term));
      const names = [...text.matchAll(/\b(?:app|tool|website|extension|extensión|herramienta|plataforma|aplikacja|rozszerzenie|use|uso|używam|polecam)\s+(?:called\s+|llamada?\s+|o nazwie\s+)?["“]?([\p{Lu}][\p{L}\p{N}-]{2,}(?:[ \t]+[\p{Lu}][\p{L}\p{N}-]{2,}){0,2})/gu)]
        .map(match => match[1]).filter(term => !plan.marketTerms.some(market => discussionWords(market) === discussionWords(term)));
      const observed: Pick<Item, "name" | "kind" | "webUrl">[] = [...terms, ...names].map(name => ({ name, kind: "appCandidate" }));
      const linkContext = plan.workflowTerms.some(term => hasTerm(row, term)) &&
        /\b(?:app|tool|website|site|extension|add on|plugin|herramienta|plataforma|portal|web|aplikacja|rozszerzenie|wtyczka|strona|use|recommend|uso|utilizo|uzywam|polecam)\b/u.test(row);
      observed.push(...linkedTools(item).filter(tool => tool.kind === "browserExtension" || linkContext));
      for (const candidate of observed) {
        const key = discussionWords(candidate.name);
        if (key.length < 3) continue;
        productTerms.add(candidate.name);
        const saved = products.get(key) ?? { ...candidate, workflows: [], listings: [], evidence: [] };
        if (saved.kind === "appCandidate" && candidate.webUrl) {
          saved.kind = candidate.kind;
          saved.webUrl = candidate.webUrl;
        }
        saved.workflows = [...new Set([...saved.workflows, ...workflows])].slice(0, 20);
        if (saved.evidence.length < 8 && !saved.evidence.some(entry => entry.url === sourceUrl)) {
          saved.evidence.push({ kind: "discussion", claim: `The ${item.platform} discussion mentions or links this tool in a student workflow.`,
            url: sourceUrl, evidenceRef: ref });
        }
        products.set(key, saved);
      }
    }
    qualified.push({ ...root, productTerms: [...productTerms], taskTermMatch: true });
  }
  return { products: [...products.values()], qualified };
}
