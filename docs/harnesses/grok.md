# Grok

Grok reaches log two ways: Grok Build, xAI's Grok CLI, runs log on the same machine, and the xAI API reaches hosted log.

- **Grok Build (the Grok CLI):**
  - **Add log:** `grok mcp add log -- <log's MCP command>` adds a local stdio server, or a `[mcp_servers.log]` table with `command` and `args` in `~/.grok/config.toml`. The console's AI clients screen shows both with this machine's command. `grok mcp list` shows the configured servers and `grok mcp doctor log` checks the connection. ([xAI: MCP servers](https://docs.x.ai/build/features/mcp-servers), [Grok Build MCP guide](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/07-mcp-servers.md))
  - **Tool names:** Grok namespaces MCP tools as `<server>__<tool>`, so log's tools appear as `log__report` and so on.
- **The xAI API:**
  - **Request:** a remote MCP server is an entry in the request's `tools` array: `{ "type": "mcp", "server_url", "server_label" }`. Optional fields are `server_description`, `allowed_tools`, `authorization` (sent as the Authorization header) and `headers`. ([xAI: remote MCP](https://docs.x.ai/developers/tools/remote-mcp))
  - **Hosted only:** only Streamable HTTP and SSE work, and xAI's servers make the connection, so the API reaches only the hosted log. `logMcp` on a laptop is for Grok Build.
  - **Not supported:** `require_approval` and `connector_id` from OpenAI's Responses API.
  - **Default tools:** with no `allowed_tools`, every tool log exposes goes into the model's context. Narrowing it to the tools a job needs keeps that small.
- **Draws MCP Apps:** xAI's page doesn't mention MCP Apps, resources, prompts or server instructions, and Grok isn't in the [support matrix](https://modelcontextprotocol.io/extensions/client-matrix).
  - **Views:** `report` comes back as text.
  - **Sign-in:** happens in the log console.
- **Guidance:** there are no prompt hooks and no confirmed instructions, so the model routes each request with `getGuide({ ask: "<the owner's words>" })`, as `getGuide`'s description says. Keep `getGuide` in `allowed_tools`. `server_description` is the one field the API offers for describing log to the model, and it should say the same.
- **The Grok app:** whether grok.com takes custom MCP connectors isn't documented on xAI's page.

## Related

- Up: [Every agent app log works with](README.md)
- [Connect your agent](../mcp.md) · [Install](../install.md) · [Use cases](../useCases/README.md)
