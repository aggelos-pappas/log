export const PRESENTATIONS = ['map', 'cards', 'report'] as const

export type Presentation = (typeof PRESENTATIONS)[number]

export const PRESENTATION_TOOLS: Readonly<Record<Presentation, string>> = { map: 'logMap', cards: 'showCards', report: 'report' }

export const RESULT_KINDS = ['inbox', 'memory', 'people', 'cards', 'report'] as const

export type ResultKind = (typeof RESULT_KINDS)[number]

export interface ResultScope {
  platform?: string
  account?: string
  chat?: string
  person?: string
  query?: string
}

export interface ResultFreshness {
  at: string
  staleAfterMs: number
}

export interface ResultCoverage {
  shown: number
  total: number | null
  complete: boolean
}

export interface ResultCursor {
  next: string | null
}

export interface RecipeLine {
  kind: 'waiting' | 'person' | 'promise' | 'find'
  name?: string
  chat?: string
  platform?: string
  account?: string
}

export interface RouteResultRef {
  id: string
  source: string
  kind: ResultKind
  scope: ResultScope
  ids: string[]
  freshness: ResultFreshness
  coverage: ResultCoverage
  cursor: ResultCursor
  presentation?: Presentation
  recipe?: RecipeLine[]
}

export const ROUTE_STAGES = ['idle', 'resolved', 'presenting', 'acting', 'delivered', 'fallback'] as const

export type RouteStage = (typeof ROUTE_STAGES)[number]

export interface ActionSelection {
  play: string
  title: string
  phrase: string
}

export interface PresentationSelection {
  presentation: Presentation
  explicit: boolean
}

export interface RouteDelivery {
  presentation: Presentation
  tool: string
  input: Record<string, unknown>
  ref: string
  reused: true
  readOnly: true
}

export interface RouteState {
  stage: RouteStage
  action: ActionSelection | null
  presentation: PresentationSelection | null
  result: RouteResultRef | null
  delivery: RouteDelivery | null
  fallback: string | null
}

export type RouteEvent =
  | { type: 'INTENT'; action?: ActionSelection | null; presentation?: Presentation | null }
  | { type: 'PRIOR'; result: RouteResultRef | null }
  | { type: 'ACT' }
  | { type: 'PRESENT'; presentation?: Presentation | null }
  | { type: 'CLEAR' }

export const routeStart: RouteState = { stage: 'idle', action: null, presentation: null, result: null, delivery: null, fallback: null }

const FRESH_MS: Readonly<Record<ResultKind, number>> = { inbox: 5 * 60_000, memory: 15 * 60_000, people: 60 * 60_000, cards: 5 * 60_000, report: 60 * 60_000 }

const KEEP_MS = 24 * 60 * 60 * 1000

export const MAX_RESULT_IDS = 200

export function isStale(ref: RouteResultRef, now: Date = new Date()): boolean {
  const at = Date.parse(ref.freshness.at)
  return !Number.isFinite(at) || now.getTime() - at > ref.freshness.staleAfterMs
}

export function kept(ref: RouteResultRef | null, now: Date = new Date()): RouteResultRef | null {
  if (!ref) return null
  const at = Date.parse(ref.freshness.at)
  return Number.isFinite(at) && now.getTime() - at <= KEEP_MS ? ref : null
}

export function presentationOf(prompt: string): Presentation | null {
  const text = prompt.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
  if (/\b(report|chart|graph)\b/.test(text)) return 'report'
  if (!SWITCH.test(text)) return null
  if (/\bcards?\b/.test(text)) return 'cards'
  if (/\b(map|log map)\b/.test(text)) return 'map'
  return null
}

const SWITCH = /(in|on|as|with|into|to)\s+(the\s+|a\s+)?(cards?|crads?|map|log map|report|chart|graph)|show\s+(me\s+)?(them|those|these|it|that|this|everyone|all)(\s+\w+)?\s+(in|as|on)\b/

const DEICTIC: ReadonlySet<string> = new Set(['them', 'those', 'these', 'it', 'that', 'this', 'same', 'instead', 'now', 'please', 'again', 'both', 'all', 'everyone', 'one', 'each', 'there', 'here'])

const PRESENTATION_WORDS: ReadonlySet<string> = new Set(['card', 'cards', 'crads', 'map', 'memory', 'report', 'chart', 'graph', 'view', 'show', 'draw', 'display', 'see', 'as', 'in', 'on', 'with', 'into', 'to', 'the', 'a', 'but', 'just', 'only', 'maybe', 'ok', 'okay', 'me', 'you', 'can', 'could', 'would', 'do', 'does', 'did', 'want', 'too', 'also', 'then'])

export function switchOnly(prompt: string): boolean {
  const words = prompt.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean)
  return words.every((word) => DEICTIC.has(word) || PRESENTATION_WORDS.has(word) || word.length <= 2)
}

export function routeTransition(state: RouteState, event: RouteEvent, now: Date = new Date()): RouteState {
  switch (event.type) {
    case 'CLEAR':
      return { ...routeStart }
    case 'INTENT': {
      const action = event.action ?? null
      const presentation = event.presentation ? { presentation: event.presentation, explicit: true } : null
      return { ...state, stage: 'resolved', action, presentation, delivery: null, fallback: null }
    }
    case 'ACT': {
      if (!state.action) return { ...state, stage: 'fallback', fallback: 'No action was selected, so nothing was loaded: a presentation never authorizes an action.' }
      return { ...state, stage: 'acting', delivery: null, fallback: null }
    }
    case 'PRESENT': {
      const presentation = event.presentation ?? state.presentation?.presentation
      if (!presentation) return state
      const selected = { presentation, explicit: true }
      if (!state.result) return { ...state, presentation: selected, stage: 'fallback', delivery: null, fallback: fallbackText(presentation) }
      const delivery = deliveryFor(state.result, presentation, now)
      return delivery ? { ...state, presentation: selected, stage: 'delivered', delivery, fallback: null } : { ...state, presentation: selected, stage: 'fallback', delivery: null, fallback: fallbackText(presentation) }
    }
    case 'PRIOR': {
      const result = event.result
      if (!result) return { ...state, result: null }
      if (state.presentation) {
        const delivery = deliveryFor(result, state.presentation.presentation, now)
        return delivery ? { ...state, result, stage: 'delivered', delivery, fallback: null } : { ...state, result, stage: 'fallback', delivery: null, fallback: fallbackText(state.presentation.presentation) }
      }
      return { ...state, result }
    }
    default:
      return state
  }
}

export interface ResolveInput {
  prompt: string
  prior?: RouteResultRef | null
  action?: ActionSelection | null
  now?: Date
}

export function resolveRoute(input: ResolveInput): RouteState {
  const now = input.now ?? new Date()
  const presentation = presentationOf(input.prompt)
  const pure = switchOnly(input.prompt)
  const action = input.action && (!presentation || !pure) ? input.action : null
  let state = routeTransition(routeStart, { type: 'INTENT', action, presentation })
  state = routeTransition(state, { type: 'PRIOR', result: kept(input.prior ?? null, now) }, now)
  if (state.action) return routeTransition(state, { type: 'ACT' }, now)
  if (state.presentation && state.stage !== 'delivered' && state.stage !== 'fallback') return routeTransition(state, { type: 'PRESENT' }, now)
  return state
}

export function deliveryFor(ref: RouteResultRef, presentation: Presentation, now: Date = new Date()): RouteDelivery | null {
  const tool = PRESENTATION_TOOLS[presentation]
  if (presentation === 'map') {
    const input = {
      ...(ref.scope.query ? { find: ref.scope.query } : {}),
      ...(ref.scope.person ? { person: ref.scope.person } : {}),
      ...(ref.scope.platform ? { platform: ref.scope.platform } : {}),
    }
    return { presentation, tool, input, ref: ref.id, reused: true, readOnly: true }
  }
  if (presentation === 'cards') {
    const from = ref.recipe?.length ? ref.recipe : recipeOf(ref)
    if (!from.length) return null
    return { presentation, tool, input: { from }, ref: ref.id, reused: true, readOnly: true }
  }
  return null
}

export function recipeOf(ref: RouteResultRef): RecipeLine[] {
  if (ref.kind === 'inbox') return ref.ids.slice(0, 12).map((id) => ({ kind: 'waiting', chat: id, ...(ref.scope.platform ? { platform: ref.scope.platform } : {}), ...(ref.scope.account ? { account: ref.scope.account } : {}) }))
  if (ref.kind === 'people') return ref.ids.slice(0, 12).map((name) => ({ kind: 'person', name }))
  if (ref.kind === 'memory' && ref.scope.query) return [{ kind: 'find', name: ref.scope.query }]
  return []
}

export function fallbackText(presentation: Presentation): string {
  if (presentation === 'report') return 'report is for explicit ad hoc charts, not for redrawing an earlier result. Nothing was read again and no play was loaded: say what to chart, or switch to the cards or the map.'
  return `There is no earlier result to show as ${presentation === 'map' ? 'the map' : 'cards'}. Read the data once first, then every view after that reuses it. Nothing was read and no play was loaded.`
}

export function presentationText(state: RouteState): string {
  const delivery = state.delivery
  if (!delivery || !state.result) return state.fallback ?? ''
  const ref = state.result
  const fresh = isStale(ref) ? 'it may be stale, so say so and offer to read it again' : 'still fresh'
  return [
    `>>> PRESENTATION: ${delivery.tool} draws the same cohort already read (${ref.source}, ${ref.ids.length} ${ref.ids.length === 1 ? 'item' : 'items'}, ${fresh}). Nothing was fetched again and no play was loaded.`,
    `Call ${delivery.tool} ${JSON.stringify(delivery.input)}.`,
    'Changing how it is shown never authorizes an action: send nothing from here.',
  ].join('\n')
}

export function stateDiagram(): string {
  return [
    'stateDiagram-v2',
    '  [*] --> idle',
    '  idle --> resolved: INTENT (action? presentation?)',
    '  resolved --> acting: ACT (only a selected action)',
    '  resolved --> presenting: PRESENT',
    '  presenting --> delivered: PRIOR result (ids, scope and freshness reused)',
    '  presenting --> fallback: no prior result',
    '  acting --> resolved: the play ends',
    '  delivered --> resolved: a new INTENT',
    '  fallback --> resolved: a new INTENT',
    '  resolved --> idle: CLEAR',
  ].join('\n')
}

const ID_KEYS = ['conversationId', 'chatId', 'conversation', 'chat', 'id', 'key', 'personKey', 'handle', 'name']

const COHORT_TOOLS: Readonly<Record<string, ResultKind>> = {
  inboxWaiting: 'inbox',
  inboxPending: 'inbox',
  twitterDms: 'inbox',
  discordChats: 'inbox',
  slackChats: 'inbox',
  instagramDms: 'inbox',
  chatsList: 'inbox',
  people: 'people',
  peopleShow: 'people',
  search: 'memory',
  memorySearch: 'memory',
  logMap: 'memory',
  showCards: 'cards',
  report: 'report',
}

function idsIn(value: unknown, out: string[], seen: Set<string>, depth = 0): void {
  if (depth > 6 || out.length >= MAX_RESULT_IDS || value === null || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const each of value) idsIn(each, out, seen, depth + 1)
    return
  }
  const row = value as Record<string, unknown>
  if (!Array.isArray(row)) {
    const found = ID_KEYS.map((key) => row[key]).find((each): each is string => typeof each === 'string' && each.trim().length > 0)
    if (found && !seen.has(found)) {
      seen.add(found)
      out.push(found)
    }
  }
  for (const each of Object.values(row)) if (Array.isArray(each) || (each && typeof each === 'object')) idsIn(each, out, seen, depth + 1)
}

function wordsOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function scopeOfInput(input: unknown): ResultScope {
  const given = (input ?? {}) as Record<string, unknown>
  const scope: ResultScope = {
    ...(wordsOf(given.platform) ? { platform: wordsOf(given.platform) } : {}),
    ...(wordsOf(given.account) ? { account: wordsOf(given.account) } : {}),
    ...(wordsOf(given.chat) ?? wordsOf(given.channel) ?? wordsOf(given.conversationId) ? { chat: wordsOf(given.chat) ?? wordsOf(given.channel) ?? wordsOf(given.conversationId) } : {}),
    ...(wordsOf(given.person) ?? wordsOf(given.with) ?? wordsOf(given.handle) ? { person: wordsOf(given.person) ?? wordsOf(given.with) ?? wordsOf(given.handle) } : {}),
    ...(wordsOf(given.query) ?? wordsOf(given.find) ? { query: wordsOf(given.query) ?? wordsOf(given.find) } : {}),
  }
  return scope
}

function recipeFromInput(input: unknown): RecipeLine[] {
  const from = (input as Record<string, unknown> | null | undefined)?.from
  if (!Array.isArray(from)) return []
  return from
    .filter((each): each is Record<string, unknown> => Boolean(each) && typeof each === 'object' && ['waiting', 'person', 'promise', 'find'].includes(String((each as Record<string, unknown>).kind)))
    .map((each) => ({ kind: each.kind as RecipeLine['kind'], ...(wordsOf(each.name) ? { name: wordsOf(each.name) } : {}), ...(wordsOf(each.chat) ? { chat: wordsOf(each.chat) } : {}), ...(wordsOf(each.platform) ? { platform: wordsOf(each.platform) } : {}), ...(wordsOf(each.account) ? { account: wordsOf(each.account) } : {}) }))
}

export function resultOfTool(name: string, input: unknown, result: { structuredContent?: unknown }, now: Date = new Date()): RouteResultRef | null {
  const kind = COHORT_TOOLS[name]
  if (!kind) return null
  const ids: string[] = []
  idsIn(result.structuredContent, ids, new Set())
  const scope = scopeOfInput(input)
  if (!ids.length && !scope.query && !scope.person && !scope.chat && kind !== 'report') return null
  const structured = (result.structuredContent ?? {}) as Record<string, unknown>
  const count = [structured.total, structured.count, structured.shown].find((each): each is number => typeof each === 'number' && Number.isFinite(each))
  const shown = ids.length
  const total = count ?? (ids.length || null)
  const presentation: Presentation | undefined = name === 'logMap' ? 'map' : name === 'showCards' ? 'cards' : name === 'report' ? 'report' : undefined
  const recipe = recipeFromInput(input)
  return {
    id: [kind, scope.platform, scope.account, name, ids.slice(0, 3).join(',')].filter(Boolean).join('|').slice(0, 120) || `${kind}|${name}`,
    source: name,
    kind,
    scope,
    ids,
    freshness: { at: now.toISOString(), staleAfterMs: FRESH_MS[kind] },
    coverage: { shown, total, complete: total === null || shown >= total },
    cursor: { next: wordsOf(structured.nextCursor) ?? wordsOf(structured.cursor) ?? wordsOf(structured.next) ?? null },
    ...(presentation ? { presentation } : {}),
    ...(recipe.length ? { recipe } : {}),
  }
}

export function resultOfView(view: { id: string; block: string; reads: readonly string[] }, prompt: string, now: Date = new Date()): RouteResultRef {
  const scope = scopeOfInput({ query: prompt })
  return {
    id: `people|${view.id}`,
    source: view.id,
    kind: 'people',
    scope,
    ids: [],
    freshness: { at: now.toISOString(), staleAfterMs: FRESH_MS.people },
    coverage: { shown: 0, total: null, complete: false },
    cursor: { next: null },
    recipe: [],
  }
}
