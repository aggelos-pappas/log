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

describe('who is waiting, read from the answer', () => {
  it('turns each numbered person and what they said into a row', async () => {
    const { waitingPeople } = await import('../firstResult')
    const now = Date.parse('2026-12-17T12:00:00Z')
    const answer = { stdout: 'log twitter dms: @abelqxr, 2 conversations waiting on a reply:\n  1. @andre · 2026-12-17T10:00:00Z · unread, waiting on you\n     them: want to start today?\n     conversation 1-2\n  2. @matthewsoldit · 2026-10-25T11:30:14.845000Z · unread, waiting on you\n     them: test dm from log cli\n  governor: 7/500 requests' }
    const people = waitingPeople(answer, now)
    expect(people.map((person) => [person.who, person.text])).toEqual([['@andre', 'want to start today?'], ['@matthewsoldit', 'test dm from log cli']])
    expect(people[0].when).toBe('2h')
  })
})

describe('sessions the log extension hands over', () => {
  it('are taken only from the log extension, only for platforms it covers, once each', async () => {
    const { handedSessions } = await import('../ExtensionConnect')
    const cookies = [{ name: 'auth_token', value: 'v' }]
    expect(handedSessions({ source: 'logConnectExtension', sessions: [{ platform: 'x', cookies }, { platform: 'linkedin', cookies }] }).map((session) => session.platform)).toEqual(['x', 'linkedin'])
    expect(handedSessions({ source: 'other', sessions: [{ platform: 'x', cookies }] })).toEqual([])
    expect(handedSessions({ source: 'logConnectExtension', sessions: [{ platform: 'facebook', cookies }, { platform: 'x', cookies: [] }, { platform: 'x', cookies }, { platform: 'x', cookies }] }).map((session) => session.platform)).toEqual(['x'])
  })
})

describe('the browser this page runs in, handed over with its sessions', () => {
  it('says what the browser itself would send as headers', async () => {
    const { browserIdentity } = await import('../ExtensionConnect')
    const nav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142 Safari/537.36', languages: ['en-US', 'en'], userAgentData: { brands: [{ brand: 'Chromium', version: '142' }, { brand: 'Google Chrome', version: '142' }], mobile: false, platform: 'Windows' } }
    expect(browserIdentity(nav)).toEqual({ userAgent: nav.userAgent, secChUa: '"Chromium";v="142", "Google Chrome";v="142"', secChUaMobile: '?0', secChUaPlatform: '"Windows"', acceptLanguage: 'en-US,en;q=0.9' })
  })

  it('keeps only the user agent where the browser has no client hints', async () => {
    const { browserIdentity } = await import('../ExtensionConnect')
    expect(browserIdentity({ userAgent: 'Mozilla/5.0 (Macintosh) Safari/605.1.15' })).toEqual({ userAgent: 'Mozilla/5.0 (Macintosh) Safari/605.1.15' })
  })
})
