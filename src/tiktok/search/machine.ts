import { assign, createActor, fromPromise, setup, toPromise } from 'xstate'
import type { CommandResult } from '../../cli/runner/types'

export function runSearch(search: () => Promise<CommandResult>) {
  const machine = setup({
    actors: { search: fromPromise(search) },
    types: {} as { context: { result: CommandResult }; output: CommandResult },
  }).createMachine({
    id: 'tiktokSearch',
    initial: 'searching',
    context: { result: { code: 1, error: 'commandFailed', stderr: 'Search did not complete' } },
    states: {
      searching: { invoke: { src: 'search', onDone: { target: 'done', actions: assign({ result: ({ event }) => event.output }) } } },
      done: { type: 'final' },
    },
    output: ({ context }) => context.result,
  })
  return toPromise(createActor(machine).start())
}
