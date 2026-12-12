import { createActor, setup } from 'xstate'

export const pushLifeMachine = setup({
  types: {} as { events: { type: 'lifeOver' } | { type: 'stop' }; input: { lifeMs: number | null } ; context: { lifeMs: number | null } },
  delays: { life: ({ context }) => context.lifeMs ?? 2 ** 31 - 1 },
  guards: { hasLife: ({ context }) => context.lifeMs !== null },
}).createMachine({
  id: 'pushLife',
  context: ({ input }) => ({ lifeMs: input.lifeMs }),
  initial: 'pushing',
  states: {
    pushing: {
      after: { life: { guard: 'hasLife', target: 'rearming' } },
      on: { lifeOver: 'rearming', stop: 'stopped' },
    },
    rearming: { type: 'final' },
    stopped: { type: 'final' },
  },
})

export function startPushLife(lifeMs: number | null, onEnd: (state: 'rearming' | 'stopped') => void) {
  const actor = createActor(pushLifeMachine, { input: { lifeMs } })
  actor.subscribe((snapshot) => {
    if (snapshot.status === 'done') onEnd(snapshot.value as 'rearming' | 'stopped')
  })
  actor.start()
  return actor
}
