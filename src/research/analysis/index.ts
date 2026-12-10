import { tiktokId } from "./normalize.ts";
import type { Evidence, ExportEvidence } from "./types.ts";

const dayMs = 86_400_000;
const stopWords = new Set("a an and are as at be by for from had has have how i in is it its my of on or our so that the their them there they this to up was we were what when where which who will with you your".split(" "));

function terms(text: string): Set<string> {
  const clean = text.normalize("NFKC").toLowerCase().replace(/https?:\/\/\S+/g, "");
  return new Set((clean.match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !stopWords.has(word)));
}

function overlap(left: Set<string>, right: Set<string>): number {
  return [...left].filter(word => right.has(word)).length;
}

function similarity(left: Set<string>, right: Set<string>): number {
  const common = overlap(left, right);
  return common / (left.size + right.size - common || 1);
}

function utcDay(value: string): number {
  const ms = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw Error("Dates must be valid UTC days in YYYY-MM-DD format");
  }
  return ms;
}

function mergeEvidence(exports: ExportEvidence[]): Map<string, Evidence> {
  const items = new Map<string, Evidence>();
  for (const item of exports.flatMap(source => source.evidence)) {
    const prior = items.get(item.citationId);
    if (!prior) {
      items.set(item.citationId, item);
      continue;
    }
    const current = Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined && value !== ""));
    items.set(item.citationId, {
      ...prior, ...current,
      engagement: { ...prior.engagement, ...item.engagement },
      entities: [...new Set([...prior.entities, ...item.entities])],
      links: [...new Set([...prior.links, ...item.links])],
      provenance: [...new Map([...prior.provenance, ...item.provenance].map(value => [JSON.stringify(value), value])).values()],
    });
  }
  return items;
}

function engagementOf(item: Evidence): number {
  const m = item.engagement;
  const metric = (key: string) => Math.log1p(Math.max(0, m[key] ?? 0));
  if (item.platform === "reddit") {
    return item.kind === "post" ? 0.7 * metric("score") + 0.3 * metric("comments") : metric("score");
  }
  return item.kind === "video"
    ? 0.3 * metric("views") + 0.35 * metric("likes") + 0.25 * metric("comments") + 0.1 * metric("shares")
    : 0.8 * metric("likes") + 0.2 * metric("replies");
}

export function analyzeResearch(topic: string, from: string, to: string, exports: ExportEvidence[]) {
  const query = terms(topic);
  const start = utcDay(from);
  const end = utcDay(to) + dayMs;
  if (!query.size || start >= end) throw Error("Supply a meaningful topic and an ordered date window");
  const items = mergeEvidence(exports);
  const owned = new Map([...items].map(([id, item]) => [id, terms([item.title, item.text, ...item.entities].join(" "))]));
  const shares = new Map([...items.values()].map(item => [item.citationId, [...new Set(item.links.flatMap(link => {
    const id = tiktokId(link);
    const target = id && `tiktok:video:${id}`;
    return target && items.has(target) && target !== item.rootId ? [target] : [];
  }))]]));
  const sharedBy = new Map<string, string[]>();
  for (const [id, targets] of shares) {
    for (const target of targets) {
      const current = sharedBy.get(target) ?? [];
      current.push(items.get(id)!.rootId);
      sharedBy.set(target, current);
    }
  }
  const relevance = (id: string) => overlap(query, owned.get(id) ?? new Set()) / query.size;
  const candidates = [...items.values()].flatMap(item => {
    const ms = Date.parse(item.date ?? "");
    if (!(ms >= start && ms < end)) return [];
    const direct = relevance(item.citationId);
    const linked = [...(shares.get(item.rootId) ?? []), ...(sharedBy.get(item.rootId) ?? [])];
    const appRelevance = item.kind === "review" ? Math.max(0, ...item.provenance.map(source =>
      overlap(query, terms(source.query ?? "")) / query.size,
    )) : 0;
    const context = Math.max(appRelevance, ...[item.rootId, ...linked].filter(id => id !== item.citationId).map(relevance));
    const audience = item.kind === "reply" || item.kind === "comment";
    const match = Math.max(direct, (audience ? 0.6 : 0.75) * context);
    if (!match || (audience && !owned.get(item.citationId)?.size)) return [];
    return [{ ...item, shares: shares.get(item.citationId) ?? [], direct, context, match,
      recency: (ms - start) / (end - start), rawEngagement: engagementOf(item),
      cohort: `${item.platform}:${audience ? "audience" : "origin"}` }];
  });
  const maxima = new Map<string, number>();
  for (const item of candidates) maxima.set(item.cohort, Math.max(item.rawEngagement, maxima.get(item.cohort) ?? 0));
  const scored = candidates.map(({ direct, context, match, recency, rawEngagement, cohort, ...item }) => {
    const engagement = rawEngagement / (maxima.get(cohort) || 1);
    return { ...item, scoring: { directRelevance: direct, contextRelevance: context, relevance: match, recency,
      rawEngagement, normalizedEngagement: engagement, cohort, total: 0.75 * match + 0.17 * recency + 0.08 * engagement } };
  }).sort((a, b) => b.scoring.total - a.scoring.total || a.citationId.localeCompare(b.citationId));
  const stories = groupStories(scored, owned, query, shares);
  const counts = (platform: Evidence["platform"], kind: Evidence["kind"]) => ({
    collected: [...items.values()].filter(item => item.platform === platform && item.kind === kind).length,
    relevant: scored.filter(item => item.platform === platform && item.kind === kind).length,
  });
  return {
    schemaVersion: "1.0", topic, window: { from, to, timezone: "UTC" },
    outcome: stories.length ? "evidenceFound" : "insufficientEvidence",
    coverage: {
      observations: exports.flatMap(source => source.coverage), uniqueEvidence: items.size, rankedEvidence: scored.length,
      tiktokVideos: counts("tiktok", "video"), redditPosts: counts("reddit", "post"),
      appStoreReviews: counts("appStore", "review"), googlePlayReviews: counts("googlePlay", "review"),
    },
    stories,
  };
}

type Ranked = Evidence & { shares: string[]; scoring: { total: number } };

function groupStories<T extends Ranked>(ranked: T[], owned: Map<string, Set<string>>, query: Set<string>, shares: Map<string, string[]>) {
  const groups: T[][] = [];
  const order = new Map(ranked.map((item, index) => [item.citationId, index]));
  const content = (id: string) => owned.get(id) ?? new Set<string>();
  const extra = (id: string) => new Set([...content(id)].filter(word => !query.has(word)));
  const attached = (a: T, b: T) => a.rootId === b.rootId
    || (shares.get(a.rootId) ?? []).includes(b.rootId) || (shares.get(b.rootId) ?? []).includes(a.rootId)
    || a.shares.includes(b.rootId) || b.shares.includes(a.rootId);

  for (const item of ranked) {
    const direct = groups.filter(group => group.some(other => attached(item, other)));
    const similar = groups.find(([leader]) => {
      const a = extra(item.rootId);
      const b = extra(leader!.rootId);
      return overlap(a, b) >= 2 && (similarity(a, b) >= 0.3 || overlap(a, b) / Math.min(a.size, b.size) >= 0.7);
    });
    const target = direct[0] ?? similar;
    if (!target) {
      groups.push([item]);
      continue;
    }
    target.push(item);
    for (const group of direct.slice(1)) {
      target.push(...group);
      groups.splice(groups.indexOf(group), 1);
    }
  }

  return groups.map(group => {
    group.sort((a, b) => order.get(a.citationId)! - order.get(b.citationId)!);
    const primary = group.filter(item => item.citationId === item.rootId);
    const originIds = [...new Set(primary.flatMap(item => item.shares.length && item.platform === "reddit" ? item.shares : [item.citationId]))].sort();
    const platforms = [...new Set(group.map(item => item.platform))].sort();
    const authorGroups = new Map<string, string[]>();
    for (const item of primary) {
      if (!originIds.includes(item.citationId) || !(item.authorId || item.author)) continue;
      const key = `${item.platform}:${(item.authorId ?? item.author)!.toLowerCase()}`;
      authorGroups.set(key, [...(authorGroups.get(key) ?? []), item.citationId]);
    }
    const selected: T[] = [];
    const pick = (item: T | undefined) => {
      if (item && !selected.includes(item)) selected.push(item);
    };
    pick(primary.find(item => originIds.includes(item.citationId)) ?? group[0]);
    for (const platform of platforms) pick(group.find(item => item.platform === platform && item.rootId === item.citationId));
    for (const platform of platforms) pick(group.find(item => item.platform === platform && item.rootId !== item.citationId && item.text));
    while (selected.length < 5) {
      const value = (item: T) => item.scoring.total - 0.3 * Math.max(0, ...selected.map(other => similarity(content(item.citationId), content(other.citationId))));
      const next = group.filter(item => !selected.includes(item) && selected.every(other => similarity(content(item.citationId), content(other.citationId)) < 0.85))
        .sort((a, b) => value(b) - value(a))[0];
      if (!next) break;
      pick(next);
    }
    const lead = group[0]!;
    return {
      storyId: `story:${(originIds.length ? originIds : group.map(item => item.rootId).sort())[0]}`,
      label: primary.find(item => item.title)?.title ?? (primary[0] ?? lead).text.slice(0, 120),
      score: lead.scoring.total, originatingItemIds: originIds,
      reach: { reportedTiktokViews: primary.reduce((sum, item) => sum + (item.engagement.views ?? 0), 0) },
      sourceDiversity: { platforms, communities: [...new Set(group.flatMap(item => item.community ?? []))].sort() },
      independentCorroboration: { candidateAuthorGroups: [...authorGroups.values()], confirmed: false },
      representativeIds: selected.map(item => item.citationId),
      evidence: group,
    };
  }).sort((a, b) => b.score - a.score || a.storyId.localeCompare(b.storyId));
}
