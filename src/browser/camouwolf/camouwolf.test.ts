import { describe, expect, test } from 'bun:test'
import { waitFor } from 'xstate'
import { BROWSER_CAPABILITIES, BROWSER_DRIVERS, createBrowserSession } from '../driver/index'
import { CAMOUWOLF_PATH_ENV, camouwolfCapabilities, camouwolfDriver, camouwolfPath } from './index'

const input = { driver: 'camouwolf' as const, accountId: 'a1', accountName: 'galwayOne' }

describe('the Camouwolf driver', () => {
  test('is one of the browsers log drives', () => {
    expect(BROWSER_DRIVERS).toContain('camouwolf')
  })

  test('refused at a failed gate, opened after a passed one, closed with its reason', async () => {
    const opened: string[] = []
    const refused = camouwolfDriver({ gate: async () => ({ ok: false, exitIp: null, exitCountry: null, failure: { code: 'noProxy', detail: '' } }), open: async (id) => (opened.push(id), { cdpUrl: null, handle: id }) })
    expect((await waitFor(createBrowserSession(refused, input).start(), (s) => s.status === 'done')).output).toMatchObject({ state: 'refused', failure: { code: 'noProxy' } })
    expect(opened).toEqual([])
    const closed: string[] = []
    const driver = camouwolfDriver({ gate: async () => ({ ok: true, exitIp: '1.2.3.4', exitCountry: 'IE', failure: null }), open: async (id) => ({ cdpUrl: null, handle: id }), close: async (e) => void closed.push(e.handle) })
    const actor = createBrowserSession(driver, input).start()
    await waitFor(actor, (s) => s.matches('open'))
    actor.send({ type: 'CLOSE', reason: 'done' })
    expect((await waitFor(actor, (s) => s.status === 'done')).output).toMatchObject({ state: 'closed', closeReason: 'done' })
    expect(closed).toEqual(['a1'])
  })

  test('takes its executable from LOG_CAMOUWOLF_PATH only when that file is there', () => {
    expect(camouwolfPath({ [CAMOUWOLF_PATH_ENV]: 'C:/cw/camouwolf.exe' }, () => true)).toBe('C:/cw/camouwolf.exe')
    expect(camouwolfPath({ [CAMOUWOLF_PATH_ENV]: 'C:/cw/camouwolf.exe' }, () => false)).toBeNull()
    expect(camouwolfPath({}, () => true)).toBeNull()
  })

  test('says how it meets every capability', () => {
    expect(Object.keys(camouwolfCapabilities).sort()).toEqual(Object.keys(BROWSER_CAPABILITIES).sort())
  })
})
