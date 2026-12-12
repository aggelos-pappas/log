export interface HookInput {
  hook_event_name?: string
  prompt?: string
  source?: string
  session_id?: string
  transcript_path?: string
}

export interface HookResult {
  event: string
  text: string
  outcome: string
  menu?: string[]
  namesMs?: number
  tools?: string[]
  skills?: string[]
}

export const ROUTER_OFF_TEXT = ">>> ROUTER OFF: log's router service (127.0.0.1:47317) didn't answer, so this prompt was matched on its words alone, with no meaning match, and may pick the wrong play or view. The hook starts the service itself and the next prompt should use it. If this line keeps showing, tell the owner, and start it from the log-cli folder with: bun scripts/contextLayer/service.ts (its log is ~/.logCli/contextLayer/service.log)."
