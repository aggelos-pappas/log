import { describe, expect, test } from 'bun:test'
import { packedPictures } from './client'

describe('the map keeps each photo once and the important ones first', () => {
  test('a repeated photo is stored once and every card points at it', () => {
    const face = `data:image/png;base64,${'A'.repeat(400)}`
    const json = JSON.stringify({ map: { items: [{ key: 'a', lead: { picture: face } }, { key: 'b', lead: { picture: face } }] } })
    const packed = JSON.parse(packedPictures(json, 100_000))
    expect(packed.pictures).toEqual([face])
    expect(packed.map.items.map((i: { lead: { picture: string } }) => i.lead.picture)).toEqual(['@picture:0', '@picture:0'])
  })

  test('over budget, the photos of the people asked about stay and the rest go', () => {
    const asked = `data:image/jpeg;base64,${'B'.repeat(3000)}`
    const other = `data:image/jpeg;base64,${'C'.repeat(3000)}`
    const json = JSON.stringify({ map: { items: [{ key: 'ctx0', picture: asked }, { key: 'x', picture: other }, { key: 'y', picture: other }] } })
    const packed = JSON.parse(packedPictures(json, 3700, JSON.stringify([{ key: 'ctx0', picture: asked }])))
    expect(packed.pictures).toEqual([asked])
    expect(packed.map.items.map((i: { picture: string }) => i.picture)).toEqual(['@picture:0', '', ''])
  })
})
