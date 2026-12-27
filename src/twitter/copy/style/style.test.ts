import { describe, expect, test } from 'bun:test'
import { copyStyleOf, styleProblems } from './index'

describe('the house style', () => {
  test('lowercase copy with no commas, full stops or dashes passes, and urls are exempt', () => {
    expect(styleProblems('love this one https://x.com/a/status/1')).toEqual([])
  })

  test('a capital may open any line, and only there', () => {
    expect(styleProblems('Mad that\nqwen in 24kb')).toEqual([])
    expect(styleProblems('mad that\nQwen in 24kb')).toEqual([])
    expect(styleProblems('https://x.com/a/status/1\nGoing through 25 of them')).toEqual([])
    expect(styleProblems('Mad that Qwen fits')).toEqual(['uppercase characters: Q'])
  })

  test('a version number and an address keep their dots, a real full stop is still caught', () => {
    expect(styleProblems('upgrade express to 4.21.2 its on 4.17.1 now')).toEqual([])
    expect(styleProblems('your site example.com and the repo github.com/you/app')).toEqual([])
    expect(styleProblems('bump to v2.0 then node.js 20 is fine')).toEqual([])
    expect(styleProblems('fixed in 1.2.3. now it breaks')).toEqual(['full stop (.)'])
  })

  test('each broken rule is named', () => {
    expect(styleProblems('Nice, really. Great — yes; ok – no')).toEqual(['uppercase characters: G', 'comma (,)', 'semicolon (;)', 'full stop (.)', 'em dash (—)', 'en dash (–)'])
  })
})

describe('copy styles per account', () => {
  test('an empty style is the house style', () => {
    expect(styleProblems('nice Yes', null)).toEqual(['uppercase characters: Y'])
    expect(copyStyleOf('')?.name).toBe('house')
  })

  test('an unknown style is a problem of its own', () => {
    expect(styleProblems('fine', 'shouty')).toEqual(['unknown copy style "shouty" (known: house)'])
    expect(copyStyleOf('shouty')).toBeNull()
  })
})
