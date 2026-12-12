# Antigravity

Google Antigravity connects to log across the Antigravity App, Antigravity CLI (`agy`), and Antigravity IDE.

- **Connects:** to either.
  - **Hosted workspace:** `agy mcp add --type http log https://mcp.listeningkit.com/mcp`, or add `"log": { "serverUrl": "https://mcp.listeningkit.com/mcp" }` to `~/.gemini/config/mcp_config.json` (or `.agents/mcp_config.json` in one project). Antigravity authenticates over OAuth 2.0 PKCE with CIMD or Dynamic Client Registration: click **Authenticate** under **Customizations > Installed > MCP Servers** in the Antigravity App, or run `/mcp` in Antigravity CLI. ([Antigravity docs: MCP](https://antigravity.google/docs/mcp))
  - **Local machine:** `agy mcp add log -- logMcp`, or add `"log": { "command": "logMcp", "timeoutSeconds": 300 }` to `~/.gemini/config/mcp_config.json`.
  - **Plugin bundle:** `antigravityPlugin/` in the repo packages `plugin.json`, `mcp_config.json`, and `assets/logo.svg` for `agy plugin validate ./antigravityPlugin --strict` and `agy plugin install ./antigravityPlugin` (or copying into `~/.gemini/config/plugins/log/`).
- **Draws MCP Apps:** yes, in the **Antigravity App** (`v2.34.0+`) via `io.modelcontextprotocol/ui` and `com.google.antigravity/ui` entrypoints ([Antigravity docs: MCP Apps](https://antigravity.google/docs/mcp-apps/#where-mcp-apps-appear)).
  - **Inline in chat (`_meta.ui.resourceUri`):** `showBlocks`, `report`, `showCards`, `browserView`, and `sessionsSignIn` render directly inside the conversation stream.
  - **Side panel (`aux_pane`):** `logOverview` (`log Overview`) and `logMap` (`log Map`) open beside the active conversation from the side panel `+` menu or automatically when called, updating the same tab in place on repeat calls.
  - **Full page (`global`):** `logOverview` (`log Overview`) and `logMap` (`log Map`) open full-width outside any conversation from **Plugins** in the left sidebar.
  - **Antigravity CLI (`agy`) and IDE:** do not mount `ui://` iframes; they call the same tools and receive the plain-text `content` fallback.
- **Guidance:**
  - **Hooks:** the repo's `.agents/hooks.json`, written from `AGENT_HOOKS` by `bun run check:agentHooks --write`, bridges `SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, and `Stop` through `scripts/hooks/antigravity.ts`. See [Antigravity hooks](../antigravityHooks.md).
  - **Server instructions:** Antigravity caches each server's `instructions` on disk as `instructions.md` next to its cached tool schemas.
  - **Skills:** discovered from `.agents/skills/*/SKILL.md` in a workspace and `~/.gemini/config/skills/` globally.

## Related

- Up: [Every agent app log works with](README.md)
- [Antigravity hooks](../antigravityHooks.md) · [Connect your agent](../mcp.md) · [Install](../install.md) · [Use cases](../useCases/README.md)
