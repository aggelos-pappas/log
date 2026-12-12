# semantic-router, vendored

- Upstream: https://github.com/aurelio-labs/semantic-router (MIT, see `LICENSE`), by Aurelio AI.
- Commit: `0b08fd70af338f9981223c1046c4819c6d1d67b0` (main, 2026-11-27), the 1.x line.
- Kept: the `semantic_router` package, `README.md`, `pyproject.toml`, and two notebooks
  (`docs/00-introduction.ipynb`, `docs/06-calibration.ipynb`). Left out: `tests/`, `benchmarks/` and the other docs.

## Why it is here

It is the parts bin for issue 353. Today log's router (`src/useCases/router/client.ts`) always picks the closest play,
so a question can end up loading a play. semantic-router has already solved the parts that are missing.
log takes these parts and rebuilds them in its own TypeScript router; it does not run this package.

| Part | File here | What log takes |
|---|---|---|
| Route | `semantic_router/route.py` | A route is a name, a description, example asks and its own confidence bar. Views (person, people, reachOut, timeline, table, kpis) become routes alongside the plays. |
| Calibration | `semantic_router/calibration.py`, `routers/base.py` (`fit`, `_probs`) | Platt or isotonic fit, from labelled asks, that turns a raw score into the odds the route is right. Asks labelled "none" teach the router to answer nothing. Calibration never reorders routes; it only says how sure the router is. |
| No-route answer | `routers/base.py` and `schema.py` (`RouteChoice`) | Below the bar, the answer is "none" (an empty choice that still records whether the bar was calibrated), not the nearest route. |
| Hybrid index | `index/hybrid_local.py`, `encoders/bm25.py` | Meaning scores and keyword scores together. log already does this (`sparseScores`); this is the reference to check against. |
| Decision questions | `decision_models/base.py` (`choice`, `noul`, `score`), `routers/decision.py` | One call answers several typed questions about one ask: question or task, which view, which play. Each choice is described by its route's description, not by sample asks. |
| Chain | `routers/compose.py` (`Chain`) | The fast index answers first. Only an ask it is not sure of goes to the decision step. |
