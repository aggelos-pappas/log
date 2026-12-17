import { describe, expect, it } from 'vitest'
import { textLines } from '../firstResult'

describe('the first result a new account shows', () => {
  it('reads the CLI answer a workspace sends back and keeps only who is waiting and what they said', () => {
    const answer = { exit: 0, ok: true, stdout: 'log twitter dms: @abelqxr, 1 conversation waiting on a reply, newest first, via the direct-API engine (no browser):\n  1. @matthewsoldit · 2026-10-25T11:30:14.845000Z · unread, waiting on you\n     them: test dm from log cli\n     conversation 1-2 + 1-2\n  governor: 7/500 requests and 0 writes today' }
    expect(textLines(answer)).toEqual(['@matthewsoldit · unread, waiting on you', '“test dm from log cli”'])
  })

  it('reads MCP text content too', () => {
    expect(textLines({ content: [{ type: 'text', text: '@sam · yesterday · see you then' }] })).toEqual(['@sam · yesterday · see you then'])
  })
})
