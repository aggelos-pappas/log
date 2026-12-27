import { isBusy, whenFree } from '../../../../inbox/store/index'
import type { KeptWrites } from '../types'
import { HOLD_AFTER_BUSY_MS } from '../types'

export function keptWrites(nowMs: () => number = Date.now): KeptWrites {
  const waiting: (() => void)[] = []
  let busyAt = Number.NEGATIVE_INFINITY
  const writeAll = () => {
    while (waiting.length) {
      waiting[0]!()
      waiting.shift()
    }
  }
  const retry = () => {
    if (!waiting.length || nowMs() - busyAt < HOLD_AFTER_BUSY_MS) return
    try {
      writeAll()
    } catch (error) {
      if (!isBusy(error)) {
        waiting.shift()
        throw error
      }
      busyAt = nowMs()
    }
  }
  return {
    write: (work) => {
      waiting.push(work)
      retry()
    },
    retry,
    settle: (sleep) => whenFree(writeAll, sleep),
    held: () => waiting.length,
  }
}

export function orWhenBusy<T>(work: () => T, busy: T): T {
  try {
    return work()
  } catch (error) {
    if (!isBusy(error)) throw error
    return busy
  }
}
