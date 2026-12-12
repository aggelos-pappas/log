import { describe, expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../storage/schema/index'
import { buildGraph } from '../graph/index'
import { MACHINE_NOW, MACHINE_TARGET, seedMachineWorld } from './fixtures/machineWorld'
import { DISCORD_CHANNELS, DISCORD_GROUP, DISCORD_PEOPLE, DISCORD_SERVER, seedDiscordWorld } from './fixtures/discordWorld'
import { LADDERS, machineText as machineTextOf, relateMachine, standingOf } from './index'
import type { MachineAnswer, StageEvidence, StateMachineBlock } from './index'


const daysAgo = (d: number): number => MACHINE_NOW - d * 86_400_000

const world = (() => {
  const path = join(mkdtempSync(join(tmpdir(), 'relateMachine-')), 'log.db')
  seedMachineWorld(openDatabase(path))
  buildGraph(path, new Date(MACHINE_NOW))
  return path
})()

function blockOf(answer: MachineAnswer): StateMachineBlock {
  if (!answer.ok) throw new Error(`${answer.code}: ${answer.problem}`)
  return answer.block
}

const evidence = (over: Partial<StageEvidence>): StageEvidence => ({ key: 'twitter:1', personId: null, platform: 'twitter', handle: 'someone', name: null, ring: null, followedAt: null, follows: false, nearAt: null, near: [], engagedAt: null, engagedHow: null, theyWroteAt: null, youWroteAt: null, lastAt: null, ...over })

describe('where a relationship stands, from the fixture events', () => {
  test('walks one person through every state in the order the events happened, timestamped from log.db', async () => {
    const block = blockOf(await relateMachine({ person: 'ivy_ops' }, world, MACHINE_NOW))
    expect(block.view).toBe('person')
    expect(block.states.find((s) => s.current)?.id).toBe('inConversation')
    const taken = block.transitions.filter((t) => t.taken).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    expect(taken.map((t) => [t.id, t.at, t.note])).toEqual([
      ['follow', daysAgo(20), 'they followed you'],
      ['like', daysAgo(15), 'in Agent Builders'],
      ['reply', daysAgo(10), 'they liked your post'],
      ['dm', daysAgo(5), 'you DMed them'],
      ['theyReplied', daysAgo(4), 'they replied'],
    ])
    expect(block.transitions.some((t) => t.next)).toBe(false)
  })

  test('puts someone you wrote to who never answered at "you reached out", with their reply as the next move', async () => {
    const block = blockOf(await relateMachine({ person: '@nora_writes' }, world, MACHINE_NOW))
    expect(block.states.find((s) => s.current)?.id).toBe('reachedOut')
    expect(block.transitions.find((t) => t.next)).toMatchObject({ id: 'theyReplied', tool: 'twitterDms', note: 'waiting on them' })
  })

  test('names the owner\'s next move with its log tool: answer a DM left waiting, or DM someone who only engaged', async () => {
    expect(blockOf(await relateMachine({ person: 'tom_builds' }, world, MACHINE_NOW)).transitions.find((t) => t.next)).toMatchObject({ id: 'answer', tool: 'twitterDm', from: 'engaged', to: 'inConversation' })
    const linus = blockOf(await relateMachine({ person: 'linus_k' }, world, MACHINE_NOW))
    expect(linus.states.find((s) => s.current)?.id).toBe('engaged')
    expect(linus.transitions.find((t) => t.next)).toMatchObject({ id: 'dm', tool: 'twitterDm' })
  })

  test('reads the network map ring when log.db has no events for someone, and uses the platform for the tool', async () => {
    expect(standingOf(evidence({ ring: 3 })).stage).toBe('followsYou')
    expect(standingOf(evidence({ ring: 2 })).stage).toBe('nearYou')
    expect(standingOf(evidence({})).stage).toBe('new')
    expect(standingOf(evidence({ theyWroteAt: 5, youWroteAt: 3 })).steps.map((s) => s.event)).toEqual(['you DMed them', 'they replied'])
  })

  test('refuses with a code when nobody matches', async () => {
    expect(await relateMachine({ person: 'nobody_here_at_all' }, world, MACHINE_NOW)).toMatchObject({ ok: false, code: 'relateMachineNobody' })
  })
})

describe('the route to someone through people the owner knows', () => {
  test('goes through the connector the owner talks to who shares their circle and mentioned them, then the next one', async () => {
    const block = blockOf(await relateMachine({ to: MACHINE_TARGET }, world, MACHINE_NOW))
    expect(block.view).toBe('route')
    expect(block.states.map((s) => s.label)).toEqual(['You', '@ada_codes', '@maya_ml', `@${MACHINE_TARGET}`])
    expect(block.states[0].current).toBe(true)
    expect(block.states[1]).toMatchObject({ note: 'In conversation' })
    expect(block.states[1].chips).toContain('mentioned them ×2')
    expect(block.transitions.find((t) => t.next)).toMatchObject({ id: 'ask1', from: 'you', to: 'via1', tool: 'twitterDm' })
    expect(block.transitions.find((t) => t.id === 'direct')).toMatchObject({ event: 'cold opener', dashed: true })
  })
})

describe('the whole network as the machine', () => {
  test('counts everyone once per state and flags the ones gone quiet', async () => {
    const block = blockOf(await relateMachine({ view: 'network' }, world, MACHINE_NOW))
    const counts = Object.fromEntries(block.states.map((s) => [s.id, s.count]))
    expect(counts).toEqual({ new: 1, followsYou: 1, nearYou: 2, engaged: 4, reachedOut: 1, inConversation: 4 })
    expect(block.states.find((s) => s.id === 'reachedOut')?.chips).toEqual(['1 quiet 14d+'])
    expect(block.states.find((s) => s.id === 'reachedOut')?.people?.map((p) => p.handle)).toEqual(['nora_writes'])
    expect(block.states.find((s) => s.id === 'reachedOut')?.people?.[0].quiet).toBe(true)
    expect(block.transitions.find((t) => t.id === 'theyReplied')?.count).toBe(1)
  })
})

describe('one person across platforms, and the platform filter', () => {
  const linkedWorld = (() => {
    const path = join(mkdtempSync(join(tmpdir(), 'relateMachineLinked-')), 'log.db')
    const db = openDatabase(path)
    seedMachineWorld(db)
    const at = new Date(MACHINE_NOW).toISOString()
    db.prepare('INSERT INTO persons (personId, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)').run('personGrace', 'Grace', at, at)
    for (const [platform, userId] of [['twitter', '2000000002'], ['discord', '9000000002']]) db.prepare("INSERT INTO identityLinks (personId, platform, userId, evidence, linkedBy, linkedAt, linkedEventId) VALUES ('personGrace', ?, ?, NULL, 'owner', ?, ?)").run(platform, userId, at, `link${platform}`)
    buildGraph(path, new Date(MACHINE_NOW))
    return path
  })()

  test('computes a linked person from every linked account, tags each move with its platform and lists the accounts', async () => {
    const block = blockOf(await relateMachine({ person: 'grace_ships' }, linkedWorld, MACHINE_NOW))
    expect(block.accounts?.filter((a) => a.link === 'linked').map((a) => a.platform).sort()).toEqual(['discord', 'twitter'])
    const taken = block.transitions.filter((t) => t.taken)
    expect(taken.length).toBeGreaterThan(0)
    for (const t of taken) expect(['twitter', 'discord']).toContain(t.platform ?? '')
    expect(block.platforms?.map((p) => p.platform)).toEqual(['all', 'twitter', 'discord'])
    expect(machineTextOf(block)).toMatch(/Accounts: @grace_ships on (twitter|discord), @grace_ships on (twitter|discord)/)
    for (const t of taken) if (t.tool) expect(t.tool.startsWith(t.platform!)).toBe(true)
  })

  test('shows a same-handle account that nobody linked as a suggested link and never merges it', async () => {
    const block = blockOf(await relateMachine({ person: 'grace_ships' }, world, MACHINE_NOW))
    expect(block.accounts?.length).toBe(2)
    const linked = block.accounts!.find((a) => a.link === 'linked')!
    const suggested = block.accounts!.find((a) => a.link === 'suggested')!
    expect(new Set([linked.platform, suggested.platform])).toEqual(new Set(['twitter', 'discord']))
    expect(block.platforms).toBeUndefined()
    expect(machineTextOf(block)).toContain(`Suggested link, not merged: @grace_ships on ${suggested.platform}`)
  })

  test('reads platform:handle as that platform and that handle, the way people show does, never as a person named after the platform', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'relateMachinePlatformHandle-')), 'log.db')
    const db = openDatabase(path)
    seedMachineWorld(db)
    const at = new Date(MACHINE_NOW).toISOString()
    db.prepare("INSERT INTO identities (platform, userId, handle, displayName, firstSeenAt, lastSeenAt) VALUES ('discord', '9000000099', 'Discord', 'Discord', ?, ?)").run(at, at)
    buildGraph(path, new Date(MACHINE_NOW))
    for (const platform of ['discord', 'twitter']) {
      const block = blockOf(await relateMachine({ person: `${platform}:grace_ships` }, path, MACHINE_NOW))
      expect(block.accounts?.find((a) => a.link === 'linked')).toEqual({ platform, handle: 'grace_ships', link: 'linked' })
      expect(machineTextOf(block)).not.toContain('@Discord')
    }
    expect(blockOf(await relateMachine({ person: 'discord:@grace_ships' }, path, MACHINE_NOW)).accounts?.find((a) => a.link === 'linked')?.platform).toBe('discord')
    const nobody = await relateMachine({ person: 'discord:ivy_ops' }, path, MACHINE_NOW)
    expect(nobody.ok ? null : nobody.code).toBe('relateMachineNobody')
  })

  test('filters the network by platform and keeps a count per platform', async () => {
    const all = blockOf(await relateMachine({ view: 'network' }, world, MACHINE_NOW))
    const views = new Map((all.platforms ?? []).map((v) => [v.platform, v]))
    expect([...views.keys()]).toEqual(['all', 'twitter', 'discord'])
    const sum = (v: { states: { count?: number }[] }) => v.states.reduce((n, st) => n + (st.count ?? 0), 0)
    expect(sum(views.get('twitter')!) + sum(views.get('discord')!)).toBe(views.get('twitter')!.count + views.get('discord')!.count)
    const discord = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, world, MACHINE_NOW))
    expect(discord.platform).toBe('discord')
    expect(sum(discord)).toBe(views.get('discord')!.count)
  })
})

describe('each platform has its own states and moves', () => {
  const discordWorld = (linkX: boolean) => {
    const path = join(mkdtempSync(join(tmpdir(), 'relateMachineDiscord-')), 'log.db')
    seedDiscordWorld(openDatabase(path), linkX)
    buildGraph(path, new Date(MACHINE_NOW))
    return path
  }
  const plain = discordWorld(false)
  const linked = discordWorld(true)
  const discordIds = LADDERS.discord.states.map((s) => s.id)
  const xOnly = LADDERS.twitter.states.filter((s) => !discordIds.includes(s.id))
  const xOnlyWords = [...xOnly.map((s) => s.label), 'Talks to your followers', 'Follows you']
  const p = DISCORD_PEOPLE

  test('a Discord regular who shares a server and a channel, DMed the owner and got an answer walks the Discord states only, named after the real server and channel', async () => {
    const block = blockOf(await relateMachine({ person: `discord:${p.regular.handle}` }, plain, MACHINE_NOW))
    expect(block.states.map((s) => s.id)).toEqual(discordIds)
    for (const st of block.states) expect(xOnlyWords).not.toContain(st.label)
    for (const word of xOnlyWords) expect(machineTextOf(block)).not.toContain(word)
    expect(block.states.find((s) => s.current)?.id).toBe('inConversation')
    const state = (id: string) => block.states.find((s) => s.id === id)!
    expect(state('sharesServer').note).toContain(DISCORD_SERVER.name)
    expect(state('sameChannel').note).toContain(`#${DISCORD_CHANNELS.talk.name}`)
    expect(state('dmOpened').chips).toContain('opened by them')
    expect(state('mentioned').visited).toBe(false)
    expect(state('sameChannel').details?.find((d) => d.label === 'Could introduce')?.value).toContain(`@${p.introducer.handle}`)
    const taken = block.transitions.filter((t) => t.taken).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    expect(taken.map((t) => [t.from, t.to])).toEqual([['new', 'sharesServer'], ['sharesServer', 'sameChannel'], ['sameChannel', 'dmOpened'], ['dmOpened', 'inConversation']])
    expect(taken.map((t) => t.note)).toEqual([`in ${DISCORD_SERVER.name}`, `you both write in #${DISCORD_CHANNELS.talk.name}`, 'they DMed you', 'you answered'])
    for (const t of block.transitions) if (t.tool) expect(t.tool.startsWith('discord')).toBe(true)
  })

  test('the next Discord move uses Discord tools: write in their channel, DM someone who replied in a channel, or wait on a DM the owner opened', async () => {
    const lurker = blockOf(await relateMachine({ person: `discord:${p.lurker.handle}` }, plain, MACHINE_NOW))
    expect(lurker.states.find((s) => s.current)?.id).toBe('sharesServer')
    expect(lurker.states.find((s) => s.id === 'sharesServer')?.note).toContain(DISCORD_SERVER.name)
    expect(lurker.transitions.find((t) => t.next)).toMatchObject({ id: 'write', tool: 'discordSend', to: 'sameChannel' })
    const replier = blockOf(await relateMachine({ person: `discord:${p.replier.handle}` }, plain, MACHINE_NOW))
    expect(replier.states.find((s) => s.current)?.id).toBe('mentioned')
    expect(replier.transitions.find((t) => t.taken && t.to === 'mentioned')?.note).toBe(`they replied to or mentioned you in #${DISCORD_CHANNELS.talk.name}`)
    expect(replier.transitions.find((t) => t.next)).toMatchObject({ id: 'dm', tool: 'discordSend' })
    const waiting = blockOf(await relateMachine({ person: `discord:${p.waiting.handle}` }, plain, MACHINE_NOW))
    expect(waiting.states.find((s) => s.current)).toMatchObject({ id: 'dmOpened', chips: ['opened by you'] })
    expect(waiting.transitions.find((t) => t.next)).toMatchObject({ id: 'theyReplied', tool: 'discordRead', note: 'waiting on them' })
  })

  test('every platform ladder keeps its states as data: a final conversation where DMs exist, and every tool belongs to its platform', () => {
    for (const [platform, ladder] of Object.entries(LADDERS)) {
      const ids = new Set(ladder.states.map((s) => s.id))
      for (const e of ladder.edges) expect(ids.has(e.from) && ids.has(e.to)).toBe(true)
      if (platform !== 'all') for (const tool of Object.values(ladder.tools)) expect(tool!.startsWith(platform)).toBe(true)
    }
    for (const platform of ['discord', 'instagram', 'slack', 'facebook'] as const) expect(LADDERS[platform].states.some((s) => s.signals.includes('follows'))).toBe(false)
    expect(LADDERS.twitter.states.some((s) => s.signals.includes('follows'))).toBe(true)
  })

  test('a linked person shows each platform as its own lane joined on the person, standing where they are furthest along', async () => {
    const block = blockOf(await relateMachine({ person: `discord:${p.regular.handle}` }, linked, MACHINE_NOW))
    expect(block.platforms?.map((v) => v.platform)).toEqual(['all', 'twitter', 'discord'])
    expect(block.states.filter((s) => s.initial).map((s) => s.id)).toEqual(['new'])
    const lane = (platform: string) => block.states.filter((s) => s.platform === platform).map((s) => s.id.slice(platform.length + 1))
    expect(lane('discord')).toEqual(discordIds.slice(1))
    expect(lane('twitter')).toEqual(LADDERS.twitter.states.slice(1).map((s) => s.id))
    expect(block.states.filter((s) => s.current).map((s) => s.id)).toEqual(['discord.inConversation'])
    expect(block.states.find((s) => s.id === 'twitter.engaged')?.chips?.[0]).toBe('here')
    for (const t of block.transitions) for (const id of [t.from, t.to]) if (id !== 'new') expect(id.startsWith(`${t.platform}.`)).toBe(true)
    for (const t of block.transitions) if (t.tool) expect(t.tool.startsWith(t.platform!)).toBe(true)
    expect(block.summary).toContain('furthest along on Discord')
    const discordOnly = block.platforms!.find((v) => v.platform === 'discord')!
    expect(discordOnly.states.map((s) => s.id)).toEqual(discordIds)
  })

  test('the Discord network counts people in the Discord states', async () => {
    const block = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, plain, MACHINE_NOW))
    expect(block.states.map((s) => s.id)).toEqual(discordIds)
    expect(block.states.find((s) => s.id === 'mentioned')?.count).toBeGreaterThan(0)
  })

  test('each cell shows the people standing there as avatar initials and handles, who matters most first, with their lasting facts and next move, and +N more for the rest', async () => {
    const block = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, plain, MACHINE_NOW))
    const talking = block.states.find((s) => s.id === 'inConversation')!
    const sky = talking.people!.find((x) => x.handle === p.regular.handle)!
    expect(sky).toMatchObject({ initials: 'SD', platform: 'discord' })
    expect(sky.facts?.map((f) => f.slot)).toEqual(expect.arrayContaining(['promisedByThem', 'job']))
    expect(sky.facts?.find((f) => f.slot === 'promisedByThem')?.quote).toContain('teardown')
    expect(sky.facts?.[0].at.slice(0, 4)).toBe(String(new Date(MACHINE_NOW).getUTCFullYear()))
    expect(talking.people![0].handle).toBe(p.regular.handle)
    const waiting = block.states.find((s) => s.id === 'dmOpened')!.people!.find((x) => x.handle === p.waiting.handle)!
    expect(waiting).toMatchObject({ next: 'they replied', tool: 'discordRead' })
    const text = machineTextOf(block)
    expect(text).toContain(`@${p.regular.handle} — promisedByThem: "send you the teardown by friday, promised"`)
    expect(text).toContain('· next: they replied with discordRead')
  })

  test('a limit above what a cell can hold is capped, so the view still draws', async () => {
    const block = blockOf(await relateMachine({ view: 'network', platform: 'discord', limit: 12 }, plain, MACHINE_NOW))
    for (const state of block.states) expect((state.people ?? []).length).toBeLessThanOrEqual(6)
  })

  test('a page of one state asks for the next people with state and cursor, and a quiet page asks for the ones gone quiet', async () => {
    const full = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, plain, MACHINE_NOW))
    const mentioned = full.states.find((s) => s.id === 'mentioned')!
    expect(mentioned.people!.length).toBeGreaterThan(1)
    const first = blockOf(await relateMachine({ view: 'network', platform: 'discord', state: 'mentioned', limit: 1 }, plain, MACHINE_NOW))
    expect(first.states.map((s) => s.id)).toEqual(['mentioned'])
    expect(first.states[0].people).toHaveLength(1)
    expect(first.states[0].peopleMore).toBe(mentioned.people!.length - 1)
    const next = blockOf(await relateMachine({ view: 'network', platform: 'discord', state: 'mentioned', limit: 1, cursor: 1 }, plain, MACHINE_NOW))
    expect(next.states[0].people![0].key).not.toBe(first.states[0].people![0].key)
    for (const t of first.transitions) expect([t.from, t.to]).toContain('mentioned')
    const quiet = blockOf(await relateMachine({ view: 'network', platform: 'discord', state: 'mentioned', quiet: true }, plain, MACHINE_NOW))
    for (const person of quiet.states[0].people ?? []) expect(person.quiet).toBe(true)
  })

  test('bots and the platform account itself are not people in the network, and a human whose name holds the word after another stays', async () => {
    const block = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, plain, MACHINE_NOW))
    const handles = block.states.flatMap((s) => s.people ?? []).map((x) => x.handle)
    expect(handles).not.toContain(p.bot.handle)
    expect(handles).not.toContain(p.system.handle)
    expect(handles).toContain(p.human.handle)
    const everyone = (openDatabase(plain).prepare("SELECT COUNT(*) AS n FROM identities WHERE platform = 'discord'").get() as { n: number }).n
    expect(block.states.reduce((n, s) => n + (s.count ?? 0), 0)).toBe(everyone - 2)
    expect(blockOf(await relateMachine({ person: `discord:${p.bot.handle}` }, plain, MACHINE_NOW)).states.find((s) => s.current)).toBeTruthy()
  })

  test('a group DM is its own room: it never stands anyone at "Same channel" and its name carries no hash', async () => {
    const quiet = blockOf(await relateMachine({ person: `discord:${p.groupQuiet.handle}` }, plain, MACHINE_NOW))
    expect(quiet.states.find((s) => s.current)?.id).toBe('new')
    expect(quiet.transitions.some((t) => t.taken && t.id === 'write')).toBe(false)
    const talker = blockOf(await relateMachine({ person: `discord:${p.groupTalker.handle}` }, plain, MACHINE_NOW))
    expect(talker.states.find((s) => s.current)?.id).toBe('mentioned')
    expect(machineTextOf(talker)).toContain(`in ${DISCORD_GROUP.name}`)
    expect(machineTextOf(talker)).not.toContain(`#${DISCORD_GROUP.name}`)
  })

  test('the network counts each transition by who made it, so "they DMed you" agrees with the person view', async () => {
    const theirs = blockOf(await relateMachine({ person: `discord:${p.firstDm.handle}` }, plain, MACHINE_NOW))
    expect(theirs.states.find((s) => s.current)?.id).toBe('dmOpened')
    expect(theirs.transitions.find((t) => t.taken && t.id === 'theyDmed')).toMatchObject({ from: 'new', to: 'dmOpened', note: 'they DMed you' })
    expect(theirs.transitions.some((t) => t.taken && t.id === 'dmNew')).toBe(false)
    const network = blockOf(await relateMachine({ view: 'network', platform: 'discord' }, plain, MACHINE_NOW))
    expect(network.transitions.find((t) => t.id === 'theyDmed')?.count).toBeGreaterThan(0)
    expect(network.transitions.find((t) => t.id === 'dmNew')?.count).toBe(1)
    expect(network.transitions.find((t) => t.id === 'theyReplied')?.count).toBe(0)
    const inConversation = blockOf(await relateMachine({ person: `discord:${p.regular.handle}` }, plain, MACHINE_NOW))
    const into = inConversation.transitions.find((t) => t.taken && t.to === 'dmOpened')!
    expect(into.event).toBe('they DMed you')
    expect(into.by).toBe('them')
    expect(network.transitions.find((t) => t.id === into.id)?.count).toBeGreaterThan(0)
  })
})
