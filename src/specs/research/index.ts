import { noul } from "jev-spec";
import { MET } from "../types";

const normalize = "src/research/analysis/normalize.ts";
const rank = "src/research/analysis/index.ts";
const cli = "src/cli/research/index.ts";

export const research = {
  description: "Offline analysis of saved collector evidence",
  specPath: "docs/specs/research.md",
  codePaths: [normalize, rank, cli],
  anchors: {
    "REQ-RESEARCH-01": [{ kind: "symbol", file: normalize, name: "normalizeExport" }],
    "REQ-RESEARCH-02": [{ kind: "symbol", file: rank, name: "analyzeResearch" }],
    "REQ-RESEARCH-03": [{ kind: "symbol", file: cli, name: "researchCommand" }],
  },
  rubrics: {
    "REQ-RESEARCH-01": noul("Does normalization preserve saved evidence, provenance, relationships and retrieval coverage?"),
    "REQ-RESEARCH-02": noul("Does analysis rank and group unique, relevant evidence deterministically within the date window?"),
    "REQ-RESEARCH-03": noul("Does the shared CLI read local saved exports and return a research evidence bundle offline?"),
  },
  assertions: {
    "REQ-RESEARCH-01": MET,
    "REQ-RESEARCH-02": MET,
    "REQ-RESEARCH-03": MET,
  },
};
