export type AppStore = "appStore" | "googlePlay";
export type Platform = "reddit" | "tiktok" | AppStore;
export type Kind = "post" | "video" | "comment" | "reply" | "review";
export type CoverageState = "observed" | "observedEmpty" | "partial" | "unavailable" | "unknown";

export interface Provenance {
  input: string;
  query?: string;
  queryType?: string;
  mode?: string;
  discovery: string;
  seedId?: string;
  community?: string;
  linksTo?: string;
}

export interface Evidence {
  citationId: string;
  nativeId: string;
  platform: Platform;
  kind: Kind;
  url?: string;
  title?: string;
  text: string;
  date?: string;
  author?: string;
  authorId?: string;
  rating?: number;
  community?: string;
  engagement: Record<string, number>;
  entities: string[];
  links: string[];
  rootId: string;
  parentId?: string;
  replyToId?: string;
  provenance: Provenance[];
}

export interface Coverage {
  input: string;
  platform: Platform;
  level: "items" | "comments" | "replies";
  scopeId?: string;
  state: CoverageState;
  count: number;
  reason: string;
}

export interface ExportEvidence {
  evidence: Evidence[];
  coverage: Coverage[];
}
