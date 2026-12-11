import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { putState } from "../../storage/state/index.ts";
import { runMarketDiscovery, marketRunInput } from "./run.ts";
import { readMarketInventory } from "./index.ts";

const now = new Date("2026-12-11T12:00:00Z");
const posted = Math.floor(Date.parse("2026-12-10T12:00:00Z") / 1000);
const ref = randomUUID();

function evidenceBatch() {
  const collection = {
    platform: "reddit" as const,
    query: "sitewide",
    requestedLimit: 1,
    collectedAt: now.toISOString(),
    collected: 1,
    stopped: "",
    complete: true,
    commentLimit: 10,
    threadsRead: 1,
  };
  const exports = [{
    platform: "reddit",
    subreddit: "testuniversity",
    complete: true,
    posts: [{
      id: "disc1",
      subreddit: "testuniversity",
      title: "Canvas Student timetable in Germany",
      author: "u/someone",
      created: posted,
      score: 5,
      comments: 2,
      permalink: "https://www.reddit.com/r/testuniversity/comments/disc1/title/",
      url: "https://www.reddit.com/r/testuniversity/comments/disc1/title/",
      text: "Canvas Student is the app I use for grades and timetable in Germany.",
      links: [],
    }],
  }];
  putState("researchEvidence", ref, { collection, exports });
}

async function run(overrides: Record<string, unknown> = {}) {
  const readCalls: Array<{ account: string; subreddit: string; days: number }> = [];
  const searchCalls: string[] = [];
  const request = marketRunInput.parse({
    country: "de",
    sector: "higherEducation",
    language: "en",
    discussionDays: 30,
    shortlistLimit: 2,
    storeResults: 0,
    tiktokPosts: 0,
    redditPosts: 8,
    redditComments: 10,
    redditAccount: "redditOne",
    live: true,
    marketConfig: JSON.stringify({
      marketTerms: ["Germany"],
      workflowTerms: ["timetable"],
      productTerms: ["Canvas Student"],
      communities: ["configured"],
    }),
    ...overrides,
  });
  const result = await runMarketDiscovery(request, {
    progress: () => {},
    cancelled: () => false,
    now: () => now,
    async collectTiktok() { throw Error("TikTok should be disabled in this test"); },
    async searchReddit(_account, query) {
      searchCalls.push(query);
      return { code: 0, stdout: JSON.stringify({ query, posts: [{
        id: "disc1",
        permalink: "https://www.reddit.com/r/testuniversity/comments/disc1/title/",
        title: "Canvas Student timetable in Germany",
      }] }) };
    },
    async readReddit(_account, _url, _limit) {
      return { code: 0, stdout: JSON.stringify({ evidenceRef: ref }) };
    },
    async listReddit(account, subreddit, days) {
      return { code: 0, stdout: JSON.stringify({
        platform: "reddit",
        account,
        subreddit,
        days,
        read: 1,
        pages: 1,
        complete: true,
        stopped: null,
        posts: [{
          id: "cfg1",
          subreddit,
          title: "Dorm food",
          author: "u/someone",
          created: posted,
          score: 1,
          comments: 0,
          permalink: `https://www.reddit.com/r/${subreddit}/comments/cfg1/title/`,
          url: `https://www.reddit.com/r/${subreddit}/comments/cfg1/title/`,
          text: "The dining hall is closed on Fridays.",
          links: [],
        }],
      }) };
    },
    async readSubreddit(account, subreddit, days) {
      readCalls.push({ account, subreddit, days });
      if (subreddit === "configured") {
        return { code: 0, stdout: JSON.stringify({
          platform: "reddit",
          account,
          subreddit,
          days,
          read: 1,
          pages: 1,
          complete: true,
          stopped: null,
          posts: [{
            id: "cfg2",
            subreddit,
            title: "Dorm food",
            author: "u/someone",
            created: posted,
            score: 1,
            comments: 0,
            permalink: `https://www.reddit.com/r/${subreddit}/comments/cfg2/title/`,
            url: `https://www.reddit.com/r/${subreddit}/comments/cfg2/title/`,
            text: "The dining hall is closed on Fridays.",
            links: [],
          }],
        }) };
      }
      return { code: 0, stdout: JSON.stringify({
        platform: "reddit",
        account,
        subreddit,
        days,
        read: 2,
        pages: 1,
        complete: true,
        stopped: null,
        posts: [
          {
            id: "listing1",
            subreddit,
            title: "Canvas Student timetable",
            author: "u/someone",
            created: posted,
            score: 4,
            comments: 0,
            permalink: "https://www.reddit.com/r/testuniversity/comments/listing1/title/",
            url: "https://www.reddit.com/r/testuniversity/comments/listing1/title/",
            text: "Canvas Student helps with grades and timetable in Germany.",
            links: [],
          },
          {
            id: "listing2",
            subreddit,
            title: "Dorm food",
            author: "u/someone",
            created: posted,
            score: 1,
            comments: 0,
            permalink: "https://www.reddit.com/r/testuniversity/comments/listing2/title/",
            url: "https://www.reddit.com/r/testuniversity/comments/listing2/title/",
            text: "The dining hall is closed on Fridays.",
            links: [],
          },
        ],
      }) };
    },
  });
  return { result, readCalls, searchCalls };
}

describe("market discovery reads a matched subreddit whole through the direct API", () => {
  const dir = mkdtempSync(join(tmpdir(), "marketWhole-"));
  const previousDb = process.env.LOG_DB;
  process.env.LOG_DB = join(dir, "state.db");
  evidenceBatch();

  test("downloads matched subreddits whole for 365 days and never searches them through the browser", async () => {
    const { result, readCalls, searchCalls } = await run();
    expect(result.marketRef).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(result.itemCount).toBeGreaterThan(0);
    expect(readCalls.map(call => call.subreddit).sort()).toEqual(["configured", "testuniversity"]);
    expect(readCalls.every(call => call.days === 365)).toBe(true);
    expect(searchCalls.some(query => query.includes("subreddit:"))).toBe(false);
    expect(searchCalls.length).toBeGreaterThan(0);
  });

  test("stops whole-subreddit downloads at the run budget and records the gap", async () => {
    const { result, readCalls } = await run({
      marketConfig: JSON.stringify({
        marketTerms: ["Germany"],
        workflowTerms: ["timetable"],
        productTerms: ["Canvas Student"],
        communities: ["c1", "c2", "c3", "c4", "c5", "c6"],
      }),
    });
    expect(readCalls.length).toBeLessThanOrEqual(5);
    expect(readCalls.map(call => call.subreddit)).not.toContain("c6");
    const inventory = readMarketInventory(result.marketRef) as { coverage: Array<{ detail?: string }> };
    expect(inventory.coverage.some(entry => entry.detail?.includes("Whole-subreddit download budget reached"))).toBe(true);
  });
});