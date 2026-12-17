import { describe, expect, it } from 'vitest'
import { crc32, extensionZip, zipOf } from '../extensionZip'

describe('the extension download', () => {
  it('checksums the way zip readers expect', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('packs the extension folder with its manifest, script and worker, and no notes', () => {
    const zip = extensionZip()
    const text = new TextDecoder('latin1').decode(zip)
    expect(new DataView(zip.buffer).getUint32(0, true)).toBe(0x04034b50)
    for (const name of ['logConnect/manifest.json', 'logConnect/background.js', 'logConnect/content.js']) expect(text).toContain(name)
    expect(text).not.toContain('README.md')
  })

  it('writes one entry per file', () => {
    const zip = zipOf([{ name: 'a.txt', data: new TextEncoder().encode('hi') }])
    const end = new DataView(zip.buffer, zip.length - 22)
    expect(end.getUint16(10, true)).toBe(1)
  })
})
