import { describe, expect, test } from 'bun:test'
import { cleanName, clusterCount, kMeans, normalized, wordsName } from './index'

describe('memory topics', () => {
  test('k-means puts close vectors together', () => {
    const vectors = [[1, 0, 0], [0.9, 0.1, 0], [0, 1, 0], [0.1, 0.9, 0], [0, 0, 1], [0, 0.1, 0.9]].map(normalized)
    const { assignment } = kMeans(vectors, 3, 20)
    expect(assignment[0]).toBe(assignment[1])
    expect(assignment[2]).toBe(assignment[3])
    expect(assignment[4]).toBe(assignment[5])
    expect(new Set(assignment).size).toBe(3)
  })

  test('how many groups grows slowly with the number of memories, within its bounds', () => {
    expect(clusterCount(10, 4, 24)).toBe(4)
    expect(clusterCount(1500, 4, 24)).toBe(24)
    expect(clusterCount(200, 4, 24)).toBe(10)
  })

  test('a model answer becomes a short name, and a pronoun or filler is refused', () => {
    expect(cleanName('Name: "event plans for the launch week".')).toBe('Event plans')
    expect(cleanName('She')).toBeNull()
    expect(cleanName('  \n')).toBeNull()
  })

  test('without the model a group is named by the one word most of it shares, never two glued with and', () => {
    expect(wordsName(['the invoice for october', 'send the invoice today', 'invoice paid'])).toBe('Invoice')
    expect(wordsName(['lad all good', 'all set lad', 'keep going all'])).toBe('Other')
    expect(wordsName(['ok', 'lol'])).toBe('Other')
  })
})
