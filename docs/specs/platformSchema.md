---
title: "Platform schemas"
---

# Platform schemas

Each platform has one `src/<platform>/schema.yaml` that says what log can do and read there. Log's own tools are account actions: they act as a connected account and need its session cookies. treg's capabilities are public reads: they need no account and are paid from the treg balance. The format is in [docs/platforms/schemaYaml.md](../platforms/schemaYaml.md). Rules 1, 39, 55, 83 and 117.

## The file

### REQ-SCHEMA-01: One schema.yaml per platform

Every platform in `PLATFORMS` has `src/<platform>/schema.yaml`. The loader reads that one file for the platform asked about, and a missing file is refused as `schemaMissing`.

Checked by: code and SubQ

### REQ-SCHEMA-02: A file the loader doesn't understand is refused whole

An unknown key at any level, a platform that differs from its folder, a tool listed twice, an effect or field type outside the allowed words, a name that isn't camelCase, a rename for a field the read doesn't have, or fields on a read with no contract: each is a problem, and the file is refused as `schemaInvalid` with every problem listed.

Checked by: code and SubQ

## Two kinds

### REQ-SCHEMA-03: Log's own tools are account actions, and their cookies come from the session code

Every entry of `actions` has kind `account`. What an account action needs (its cookies, or for Discord its page storage) is read from the platform's session code, never typed into the YAML, so the two can't disagree.

Checked by: code and SubQ

### REQ-SCHEMA-04: treg's capabilities are public reads

Every entry of `treg.reads` has kind `publicRead` and needs the treg balance, no account. The view the command shows says so for each read, and gives each account action the platform's session needs.

Checked by: code and SubQ

## Written from treg

### REQ-SCHEMA-05: The treg part comes from a treg checkout

`bun scripts/schema/fromTreg.ts --treg <checkout>` reads treg's `contracts.yaml` and every provider file, with the checkout's commit. For a platform it keeps the capabilities whose rows are not `own_account`, names the providers that serve each, and takes the contract's identity and output fields with treg's types. treg's snake_case names become camelCase once, and each rename is kept in `fieldsFrom`.

Checked by: code and SubQ

### REQ-SCHEMA-06: The hand-written actions are kept, and a second run changes nothing

The generator keeps the actions already in a file, in order, with their `fills`. It drops a tool that no longer exists, takes each effect from the command, and adds tools the file lacks. The same schema always writes the same text, so running it twice on one treg commit leaves every file as it was.

Checked by: code and SubQ

## Asking

### REQ-SCHEMA-07: One command answers from the files

`log platform schema` (MCP `platformSchema`) lists every platform. With a platform it shows its account actions and public reads; with `--thing` one thing's fields and providers, on that platform or on every platform that has it; `--json` gives the same as data. An unknown thing is refused as `schemaThingUnknown`. It calls no platform and no provider.

Checked by: code and SubQ

## Kept true

### REQ-SCHEMA-08: A check holds the files to the commands

`bun run check:platformSchemas` fails when a file doesn't load, a platform tool is missing from its actions, a listed tool isn't that platform's, an effect differs from the command's, or the files name more than one treg commit. It runs in `bun run check` and before every commit.

Checked by: code and SubQ

### REQ-SCHEMA-10: The console shows it on a Platforms screen

The console has a Platforms screen, in the web console at `/console/platforms`, in the terminal console, and as `log console platforms` (MCP `consolePlatforms`). All three read `loadConsolePlatforms`: one row per platform with its account actions, how many of them change something, the cookies they need, its public reads and their things, and how many of the workspace's accounts on it are signed in. With a platform it also gives that platform's actions and reads in full, without the names of the providers treg uses: the console never shows them. A platform log doesn't have is refused as `consolePlatformInvalid`. The hosted console reaches the same loader as the `platformsList` console operation through `GET /teams/{teamId}/console/platforms`, a read tool.

Checked by: code and SubQ

### REQ-SCHEMA-09: A new platform starts with its schema file

`log new platform` writes `src/<name>/schema.yaml` with the platform's session check as its one account action, no treg reads, and the treg commit the other files name.

Checked by: code and SubQ
