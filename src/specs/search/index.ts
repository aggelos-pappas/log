import { noul } from 'jev-spec'
import type { RequirementAnchors } from '../anchors/types'
import { MET, NOT_VIOLATED } from '../types'

const client = 'src/search/conversations/client.ts'
const types = 'src/search/conversations/types.ts'
const fuse = 'src/search/conversations/helpers/fuse.ts'
const chunkStore = 'src/search/conversations/helpers/chunkStore.ts'
const migrations = 'src/storage/schema/helpers/migrations.ts'
const embed = 'src/search/conversations/helpers/embed.ts'
const worker = 'src/search/conversations/helpers/embedWorker.ts'
const cli = 'src/cli/search/index.ts'
const behind = 'src/cli/search/helpers/behind.ts'
const inboxCli = 'src/cli/inbox/index.ts'
const graph = 'src/relate/graph/client.ts'

const anchors: RequirementAnchors = {
  'REQ-SEARCH-01': [
    { kind: 'symbol', file: client, name: 'search' },
    { kind: 'symbol', file: fuse, name: 'reciprocalRankFusion' },
    { kind: 'symbol', file: chunkStore, name: 'keywordMatches' },
    { kind: 'symbol', file: chunkStore, name: 'meaningMatches' },
  ],
  'REQ-SEARCH-02': [
    { kind: 'value', file: types, name: 'RRF_K', equals: 60 },
    { kind: 'symbol', file: fuse, name: 'reciprocalRankFusion' },
  ],
  'REQ-SEARCH-03': [
    { kind: 'symbol', file: client, name: 'passes' },
    { kind: 'string', file: cli, includes: 'platform' },
    { kind: 'string', file: cli, includes: 'account' },
    { kind: 'string', file: cli, includes: 'with' },
    { kind: 'string', file: cli, includes: 'after' },
  ],
  'REQ-SEARCH-04': [
    { kind: 'value', file: types, name: 'EMBED_MODEL', equals: 'Xenova/all-MiniLM-L6-v2' },
    { kind: 'symbol', file: embed, name: 'localEmbedder' },
    { kind: 'string', file: worker, includes: '@huggingface/transformers' },
    { kind: 'string', file: worker, includes: 'feature-extraction' },
    { kind: 'string', file: worker, includes: 'mean' },
    { kind: 'uses', file: embed, name: 'EMBEDDER_UNAVAILABLE' },
    { kind: 'uses', file: inboxCli, name: 'pipelineOf' },
    { kind: 'uses', file: inboxCli, name: 'refusedEmbedder' },
  ],
  'REQ-SEARCH-05': [
    { kind: 'symbol', file: client, name: 'saveConversations' },
    { kind: 'symbol', file: client, name: 'conversationsRoot' },
    { kind: 'uses', file: client, name: 'logHome' },
    { kind: 'string', file: client, includes: 'conversations' },
  ],
  'REQ-SEARCH-06': [
    { kind: 'symbol', file: client, name: 'conversationsDbPath' },
    { kind: 'symbol', file: client, name: 'buildIndex' },
    { kind: 'symbol', file: client, name: 'openIndex' },
    { kind: 'symbol', file: client, name: 'retireIndexFiles' },
    { kind: 'symbol', file: chunkStore, name: 'putChunks' },
    { kind: 'string', file: migrations, includes: 'searchChunksText' },
  ],
  'REQ-SEARCH-07': [
    { kind: 'symbol', file: client, name: 'updateIndex' },
    { kind: 'symbol', file: client, name: 'syncChunks' },
    { kind: 'symbol', file: chunkStore, name: 'dropChunks' },
    { kind: 'string', file: cli, includes: 'rebuild' },
  ],
  'REQ-SEARCH-08': [
    { kind: 'symbol', file: cli, name: 'BENCH_QUERIES' },
    { kind: 'symbol', file: client, name: 'benchmark' },
    { kind: 'symbol', file: client, name: 'linearScan' },
    { kind: 'symbol', file: fuse, name: 'percentiles' },
    { kind: 'string', file: cli, includes: 'rounds' },
  ],
  'REQ-SEARCH-09': [
    { kind: 'symbol', file: fuse, name: 'bayesFusion' },
    { kind: 'symbol', file: fuse, name: 'combine' },
    { kind: 'symbol', file: fuse, name: 'pignistic' },
    { kind: 'value', file: types, name: 'BAYES_ALPHA', equals: 0.7 },
    { kind: 'value', file: types, name: 'BAYES_BETA', equals: 0.6 },
    { kind: 'value', file: types, name: 'MISSED_NO', equals: 0.3 },
    { kind: 'string', file: cli, includes: 'bayes' },
  ],
  'REQ-SEARCH-10': [
    { kind: 'symbol', file: client, name: 'relationList' },
    { kind: 'symbol', file: graph, name: 'roomLinks' },
    { kind: 'symbol', file: graph, name: 'graphPriorFor' },
    { kind: 'value', file: types, name: 'RELATION_TRUST', equals: 0.5 },
    { kind: 'uses', file: cli, name: 'graphPriorFor' },
  ],
  'REQ-SEARCH-11': [
    { kind: 'symbol', file: behind, name: 'searchBehind' },
    { kind: 'uses', file: cli, name: 'behindNow' },
    { kind: 'uses', file: cli, name: 'behindLines' },
    { kind: 'string', file: behind, includes: 'BEHIND' },
    { kind: 'string', file: behind, includes: 'NOT KEPT CURRENT' },
  ],
}

export const search = {
  description: 'The conversation search: keyword and meaning fused with reciprocal rank fusion, its filters, indexes and bench',
  specPath: 'docs/specs/search.md',
  codePaths: [
    client,
    types,
    fuse,
    chunkStore,
    embed,
    worker,
    behind,
    cli,
  ],
  anchors,
  rubrics: {
    'REQ-SEARCH-01': noul('Does search start the keyword list and the meaning list before awaiting either (so they run together), fuse them with reciprocalRankFusion, and keep for each hit its keyword rank and its meaning rank?'),
    'REQ-SEARCH-02': noul('Does reciprocalRankFusion add 1 / (k + index + 1) for each list a chunk is in, with k defaulting to RRF_K, and sort by that sum, highest first?'),
    'REQ-SEARCH-03': noul('Does search drop the chunks that fail the platform, account, with (case-insensitive, with or without @) and after filters from both lists before fusing them, and read each list four times deeper when any filter is set?'),
    'REQ-SEARCH-05': noul('Does log search index read each X account with one export read of its inbox, passing the saved X Chat PIN when there is one, read each Discord account with one export read, and save the conversations with saveConversations, one file each, under conversationsRoot, which an environment variable can move?'),
    'REQ-SEARCH-06': noul('Do buildIndex and updateIndex write each chunk as one searchChunks row in log.db holding its text, its labels and its vector, one transaction per embedded batch, with the keyword table kept in step by triggers, does openIndex read those rows from that same database, and does a sync into the workspace log.db remove the old index folder?'),
    'REQ-SEARCH-07': noul('Does updateIndex embed only the chunks that are new or whose text, model or vector size differs from the row saved, delete the rows whose ids are no longer present, and embed everything again when the rebuild flag is given?'),
    'REQ-SEARCH-08': noul('Does log search bench time the queries once cold and then over the warm rounds, print p50, p95 and p99 for each, and print the average time a query of the linear scan beside them?'),
    'REQ-SEARCH-09': noul('By default (--fusion bayes), does log search combine the keyword and meaning lists with bayesFusion (min-max normalized scores, mass 0.7 × score relevant and 0.6 × (1 − score) irrelevant, a missed chunk as weak evidence against, Dempster combination that scores 0 at conflict 0.999, pignistic score) and report likelihood, prior and conflict per hit, with --fusion rrf keeping reciprocal rank fusion?'),
    'REQ-SEARCH-10': noul('With bayes fusion and a query naming people the Relate graph knows, does a third retriever score every chat by 1 − e^(−0.5 × links) (3 per room they spoke or are a member in, 1 per shared group of a DM), unnormalized, trusted at 0.5, with no opinion on unlinked chats, and abstain when no one is named or there is no graph?'),
    'REQ-SEARCH-11': noul('Does log search, before it searches, check every searched account and name each one signed out, on a platform with no watcher, with no live watcher, with an open gap or with saved messages the index does not hold, and say unknown when that check fails?'),
    unspecifiedBehavior: noul('Does the search code rank or filter hits, or embed text, by a route the specification does not describe, such as using only one of the two lists or sending text to a hosted service?'),
  },
  assertions: {
    'REQ-SEARCH-01': MET,
    'REQ-SEARCH-02': MET,
    'REQ-SEARCH-03': MET,
    'REQ-SEARCH-05': MET,
    'REQ-SEARCH-06': MET,
    'REQ-SEARCH-07': MET,
    'REQ-SEARCH-08': MET,
    'REQ-SEARCH-09': MET,
    'REQ-SEARCH-10': MET,
    'REQ-SEARCH-11': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
