import { expect, test } from 'bun:test'
import { threadLinks } from './threadLinks'

test('finds GFM bare URLs, angle links and labeled links at exact offsets', () => {
  const text = 'Look https://example.test/post, then [**docs**](https://example.test/docs) or <https://example.test/next>.'
  const links = threadLinks(text)
  expect(links.map((link) => link.href)).toEqual(['https://example.test/post', 'https://example.test/docs', 'https://example.test/next'])
  expect(links[1].text).toBe('docs')
  expect(text.slice(links[0].start, links[0].end)).toBe('https://example.test/post')
})

test('leaves code, active schemes, credentials and raw HTML inert', () => {
  expect(threadLinks('`https://example.test/code` [bad](javascript:alert) [private](https://user:pass@example.test/) <a href="https://example.test">bad</a>')).toEqual([])
})
