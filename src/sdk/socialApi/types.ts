export const SPEC_FILE = "vendor/socialApi/openapi.json";
export const MAP_FILE = "src/sdk/socialApi/map.yaml";
export const MAP_PAGE = "docs/proposals/socialApiMap.md";

export const MAP_STATUSES = ["have", "partial", "missing", "elsewhere", "service"] as const;
export type MapStatus = (typeof MAP_STATUSES)[number];

export const SUPPORT_VALUES = ["yes", "no", "partial", "conditional"] as const;
export type SupportValue = (typeof SUPPORT_VALUES)[number];

export interface SpecOperation {
  id: string;
  tag: string;
  method: string;
  path: string;
  summary: string;
}

export interface MappedOperation {
  status: MapStatus;
  tools?: string[];
  note?: string;
}

export interface SupportRow {
  action: string;
  operations: string[];
  theirs: SupportValue[];
}

export interface LogOnly {
  what: string;
  tools: string[];
  note?: string;
}

export interface SocialApiMap {
  upstream: { repo: string; commit: string; sha256: string; docsRepo: string; docsCommit: string; docsPage: string };
  operations: Record<string, MappedOperation>;
  families: Record<string, MappedOperation>;
  platforms: { columns: string[]; rows: SupportRow[] };
  logOnly: LogOnly[];
}

export interface LogToolFact {
  tool: string;
  live: boolean;
  retired: boolean;
  covers: readonly string[];
}
