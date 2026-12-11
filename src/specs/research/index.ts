import { noul } from "jev-spec";
import { MET } from "../types";

const normalize = "src/research/analysis/normalize.ts";
const rank = "src/research/analysis/index.ts";
const cli = "src/cli/research/index.ts";
const appReviews = "src/research/appReviews/index.ts";
const marketDiscovery = "src/research/marketDiscovery/index.ts";
const marketRun = "src/research/marketDiscovery/run.ts";
const discussionDiscovery = "src/research/marketDiscovery/discussionDiscovery.ts";

export const research = {
  description: "Offline and MCP analysis of collected research evidence",
  specPath: "docs/specs/research.md",
  codePaths: [normalize, rank, cli, appReviews, marketDiscovery, marketRun, discussionDiscovery, "vendor/unistudentsAppResearch/store.js"],
  anchors: {
    "REQ-RESEARCH-01": [{ kind: "symbol", file: normalize, name: "normalizeExport" }],
    "REQ-RESEARCH-02": [{ kind: "symbol", file: rank, name: "analyzeResearch" }],
    "REQ-RESEARCH-03": [{ kind: "symbol", file: cli, name: "researchCommand" }],
    "REQ-RESEARCH-04": [{ kind: "symbol", file: cli, name: "researchPage" }],
    "REQ-RESEARCH-05": [{ kind: "symbol", file: appReviews, name: "collectAppReviews" }],
    "REQ-RESEARCH-06": [{ kind: "symbol", file: marketDiscovery, name: "saveMarketInventory" }],
    "REQ-RESEARCH-07": [{ kind: "symbol", file: marketRun, name: "runMarketDiscovery" }, { kind: "symbol", file: discussionDiscovery, name: "discoverDiscussionTools" }],
  },
  rubrics: {
    "REQ-RESEARCH-01": noul("Does normalization preserve saved evidence, provenance, relationships and retrieval coverage?"),
    "REQ-RESEARCH-02": noul("Does analysis rank and group unique, relevant evidence deterministically within the date window?"),
    "REQ-RESEARCH-03": noul("Does the shared CLI read local saved exports and return a research evidence bundle offline?"),
    "REQ-RESEARCH-04": noul("Can an MCP caller read structured coverage and ranked evidence from workspace references?"),
    "REQ-RESEARCH-05": noul("Can a named-app research brief use bounded public store review evidence, collection coverage and citations alongside TikTok and Reddit evidence?"),
    "REQ-RESEARCH-06": noul("Can Market Discovery search a storefront by keyword and save and export a cited inventory with workspace provenance?"),
    "REQ-RESEARCH-07": noul("Can one command collect bounded market sources, retain stops and save a workspace inventory for the requested market?"),
  },
  assertions: {
    "REQ-RESEARCH-01": MET,
    "REQ-RESEARCH-02": MET,
    "REQ-RESEARCH-03": MET,
    "REQ-RESEARCH-04": MET,
    "REQ-RESEARCH-05": MET,
    "REQ-RESEARCH-06": MET,
    "REQ-RESEARCH-07": MET,
  },
};
