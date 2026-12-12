# log plugin for Antigravity

This plugin wires `logMcp` into Google Antigravity (App, CLI, IDE) so `log`'s tools and MCP Apps appear across Antigravity's surfaces:

- **Inline in chat**: `showBlocks`, `report`, `showCards`, `browserView`, and `sessionsSignIn` render directly in the conversation stream.
- **Side panel (`aux_pane`)**: `logOverview` (`log Overview`) and `logMap` (`log Map`) open beside the conversation from the side panel `+` menu or automatically when called.
- **Full page (`global`)**: `logOverview` (`log Overview`) and `logMap` (`log Map`) open full-width from **Plugins** in the left sidebar.
- **Antigravity CLI (`agy`) and IDE**: connect to the same `log` MCP server and receive plain-text `content` results.

## Install

With `log` installed on your machine (`logMcp` on your `PATH`):

```bash
agy plugin validate ./antigravityPlugin --strict
agy plugin install ./antigravityPlugin
```

Or copy this directory into `~/.gemini/config/plugins/log/`.

To connect to your hosted log workspace instead of a local `logMcp` process, replace the server entry in `mcp_config.json` with:

```json
{
  "mcpServers": {
    "log": {
      "serverUrl": "https://mcp.listeningkit.com/mcp"
    }
  }
}
```

See [docs/harnesses/antigravity.md](../docs/harnesses/antigravity.md) for full setup and hook details.
