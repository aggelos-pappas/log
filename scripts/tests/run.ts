import { TEST_MS } from './timeouts'

const inCi = process.env.CI ? ['--parallel', '--no-isolate'] : []
const run = Bun.spawn(['bun', 'test', `--timeout=${TEST_MS}`, ...inCi, ...process.argv.slice(2)], { stdio: ['inherit', 'inherit', 'inherit'], windowsHide: true })
process.exit(await run.exited)
