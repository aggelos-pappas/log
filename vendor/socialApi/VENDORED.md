# SocialAPI's schema, vendored

- Upstream: https://github.com/SocialAPI-AI/socialapi-typescript (MIT, see `LICENSE`), the official TypeScript SDK of [SocialAPI.ai](https://social-api.ai).
- Commit: `863a8d741d84ecd83609e1a2cac859fd178435fb` (main, 2026-12-24), also in `UPSTREAM`.
- File: `openapi.json`, OpenAPI 3.0.0, 165 paths, 225 operations, 456 schemas. SHA-256 `623db1f50266b1a72c630945bfffb16e82f4cccd02d52f15d264ae5ef2419d4e`.
- The same bytes are in their CLI repo, their Python SDK repo and at https://docs.social-api.ai/api-reference/openapi.json (compared 2026-12-25).
- The spec's own `info.license` also says MIT.

## Which SocialAPI

Four companies use the name. This is [SocialAPI.ai](https://social-api.ai), the one with DMs, comments and posts, and official SDKs in six languages. The others are not used here: `socialapi.sh` (GitHub `socialapihq`, public data only), `socialapi.tech` (GitHub `socialapitech`, read-only X data) and `socialapi.me` (public data, no SDK found).

## Why it is here

It is the reference for log's own SDK. log takes the shape of the schema (resources, method names, what a conversation, a message, a comment and a post carry) and never calls SocialAPI's service.

- `src/sdk/socialApi/map.yaml` says, for each of the 225 operations, which log tool does the job, or that none does.
- `docs/proposals/socialApiMap.md` is that map written out by `bun run docs:build`.
- `plans/sdk/logSdk.md` is the design of log's SDK.

## How upstream makes its SDK from it

`openapi.json` is committed by their API's release job. Their `scripts/generate.sh` runs `@hey-api/openapi-ts` 0.99.0 over it (plugins `client-fetch`, `typescript`, `sdk`) into `src/client`, which nobody edits. Only the entry file and the webhook check are written by hand, and a spec diff picks the next version.

## What changed from upstream

Nothing in `openapi.json`: log's own decisions are in the map, so an update is one file copied over. Left out: the generated client, the build scripts, the tests and the webhook check.

## Updating it

Copy `openapi.json` and `LICENSE` from a newer commit, and change the commit and the hash here, in `UPSTREAM` and in the map's `upstream`. `bun run docs:build` then names every operation the map lacks and every one that is gone.
