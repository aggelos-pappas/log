import { describe, expect, test } from 'bun:test'
import { delimiter, join } from 'node:path'
import { pickEnginePython, pythonsOnPath } from './index'

const PATH = ['/msys/bin', '/windowsPython', '/x/WindowsApps'].join(delimiter)
const at = (dir: string) => join(dir, 'python.exe')
const exists = () => true

describe('the Python the engines run on', () => {
  test('a Python without the cipher library is passed over for one that opens the store', () => {
    expect(pickEnginePython({ env: { PATH }, exists, windows: true, opensStore: (p) => p === at('/windowsPython') })).toBe(at('/windowsPython'))
  })
  test('LOG_PYTHON always wins, and nothing is probed when there is one choice', () => {
    const never = () => { throw new Error('probed') }
    expect(pickEnginePython({ env: { PATH, LOG_PYTHON: '/mine' }, exists, windows: true, opensStore: never })).toBe('/mine')
    expect(pickEnginePython({ env: { PATH: '/one' }, exists, windows: true, opensStore: never })).toBe('python')
  })
  test('with none that opens it, the plain name stays, and the Store stub is never listed', () => {
    expect(pickEnginePython({ env: { PATH }, exists, windows: true, opensStore: () => false })).toBe('python')
    expect(pythonsOnPath({ PATH }, exists, true)).toEqual([at('/msys/bin'), at('/windowsPython')])
  })
})
