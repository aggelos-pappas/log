import { describe, expect, test } from 'bun:test'
import { homeOf, localClock } from './index'

const day = (iso: string) => iso.slice(0, 10)

const galway = { accountName: 'galwayOne', homeCountry: 'IE', homeCity: 'Galway' }

describe('homeOf: one table, refused when unknown', () => {
  test('pins the locale, Facebook UI locale and timezone per country', () => {
    expect(homeOf(galway)).toEqual({
      ok: true,
      home: {
        country: 'IE',
        city: 'Galway',
        locale: 'en-IE',
        facebookLocale: 'en_GB',
        timezone: 'Europe/Dublin',
        coordinates: { latitude: 53.2707, longitude: -9.0568 }
      }
    })
    expect(homeOf({ ...galway, homeCity: 'Oughterard' })).toMatchObject({ ok: true, home: { timezone: 'Europe/Dublin', coordinates: null } })
    expect(homeOf({ ...galway, homeCountry: 'GB', homeCity: 'Manchester' })).toMatchObject({ ok: true, home: { locale: 'en-GB', timezone: 'Europe/London' } })
  })

  test('countries with several zones need a known city', () => {
    expect(homeOf({ ...galway, homeCountry: 'US', homeCity: 'Seattle' })).toMatchObject({ ok: true, home: { locale: 'en-US', timezone: 'America/Los_Angeles' } })
    expect(homeOf({ ...galway, homeCountry: 'CA', homeCity: 'Toronto' })).toMatchObject({ ok: true, home: { locale: 'en-CA', timezone: 'America/Toronto' } })
    expect(homeOf({ ...galway, homeCountry: 'US', homeCity: 'Smallville' })).toMatchObject({ ok: false, code: 'noHomeTimezone' })
    expect(homeOf({ ...galway, homeCountry: 'AU', homeCity: null })).toMatchObject({ ok: false, code: 'noHomeTimezone' })
  })

  test('a country not in the table is refused, never given a random language', () => {
    expect(homeOf({ ...galway, homeCountry: 'VN', homeCity: 'Hanoi' })).toMatchObject({ ok: false, code: 'noHomeLocale' })
    expect(homeOf({ ...galway, homeCountry: null })).toMatchObject({ ok: false, code: 'noHomeLocale' })
  })
})

describe('local time (DST-correct through Intl)', () => {
  test('Galway is UTC+1 in summer and UTC+0 in winter; the date is the local one', () => {
    expect(localClock(new Date('2026-10-18T07:30:00Z'), 'Europe/Dublin')).toEqual({ date: day('2026-10-18T07:30:00Z'), hour: 8.5, label: '08:30' })
    expect(localClock(new Date('2026-12-01T07:30:00Z'), 'Europe/Dublin')).toEqual({ date: day('2026-12-01T07:30:00Z'), hour: 7.5, label: '07:30' })
    expect(localClock(new Date('2026-10-18T23:30:00Z'), 'Australia/Sydney').date).toBe(day('2026-10-19T00:00:00Z'))
  })
})
