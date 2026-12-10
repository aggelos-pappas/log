import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { assign, createActor, fromPromise, setup, toPromise } from "xstate";
import { timed } from "../../observability/timing/index.ts";
import { saveResearchEvidence } from "../analysis/evidenceStore.ts";
import type { AppStore } from "../analysis/types.ts";

interface ReviewRequest {
  topic: string;
  country: string;
  language: string;
  from: string;
  to: string;
  appStoreId?: string;
  googlePlayId?: string;
}

interface Listing {
  appId: string;
  url?: string;
  ratings?: number;
  score?: number;
  ratingHistogram?: Record<string, number>;
}

interface StoreAnswer<T> {
  status: string;
  data?: T;
  stopReason?: string;
}

interface ReviewRow {
  id: string;
  date: string;
  score?: number;
  title?: string;
  text: string;
  url?: string;
}

const worker = fileURLToPath(new URL("../../../vendor/unistudentsAppResearch/store.js", import.meta.url));
const runWorker = promisify(execFile);
const appleLimit = 300;
const googlePages = 8;
const finishedReasons = new Set(["dateCutoff", "sourceExhausted"]);
const camelCase = (value: string) => value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

export async function collectAppReviews(request: ReviewRequest, progress: (line: string) => void, cancelled?: () => boolean) {
  if (request.from > request.to) throw Error("Supply an ordered review date window");
  const { topic, country, language, from, to } = request;
  const collectStore = fromPromise(async ({ input: platform, signal }: { input: AppStore; signal: AbortSignal }) => {
    const apple = platform === "appStore";
    const id = apple ? request.appStoreId : request.googlePlayId;
    if (!id || cancelled?.()) return undefined;
    const label = apple ? "App Store" : "Google Play";
    const listing = await collect<Listing>(id, "listing", 30_000);
    const appId = listing.data?.appId ?? id;
    const sample = cancelled?.() ? { status: "cancelled" }
      : listing.status !== "ok" ? { status: listing.status }
      : await collect<ReviewRow[]>(appId, "reviews", apple ? 380_000 : 140_000);
    const rows = (sample.data ?? []).filter(review => {
      const date = new Date(review.date);
      if (!Number.isFinite(+date)) return false;
      const day = date.toISOString().slice(0, 10);
      return day >= from && day <= to;
    });
    const stopped = sample.stopReason ?? sample.status;
    const observed = sample.status === "ok" || sample.status === "empty";
    const complete = observed && finishedReasons.has(stopped);
    const storefront = {
      country, language, from, to, listingUrl: listing.data?.url, listingStatus: listing.status, reviewStatus: sample.status,
      ratings: listing.data?.ratings, ratingAverage: listing.data?.score, ratingHistogram: listing.data?.ratingHistogram,
    };
    const saved = saveResearchEvidence({
      platform, query: topic, requestedLimit: apple ? appleLimit : googlePages * 150, collectedAt: new Date().toISOString(),
      collected: rows.length, stopped, complete, storefront,
      failures: observed ? undefined : [{ code: sample.status }],
    }, [{
      platform, appId, appName: topic, listingUrl: storefront.listingUrl,
      reviews: rows, complete, stopReason: stopped,
    }]);
    progress(`${label}: saved ${rows.length} reviews in the date window (${stopped})`);
    return saved;

    async function collect<T>(appId: string, operation: "listing" | "reviews", timeout: number): Promise<StoreAnswer<T>> {
      progress(`${label}: ${operation === "listing" ? "reading the listing and ratings" : "collecting written reviews"}`);
      return timed(`${platform}.${operation}`, async span => {
        const stop = new AbortController();
        const watch = setInterval(() => { if (cancelled?.()) stop.abort(); }, 500);
        const active = AbortSignal.any([signal, stop.signal]);
        let answer: StoreAnswer<T>;
        try {
          const { stdout } = await runWorker(process.execPath, [worker, JSON.stringify({
            store: platform, operation, country, language, appId, since: from,
            maxPages: apple ? 10 : googlePages,
            limit: apple ? appleLimit : undefined,
          })], { timeout, signal: active, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
          answer = JSON.parse(stdout) as StoreAnswer<T>;
          answer.status = camelCase(answer.status);
          if (answer.stopReason) answer.stopReason = camelCase(answer.stopReason);
        } catch (error) {
          answer = { status: active.aborted ? "cancelled" : (error as { killed?: boolean }).killed ? "timeout" : "workerError" };
        } finally {
          clearInterval(watch);
        }
        span.attrs.code = answer.status;
        return answer;
      });
    }
  });
  const machine = setup({
    types: {} as { context: { collections: ReturnType<typeof saveResearchEvidence>[] } },
    actors: { collectStore },
  }).createMachine({
    context: { collections: [] },
    initial: "appStore",
    states: {
      appStore: {
        invoke: {
          src: "collectStore", input: "appStore",
          onDone: {
            target: "googlePlay",
            actions: assign({ collections: ({ context, event }) => event.output ? [...context.collections, event.output] : context.collections }),
          },
        },
      },
      googlePlay: {
        invoke: {
          src: "collectStore", input: "googlePlay",
          onDone: {
            target: "done",
            actions: assign({ collections: ({ context, event }) => event.output ? [...context.collections, event.output] : context.collections }),
          },
        },
      },
      done: { type: "final" },
    },
    output: ({ context }) => context,
  });
  return toPromise(createActor(machine).start());
}
