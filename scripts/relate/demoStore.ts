#!/usr/bin/env bun
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Database } from '@relate/relate'
import { openDatabase } from '../../src/storage/schema/index'
import { DEMO_FACT_TEXTS, DEMO_NOW, seedDemoFacts, seedDemoWorld } from '../../src/relate/graph/fixtures/demoWorld'
import { localEmbedder } from '../../src/search/conversations/index'
import { textHash } from '../../src/inbox/store/index'
import { countsIn, projectionOf, stampsOf, workspaceOf, writeProjection } from '../../src/relate/graph/index'

const out = join(import.meta.dir, '..', '..', 'docs', 'relate')
const file = join(out, 'demoGraph.rl')
const dbPath = join(mkdtempSync(join(tmpdir(), 'relateDemo-')), 'log.db')
const handle = openDatabase(dbPath)
seedDemoWorld(handle)
seedDemoFacts(handle)
const embedder = localEmbedder()
const vectors = await embedder.embed([...DEMO_FACT_TEXTS])
embedder.stop?.()
const keep = handle.prepare('INSERT OR IGNORE INTO embeddings (hash, model, dimensions, kind, text, vector, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
DEMO_FACT_TEXTS.forEach((text, i) => keep.run(textHash(text), embedder.model, embedder.dimensions, 'fact', text, Buffer.from(Float32Array.from(vectors[i]).buffer), new Date(DEMO_NOW).toISOString()))
mkdirSync(out, { recursive: true })
rmSync(file, { force: true })
const db = Database.open(file)
const conn = db.connect()
writeProjection(conn, projectionOf(handle), { workspace: workspaceOf(dbPath), builtAt: new Date(DEMO_NOW).toISOString(), stamps: stampsOf(handle), generation: 1 })
db.checkpoint()
console.log(`demo graph: ${JSON.stringify(countsIn(conn))} -> docs/relate/demoGraph.rl`)
