import { describe, expect, it } from 'vitest'
import { homePeople } from '../firstResult'
import { homeAccounts } from '../homeReads'

const now = Date.parse('2026-12-23T12:00:00Z')

describe('who is waiting, on each platform', () => {
  it('LinkedIn shows the people who wrote last, not the ones already answered', () => {
    const json = { conversations: [
      { people: [{ name: 'Ada L' }], lastActivityAt: '2026-12-23T10:00:00Z', last: { fromMe: false, from: 'Ada L', text: 'Are you free Friday?' } },
      { people: [{ name: 'Bo' }], lastActivityAt: '2026-12-23T09:00:00Z', last: { fromMe: true, from: 'me', text: 'Sent it' } },
    ] }
    expect(homePeople('linkedin', { ok: true, json }, now)).toEqual([{ who: 'Ada L', when: '2h', text: 'Are you free Friday?' }])
  })

  it('Instagram names the person, and says what kind of message has no words', () => {
    const json = { threads: [{ title: 'x', with: ['sam'], lastActivity: '2026-12-23T11:30:00Z', last: { fromMe: false, text: '', kind: 'photo' } }] }
    expect(homePeople('instagram', { structuredContent: { json } }, now)).toEqual([{ who: '@sam', when: '30m', text: '(photo)' }])
  })

  it('Discord and Slack list recent chats by name', () => {
    const stdout = JSON.stringify({ chats: [{ name: 'crew', members: [] }, { name: null, members: ['Kim', 'Lee'] }] })
    expect(homePeople('discord', { stdout }, now).map((row) => row.who)).toEqual(['crew', 'Kim, Lee'])
  })

  it('an answer it cannot read is an error, never "nobody is waiting"', () => {
    expect(() => homePeople('linkedin', { stdout: 'log linkedin inbox: 3 newest conversations' }, now)).toThrow()
  })
})

describe('the accounts on the home page', () => {
  it('shows every connected account, read or listed, and not the import leftover', () => {
    const accounts = [['twitter', 'me'], ['linkedin', 'me'], ['reddit', 'browserImport'], ['reddit', 'op'], ['youtube', 'chan']].map(([platform, name]) => ({ platform, name, state: 'loggedIn' }))
    const home = homeAccounts([...accounts, { platform: 'instagram', name: 'out', state: 'loggedOut' }])
    expect(home.read.map((account) => account.platform)).toEqual(['twitter', 'linkedin'])
    expect(home.listed.map((account) => account.name)).toEqual(['op', 'chan', 'out'])
  })
})
