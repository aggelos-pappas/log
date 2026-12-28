const CI_TEST_TIMEOUT_MS = 20_000

const inCi = process.env.CI ? ['--timeout', String(CI_TEST_TIMEOUT_MS), '--parallel', '--no-isolate'] : []
const run = Bun.spawn(['bun', 'test', ...inCi, ...process.argv.slice(2)], { stdio: ['inherit', 'inherit', 'inherit'], windowsHide: true })
process.exit(await run.exited)
