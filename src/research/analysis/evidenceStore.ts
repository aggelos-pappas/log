import { randomUUID } from "node:crypto";
import { getState, putState } from "../../storage/state/index.ts";
import type { Platform } from "./types.ts";

interface Collection {
  platform: Platform;
  query: string;
  requestedLimit: number;
  collectedAt: string;
  collected: number;
  stopped: string;
  complete: boolean;
  failures?: { url?: string; code: string }[];
  discovered?: number;
  discoveryStopped?: string;
  commentLimit?: number;
  threadsRead?: number;
  storefront?: {
    country: string;
    language: string;
    from: string;
    to: string;
    listingUrl?: string;
    listingStatus: string;
    reviewStatus: string;
    ratings?: number;
    ratingAverage?: number;
    ratingHistogram?: Record<string, number>;
  };
}

interface EvidenceBatch {
  collection: Collection;
  exports: unknown[];
}

export function saveResearchEvidence(collection: Collection, exports: unknown[]) {
  const evidenceRef = randomUUID();
  putState("researchEvidence", evidenceRef, { collection, exports } satisfies EvidenceBatch);
  return { evidenceRef, ...collection };
}

export function readResearchEvidence(evidenceRef: string): EvidenceBatch {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(evidenceRef)) throw Error("Invalid research evidence reference");
  const saved = getState<EvidenceBatch>("researchEvidence", evidenceRef);
  if (!saved) throw Error("Research evidence reference was not found in this workspace");
  return saved.body;
}
