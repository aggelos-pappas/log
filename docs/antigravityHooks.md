# Antigravity hooks

log-cli's agent hooks enforce safety invariants, keep inboxes and queues live in front of the model, and prevent unmonitored or unlogged commands. While Claude Code and Codex use `.claude/settings.json` and `.codex/hooks.json`, and OpenCode uses a plugin, Google Antigravity (App, CLI, IDE) uses a native JSON configuration in `.agents/hooks.json`.

The adapter script `scripts/hooks/antigravity.ts` bridges Antigravity's JSON hook lifecycle into log-cli's context layer and rule checks. Because Antigravity runs hook commands with `cwd` set to the directory containing `hooks.json` (`.agents/`), `.agents/hooks.json` invokes `bun ../scripts/hooks/antigravity.ts <Event>`.

## Event mapping

| Antigravity Event | Schema Shape | Stdin Input | Log-cli Hook Equivalent | Output Protocol |
| --- | --- | --- | --- | --- |
| `SessionStart` | Flat handler array | Session metadata (`conversationId`, `workspacePaths`, etc.) | `SessionStart` | Injects system context via `injectSteps: [{ systemMessage: { systemMessage } }]` |
| `PreInvocation` | Flat handler array | `lastUserInput`, `invocationNum` | `UserPromptSubmit` (runs on `invocationNum === 0`) | Injects live inbox/queue/state via `injectSteps: [{ systemMessage: { systemMessage } }]` |
| `PreToolUse` | Matcher group (`run_command\|call_mcp_tool\|mcp_log_.*\|mcp_log_log_.*`) | `toolCall: { name, args }` | `PreToolUse` (`liveLogs`, `chatNames`, `handRolled`) | Returns `{ decision: "allow" }` or `{ decision: "deny", reason }` |
| `PostToolUse` | Matcher group (`run_command\|call_mcp_tool\|mcp_log_.*\|mcp_log_log_.*`) | `toolCall: { name, args }`, `error` | `PostToolUse` | Updates inbox/queue/browser states, returns `{}` |
| `Stop` | Flat handler array | `terminationReason`, `fullyIdle`, `continuationActive` | `Stop` (allows immediately when `continuationActive` is true) | Returns `{ decision: "allow" }` or `{ decision: "continue", reason }` |

## Differences from Claude Code / Codex

1. **Protocol & Decisions:**
   - Claude Code indicates refusal via exit code 2 and stderr text.
   - Antigravity uses structured JSON stdout: `{ "decision": "deny", "reason": "..." }` to hard block an action, or `{ "decision": "continue", "reason": "..." }` on `Stop` to prevent early termination when a browser needs resolution.
2. **Flat vs Matcher-Grouped Events:**
   - `SessionStart`, `PreInvocation`, and `Stop` use a flat list of command handlers directly under the event key.
   - `PreToolUse` and `PostToolUse` wrap handlers in `{ matcher, hooks }`.
3. **Context Injection:**
   - Antigravity uses `injectSteps` with `{ systemMessage: { systemMessage } }` in both `SessionStart` and `PreInvocation`. `PreInvocation` runs only on `invocationNum === 0` so repeated model calls inside one turn do not duplicate injected steps.
4. **Tool Names & MCP Unwrapping:**
   - Antigravity runs shell commands through `run_command` (`CommandLine`), lazy MCP tools through `call_mcp_tool` (`ServerName`, `ToolName`, `Arguments`), and eager MCP tools through `mcp_<server>_<tool>` (or `mcp_log_log_<tool>` when installed via plugin).
   - `scripts/hooks/antigravity.ts` unwraps `call_mcp_tool` for `log` / `log_log` and normalizes eager names to `mcp__log__<tool>` before running `chatNameVerdict` (rule 154), `classifyCall`, and `PostToolUse`. Unrelated MCP servers are ignored immediately.

## Configuration locations

- **Workspace:** `.agents/hooks.json` in the workspace root (written from `src/agentHooks/registry` via `bun run check:agentHooks --write`).
- **Global:** `~/.gemini/config/hooks.json`.

## Related

- Up: [How log works](howItWorks.md) · [Antigravity harness](harnesses/antigravity.md) · [log's README](../README.md)
