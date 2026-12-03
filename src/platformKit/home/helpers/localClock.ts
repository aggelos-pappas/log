import type { LocalClock } from '../types'

export function localClock(now: Date, timezone: string): LocalClock {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value])
  )
  const hours = Number(parts.hour) % 24
  const minutes = Number(parts.minute)
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: hours + minutes / 60,
    label: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  }
}
