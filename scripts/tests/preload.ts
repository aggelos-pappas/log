import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { skipDiskWaits } from './fastDatabase'
import { makeScratch, sweepScratch } from './scratch'

skipDiskWaits()

const envLocal = join(import.meta.dir, '..', '..', '.env.local')
if (!process.env.LOG_PYTHON && existsSync(envLocal)) {
  const line = readFileSync(envLocal, 'utf8').split(/\r?\n/).find((l) => l.startsWith('LOG_PYTHON='))
  if (line) process.env.LOG_PYTHON = line.slice('LOG_PYTHON='.length).trim().replace(/^["']|["']$/g, '')
}

sweepScratch(tmpdir())
const scratch = makeScratch(tmpdir())
process.env.TMPDIR = scratch
process.env.TEMP = scratch
process.env.TMP = scratch
process.env.LOG_HOME = join(scratch, 'home')
process.env.LOG_RUNS_DIR ??= join(scratch, 'runs')
process.env.LOG_UNSAVED_DIR ??= join(scratch, 'runs', 'unsaved')
process.env.LOG_CAPTURES_ROOT ??= scratch
process.env.LOG_MCP_JOBS_DIR ??= join(scratch, 'mcpJobs')
process.env.LOG_INSPECT_CURRENT ??= join(scratch, 'inspect', 'current.json')
process.env.LOG_MEMBERS_DIR ??= join(scratch, 'members')
process.env.LOG_INBOX_STATE ??= join(scratch, 'inbox')
process.env.LOG_INSTAGRAM_HOST ??= 'inline'
process.env.LOG_JUDGE_MODEL_OFF ??= '1'
process.env.LOG_UPDATE_CHECK ??= 'off'
process.env.LOG_GRAPH_OWNER ??= 'off'
process.env.LOG_UPDATE_STATE ??= join(scratch, 'update.json')
process.env.LOG_UPDATE_RESUME ??= join(scratch, 'resume.json')
delete process.env.LOG_ADSPOWER_HOMES
process.env.LOG_FBK_STATE = mkdtempSync(join(tmpdir(), "logFbkState"));
process.env.LOG_CLAUDE_DESKTOP_DIR = join(scratch, 'claudeDesktop')
process.env.LOG_HERMES_DIR = join(scratch, 'hermes')
process.env.LOG_OPENCODE_DIR = join(scratch, 'opencode')
process.env.LOG_MCP_STAMP_FILE ??= join(scratch, 'mcpServer.json')
process.env.LOG_MCP_RELOAD_FILE ??= join(scratch, 'mcpReload.json')
process.env.LOG_TWITTER_STATE ??= join(scratch, "twitterState")
process.env.LOG_PLATFORM_STATE ??= join(scratch, "platformState")
process.env.LOG_CONVERSATIONS_DIR ??= join(scratch, "conversations")
process.env.LOG_SEARCH_DIR ??= join(scratch, "search")
process.env.LOG_TRANSCRIPTS_DIR ??= join(scratch, "transcripts")
process.env.LOG_BILLING_ANSWERS ??= join(scratch, "billing", "ledger.db")
delete process.env.ASSEMBLYAI_API_KEY
process.env.LOG_DESKTOP_APP = join(scratch, 'noDesktopApp')
process.env.LOG_VOICE_CLONE_DIR ??= join(scratch, "voice")
process.env.LOG_VOICE_NOTES_DIR ??= join(scratch, "voiceNotes")
delete process.env.FISH_API_KEY
delete process.env.INWORLD_API_KEY
delete process.env.LOG_VOICE_PROVIDER

const { gateDeps } = await import('../../src/cli/twitter/helpers/voice.ts')
gateDeps.gate = async (_context, send) => ({ ok: true, line: `voice gate: passed for ${send.to} (test)` })
gateDeps.same = () => ({ ok: true })
