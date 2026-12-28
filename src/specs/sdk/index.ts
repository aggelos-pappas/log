import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const CATALOG = 'src/sdk/catalog/client.ts'
const CATALOG_TYPES = 'src/sdk/catalog/types.ts'
const CLIENT = 'src/sdk/client/client.ts'
const TYPES = 'src/sdk/client/types.ts'
const DECISIONS = 'src/sdk/client/helpers/decisions.ts'
const PROVE = 'scripts/sdk/proveSdk.ts'
const MAP = 'src/sdk/socialApi/client.ts'
const MAP_TYPES = 'src/sdk/socialApi/types.ts'
const DOCS_BUILD = 'scripts/docs/buildDocs.ts'

export const sdk = {
  description: 'log\'s own SDK: one typed method per tool written from log\'s tool list, every call through log\'s MCP server, and SocialAPI\'s schema mapped onto log\'s tools',
  specPath: 'docs/specs/sdk.md',
  codePaths: [CATALOG, CATALOG_TYPES, CLIENT, TYPES, DECISIONS, PROVE, MAP, MAP_TYPES],
  anchors: {
    'REQ-SDK-01': [
      { kind: 'symbol', file: CATALOG, name: 'sdkMethods' },
      { kind: 'uses', file: CATALOG, name: 'toolsFromCommands' },
      { kind: 'uses', file: CATALOG, name: 'toolsFromFlows' },
      { kind: 'value', file: CATALOG_TYPES, name: 'METHODS_FILE', equals: 'src/sdk/client/generated/methods.ts' },
      { kind: 'uses', file: DOCS_BUILD, name: 'methodsSource' },
    ],
    'REQ-SDK-02': [
      { kind: 'symbol', file: CATALOG, name: 'platformPath' },
      { kind: 'symbol', file: CATALOG, name: 'sharedPath' },
      { kind: 'symbol', file: CATALOG, name: 'pathProblems' },
      { kind: 'value', file: CATALOG_TYPES, name: 'CLIENT_WORDS', equals: ['call', 'play', 'finish', 'close'] },
    ],
    'REQ-SDK-03': [
      { kind: 'symbol', file: CATALOG, name: 'fieldType' },
      { kind: 'symbol', file: CATALOG, name: 'inputType' },
      { kind: 'symbol', file: TYPES, name: 'Method' },
      { kind: 'string', file: CLIENT, includes: 'liveNotConfirmed' },
    ],
    'REQ-SDK-04': [
      { kind: 'symbol', file: CLIENT, name: 'createLog' },
      { kind: 'symbol', file: CLIENT, name: 'transportOf' },
      { kind: 'uses', file: CLIENT, name: 'StdioClientTransport' },
      { kind: 'uses', file: CLIENT, name: 'StreamableHTTPClientTransport' },
    ],
    'REQ-SDK-05': [
      { kind: 'symbol', file: CLIENT, name: 'LogRefusal' },
      { kind: 'symbol', file: CLIENT, name: 'LogAnswerLost' },
      { kind: 'symbol', file: CLIENT, name: 'accepted' },
      { kind: 'uses', file: CLIENT, name: 'verdictOf' },
    ],
    'REQ-SDK-06': [
      { kind: 'value', file: TYPES, name: 'FOLLOW_WAIT_MS', equals: 20000 },
      { kind: 'uses', file: CLIENT, name: 'FOLLOW_WAIT_MS' },
      { kind: 'string', file: CLIENT, includes: 'jobStatus' },
      { kind: 'uses', file: CLIENT, name: 'runStepOf' },
    ],
    'REQ-SDK-08': [
      { kind: 'symbol', file: DECISIONS, name: 'requestOf' },
      { kind: 'symbol', file: DECISIONS, name: 'verdictOf' },
      { kind: 'symbol', file: DECISIONS, name: 'runStepOf' },
      { kind: 'uses', file: CLIENT, name: 'requestOf' },
      { kind: 'value', file: CATALOG_TYPES, name: 'METHODS_TABLE_FILE', equals: 'src/sdk/client/generated/methods.table.lean' },
      { kind: 'uses', file: DOCS_BUILD, name: 'methodsTable' },
      { kind: 'symbol', file: PROVE, name: 'brokenVersionsFail' },
      { kind: 'symbol', file: PROVE, name: 'everyMethodOnTheRealClient' },
    ],
    'REQ-SDK-07': [
      { kind: 'symbol', file: MAP, name: 'mapProblems' },
      { kind: 'symbol', file: MAP, name: 'loadSocialApiMap' },
      { kind: 'value', file: MAP_TYPES, name: 'MAP_PAGE', equals: 'docs/proposals/socialApiMap.md' },
      { kind: 'uses', file: DOCS_BUILD, name: 'socialApiMapMarkdown' },
    ],
  },
  rubrics: {
    'REQ-SDK-01': noul('Does sdkMethods build one method for every tool toolsFromCommands and toolsFromFlows return, and does buildDocs write methodsSource of them to METHODS_FILE, reporting it as out of date under --check?'),
    'REQ-SDK-02': noul('Does a tool that starts with a platform\'s name become [platform, rest], any other command tool [command, rest] or [command], and does sdkMethods throw when two tools share a path, a word is not camelCase, or the first word is one of CLIENT_WORDS?'),
    'REQ-SDK-03': noul('Does inputType give each field its type from the tool\'s input schema with its enum words, leave optional only what the schema does not require, and give a required confirmLive the type true, and does call refuse such a method without confirmLive: true before sending anything?'),
    'REQ-SDK-04': noul('Does createLog send every call through an MCP client over the given transport, a StreamableHTTPClientTransport with the bearer token, or a StdioClientTransport that starts bin/logMcp.ts, importing no platform engine, session or governor?'),
    'REQ-SDK-05': noul('Does an answer that is not ok with exit 0, or carries an error mark, and is not a run still going throw LogRefusal with the answer\'s code, does a failed MCP request throw LogAnswerLost, and is a call never sent a second time?'),
    'REQ-SDK-06': noul('Does finish return an ended answer as it is, and otherwise call jobStatus with the last afterLine until the job is no longer running, hand each new progress line to onProgress, return or throw the job\'s own result, and throw LogAnswerLost for an answer about another run or a run that ended with no good result?'),
    'REQ-SDK-08': noul('Does the client take what to send from requestOf, what an answer means from verdictOf and when a run ends from runStepOf, and does proveSdk fail when the Lean file differs from the translation, a proof fails or uses an extra axiom, the table differs from METHODS, or a broken version still passes?'),
    'REQ-SDK-07': noul('Does mapProblems report an operation with no entry, one mapped by itself and by its family, an entry for no operation, a tool log lacks or has retired, a partial with no note, and a spec file whose hash differs from the map\'s, and does loadSocialApiMap throw when there is any?'),
    unspecifiedBehavior: noul('Does the SDK read or keep an account\'s session, call SocialAPI\'s service, or act on a platform by a route other than log\'s MCP server?'),
  },
  assertions: {
    'REQ-SDK-01': MET,
    'REQ-SDK-02': MET,
    'REQ-SDK-03': MET,
    'REQ-SDK-04': MET,
    'REQ-SDK-05': MET,
    'REQ-SDK-06': MET,
    'REQ-SDK-07': MET,
    'REQ-SDK-08': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
