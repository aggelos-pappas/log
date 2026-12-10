import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { researchApp } from './research.js';

const [configPath, outputDirectory = 'runs'] = process.argv.slice(2);
if (!configPath) throw new Error('Usage: npm run research -- <config.json> [output-directory]');
const config = JSON.parse((await readFile(configPath, 'utf8')).replace(/^\uFEFF/, ''));
const report = await researchApp(config, {
  onProgress({ store, operation, status, count }) {
    console.log([store, operation, status, count].filter(value => value != null).join(' | '));
  }
});

const directory = resolve(outputDirectory);
await mkdir(directory, { recursive: true });
const output = resolve(directory, `${config.country}-${report.startedAt.replaceAll(':', '-')}.json`);
await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(output);
process.exitCode = Object.values(report.stores).every(({ listing, reviewSample }) =>
  listing.status === 'ok' && ['ok', 'empty'].includes(reviewSample.status)) ? 0 : 1;
