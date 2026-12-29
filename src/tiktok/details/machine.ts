import { assign, createActor, fromPromise, setup, toPromise } from 'xstate'
import type { CommandResult } from '../../cli/runner/types'

type Discovery = { links: string[]; search: { complete?: boolean; stopped?: string } | null } | { refusal: CommandResult }
type Scrape = {
  discover: () => Promise<Discovery>
  extract: (discovery: Exclude<Discovery, { refusal: CommandResult }>) => CommandResult | Promise<CommandResult>
}

const machine = setup({
  types: {} as { input: Scrape; context: Scrape & { discovery?: Discovery; result?: CommandResult }; output: CommandResult },
  actors: {
    discover: fromPromise(({ input }: { input: Scrape }) => input.discover()),
    extract: fromPromise(async ({ input }: { input: Scrape & { discovery: Discovery } }) =>
      'refusal' in input.discovery ? input.discovery.refusal : input.extract(input.discovery)),
  },
  actions: {
    saveDiscovery: assign({ discovery: (_args, discovery: Discovery) => discovery }),
    saveResult: assign({ result: (_args, result: CommandResult) => result }),
  },
}).createMachine({
  id: 'tiktokScrape',
  context: ({ input }) => ({ ...input }),
  initial: 'discovering',
  states: {
    discovering: {
      invoke: {
        src: 'discover',
        input: ({ context }) => context,
        onDone: { target: 'extracting', actions: { type: 'saveDiscovery', params: ({ event }) => event.output } },
      },
    },
    extracting: {
      invoke: {
        src: 'extract',
        input: ({ context }) => ({ ...context, discovery: context.discovery! }),
        onDone: { target: 'done', actions: { type: 'saveResult', params: ({ event }) => event.output } },
      },
    },
    done: { type: 'final' },
  },
  output: ({ context }) => context.result!,
})

export function runScrape(input: Scrape) {
  return toPromise(createActor(machine, { input }).start())
}
