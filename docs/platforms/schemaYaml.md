# schema.yaml: what log can do and read on a platform

Every platform has one file, `src/<platform>/schema.yaml`. It answers two questions before anything is called: what can log do here, and what does each thing need.

`log platform schema` (MCP `platformSchema`) reads it, and the console shows it on its Platforms screen (`log console platforms`, `/console/platforms`). `log platform schema tiktok --thing user` shows one thing's fields and who provides them.

## Two kinds

| Kind | What it is | What it needs |
|---|---|---|
| `account` | One of log's own tools. It acts as a connected account: reading its messages, sending, posting, liking. | That account's session cookies. Which ones is read from the platform's session code, not typed here. |
| `publicRead` | A read of public data about anyone, through treg. | No account. The treg balance pays for it. |

## Example

```yaml
platform: tiktok
actions:
  - {tool: tiktokPostLive, kind: account, effect: write, fills: tiktok.video.publish}
  - {tool: tiktokSearch, kind: account, effect: read}
treg:
  repo: superdesigndev/treg
  commit: fb32dd26e475a584894deedefaf3c345413f91d4
  platform: tiktok
  reads:
    tiktok.user.profile:
      kind: publicRead
      contract: true
      thing: user
      identity: [[username], [userId], [secUid]]
      fields:
        username: {type: string, required: true}
        followers: {type: integer}
      fieldsFrom: {userId: user_id, secUid: sec_uid}
      providers: [anyapi, brightdata, tikhub]
    tiktok.user.followers: {kind: publicRead, contract: false, providers: [tikhub]}
```

## The keys

| Key | Meaning |
|---|---|
| `platform` | The platform's name. Must match its folder. |
| `actions` | Log's own tools for this platform, one line each. **Written by hand.** |
| `actions[].tool` | The MCP tool's name. Every tool of the platform must be listed. |
| `actions[].kind` | Always `account`. |
| `actions[].effect` | `read`, `write`, `delete`, `browser` or `spend`, the same as the command says. |
| `actions[].fills` | The treg capability this tool does the job of, when treg has a name for it. |
| `treg` | What treg can read on this platform. **Written by the generator, never by hand.** |
| `treg.commit` | The treg commit the part was written from. |
| `treg.platform` | treg's name for the platform (`x` for twitter), or `null` when treg has none. |
| `treg.reads.<capability>` | One public read, named by treg's capability id. |
| `contract` | `true` when treg gives the read a fixed shape; `false` when each provider returns its own. |
| `thing` | What the read is about (`user`, `post`, `video`), for reads of one item. |
| `identity` | The ways to name the subject. Each inner list is one way. |
| `fields` | What comes back, with treg's types: `string`, `integer`, `number`, `boolean`, `array`, `object`. `required: true` means it is always there. |
| `fieldsFrom` | Our camelCase name on the left, treg's own name on the right, for each name that differs. |
| `providers` | The treg providers that serve the read. |

## Writing it

```
bun scripts/schema/fromTreg.ts --treg <path to a checkout of superdesigndev/treg>
```

It rewrites the `treg` part of every file from that checkout and keeps `actions` as they are, adding any tool a file lacks. Running it again on the same commit changes nothing; `--check` says whether it would.

`bun run check:platformSchemas` runs before every commit: every file must load and list every tool of its platform.

## Related

- Up: [log's docs](../README.md)
- [The spec](../specs/platformSchema.md) · [Bringing a new platform up](../useCases/instagram/newPlatform.md) · [Every command and tool](../reference.md)
