import { describe, expect, test } from 'bun:test'
import { deliveryFor, isStale, presentationOf, presentationText, resolveRoute, resultOfTool, routeStart, routeTransition, stateDiagram, switchOnly } from './routeState'
import type { RouteResultRef } from './routeState'

const NOW = new Date('2026-12-07T10:00:00.000Z')

const inboxRef = (at: string = NOW.toISOString()): RouteResultRef => ({
  id: 'inbox|twitter|matthewsoldit|twitterDms|c1,c2',
  source: 'twitterDms',
  kind: 'inbox',
  scope: { platform: 'twitter', account: 'matthewsoldit' },
  ids: ['c1', 'c2'],
  freshness: { at, staleAfterMs: 5 * 60_000 },
  coverage: { shown: 2, total: 2, complete: true },
  cursor: { next: null },
})

describe('presentation intent is read from the owner’s words', () => {
  test('a switch phrase names its presentation, a plain ask does not', () => {
    expect(presentationOf('show me them in the cards')).toBe('cards')
    expect(presentationOf('same but as a map')).toBe('map')
    expect(presentationOf('put those on the map instead')).toBe('map')
    expect(presentationOf('make a report of my dms')).toBe('report')
    expect(presentationOf('who is waiting on me')).toBeNull()
    expect(presentationOf('read my instagram dms')).toBeNull()
  })

  test('only a switch with nothing new in it counts as pure', () => {
    expect(switchOnly('show me them in the cards')).toBe(true)
    expect(switchOnly('same but as a map')).toBe(true)
    expect(switchOnly('now show those in the cards')).toBe(true)
    expect(switchOnly('show the waiting people in the cards')).toBe(false)
    expect(switchOnly('reply to them in the cards')).toBe(false)
  })
})

describe('the route state machine', () => {
  test('a presentation alone never reaches an action', () => {
    const presented = routeTransition(routeStart, { type: 'PRESENT', presentation: 'cards' }, NOW)
    expect(presented.stage).toBe('fallback')
    expect(presented.action).toBeNull()
    const acted = routeTransition({ ...presented, result: inboxRef() }, { type: 'ACT' }, NOW)
    expect(acted.stage).toBe('fallback')
    expect(acted.fallback).toContain('never authorizes an action')
  })

  test('a prior result turns the same switch into a delivery, not a new read', () => {
    let state = routeTransition(routeStart, { type: 'INTENT', presentation: 'cards' }, NOW)
    state = routeTransition(state, { type: 'PRIOR', result: inboxRef() }, NOW)
    expect(state.stage).toBe('delivered')
    expect(state.delivery?.reused).toBe(true)
    expect(state.delivery?.readOnly).toBe(true)
    expect(state.action).toBeNull()
  })

  test('a clear resets the machine', () => {
    const delivered = resolveRoute({ prompt: 'show me them in the cards', prior: inboxRef(), now: NOW })
    expect(routeTransition(delivered, { type: 'CLEAR' }, NOW)).toEqual(routeStart)
  })

  test('the diagram names every stage and the two rules that matter', () => {
    const diagram = stateDiagram()
    for (const stage of ['idle', 'resolved', 'presenting', 'acting', 'delivered', 'fallback']) expect(diagram).toContain(stage)
    expect(diagram).toContain('only a selected action')
    expect(diagram).toContain('ids, scope and freshness reused')
  })
})

describe('a follow-up reuses the prior typed result', () => {
  test('map to cards keeps the cohort, its scope and its freshness', () => {
    const prior = inboxRef()
    const state = resolveRoute({ prompt: 'show me them in the cards', prior, now: NOW })
    expect(state.stage).toBe('delivered')
    expect(state.delivery?.tool).toBe('showCards')
    expect(state.delivery?.input).toEqual({ from: [{ kind: 'waiting', chat: 'c1', platform: 'twitter', account: 'matthewsoldit' }, { kind: 'waiting', chat: 'c2', platform: 'twitter', account: 'matthewsoldit' }] })
    expect(state.result).toBe(prior)
    expect(state.result?.ids).toEqual(['c1', 'c2'])
    expect(state.result?.freshness.at).toBe(NOW.toISOString())
    expect(state.result?.coverage).toEqual({ shown: 2, total: 2, complete: true })
  })

  test('cards to map keeps the query and names no play', () => {
    const cards: RouteResultRef = { ...inboxRef(), id: 'memory|search|invoice', source: 'search', kind: 'memory', scope: { query: 'invoice' }, ids: ['m1'], recipe: [{ kind: 'find', name: 'invoice' }] }
    const state = resolveRoute({ prompt: 'now show those on the map', prior: cards, now: NOW })
    expect(state.stage).toBe('delivered')
    expect(state.delivery?.tool).toBe('logMap')
    expect(state.delivery?.input).toEqual({ find: 'invoice' })
    expect(state.action).toBeNull()
  })

  test('the delivery text says it reused the read and loaded no play', () => {
    const state = resolveRoute({ prompt: 'show me them in the cards', prior: inboxRef(), now: NOW })
    const text = presentationText(state)
    expect(text).toContain('>>> PRESENTATION: showCards')
    expect(text).toContain('Nothing was fetched again and no play was loaded')
    expect(text).toContain('send nothing from here')
  })

  test('a stale result is still reused, and the text says it may be stale', () => {
    const old = new Date(NOW.getTime() - 60 * 60_000).toISOString()
    const prior = inboxRef(old)
    expect(isStale(prior, NOW)).toBe(true)
    const state = resolveRoute({ prompt: 'show me them in the cards', prior, now: NOW })
    expect(state.delivery).not.toBeNull()
    expect(presentationText(state)).toContain('stale')
  })

  test('without a prior result the switch falls back to text and loads nothing', () => {
    const state = resolveRoute({ prompt: 'show me them in the cards', prior: null, now: NOW })
    expect(state.stage).toBe('fallback')
    expect(state.delivery).toBeNull()
    expect(state.fallback).toContain('no earlier result')
  })

  test('report stays for explicit ad hoc charts', () => {
    const state = resolveRoute({ prompt: 'show me them as a report', prior: inboxRef(), now: NOW })
    expect(state.stage).toBe('fallback')
    expect(state.delivery).toBeNull()
    expect(state.fallback).toContain('explicit ad hoc charts')
    expect(deliveryFor(inboxRef(), 'report', NOW)).toBeNull()
  })

  test('an ask that brings new words still selects its action', () => {
    const state = resolveRoute({ prompt: 'reply to the waiting people in the cards', prior: inboxRef(), action: { play: 'inbox/triage', title: 'Triage', phrase: 'waiting people' }, now: NOW })
    expect(state.stage).toBe('acting')
    expect(state.action?.play).toBe('inbox/triage')
  })
})

describe('the typed result reference', () => {
  test('a read tool’s answer becomes a reference with scope, ids, coverage and cursor', () => {
    const ref = resultOfTool('twitterDms', { account: 'matthewsoldit', platform: 'twitter' }, { structuredContent: { conversations: [{ conversationId: 'c1' }, { conversationId: 'c2' }], total: 7, nextCursor: 'page2' } }, NOW)
    expect(ref).not.toBeNull()
    expect(ref?.source).toBe('twitterDms')
    expect(ref?.kind).toBe('inbox')
    expect(ref?.scope).toEqual({ platform: 'twitter', account: 'matthewsoldit' })
    expect(ref?.ids).toEqual(['c1', 'c2'])
    expect(ref?.coverage).toEqual({ shown: 2, total: 7, complete: false })
    expect(ref?.cursor).toEqual({ next: 'page2' })
    expect(ref?.freshness.at).toBe(NOW.toISOString())
  })

  test('a tool outside the cohort registry leaves no reference', () => {
    expect(resultOfTool('twitterDm', { account: 'a', userId: 'u', text: 'hi' }, { structuredContent: { sent: true } }, NOW)).toBeNull()
  })

  test('showCards keeps the recipe it was given, so it can be redrawn', () => {
    const ref = resultOfTool('showCards', { from: [{ kind: 'person', name: 'grace_ships' }] }, { structuredContent: { cards: [{ id: 'person:grace_ships' }] } }, NOW)
    expect(ref?.recipe).toEqual([{ kind: 'person', name: 'grace_ships' }])
    expect(deliveryFor(ref!, 'cards', NOW)?.input).toEqual({ from: [{ kind: 'person', name: 'grace_ships' }] })
  })
})
