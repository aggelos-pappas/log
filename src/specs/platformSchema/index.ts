import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const TYPES = 'src/platformKit/schema/types.ts'
const CLIENT = 'src/platformKit/schema/client.ts'
const COMMAND = 'src/cli/platform/index.ts'
const GENERATOR = 'scripts/schema/fromTreg.ts'
const CHECK = 'scripts/checks/checkPlatformSchemas.ts'
const SESSIONS = 'src/platformKit/signIn/helpers/sessionShapes.ts'
const SCAFFOLD = 'src/scaffold/platform/client.ts'
const TEMPLATES = 'src/scaffold/platform/helpers/templates.ts'
const CONSOLE = 'src/console/platforms/client.ts'
const CONSOLE_SCREEN = 'src/cli/console/helpers/platformsScreen.ts'
const OPERATIONS = 'src/console/operations/client.ts'

export const platformSchema = {
  description: 'One schema.yaml per platform: log\'s own tools as account actions with the cookies they need, and treg\'s public reads with their fields and providers',
  specPath: 'docs/specs/platformSchema.md',
  codePaths: [TYPES, CLIENT, COMMAND, GENERATOR, CHECK, SESSIONS, SCAFFOLD, TEMPLATES, CONSOLE, CONSOLE_SCREEN, OPERATIONS],
  anchors: {
    'REQ-SCHEMA-01': [
      { kind: 'value', file: TYPES, name: 'SCHEMA_FILE', equals: 'schema.yaml' },
      { kind: 'symbol', file: CLIENT, name: 'schemaPath' },
      { kind: 'symbol', file: CLIENT, name: 'loadPlatformSchema' },
      { kind: 'symbol', file: CLIENT, name: 'loadPlatformSchemas' },
    ],
    'REQ-SCHEMA-02': [
      { kind: 'symbol', file: CLIENT, name: 'schemaProblems' },
      { kind: 'symbol', file: CLIENT, name: 'parseSchema' },
      { kind: 'symbol', file: TYPES, name: 'FIELD_TYPES' },
      { kind: 'symbol', file: TYPES, name: 'ACTION_EFFECTS' },
    ],
    'REQ-SCHEMA-03': [
      { kind: 'symbol', file: TYPES, name: 'ACTION_KINDS' },
      { kind: 'symbol', file: CLIENT, name: 'sessionNeedsOf' },
      { kind: 'uses', file: CLIENT, name: 'BROWSER_SESSION_NEEDS' },
      { kind: 'symbol', file: SESSIONS, name: 'BROWSER_SESSION_NEEDS' },
      { kind: 'symbol', file: TYPES, name: 'FACEBOOK_SESSION_COOKIES' },
    ],
    'REQ-SCHEMA-04': [
      { kind: 'value', file: TYPES, name: 'TREG_BALANCE', equals: 'tregBalance' },
      { kind: 'symbol', file: CLIENT, name: 'schemaView' },
    ],
    'REQ-SCHEMA-05': [
      { kind: 'symbol', file: GENERATOR, name: 'readTregCatalog' },
      { kind: 'symbol', file: GENERATOR, name: 'readsOf' },
      { kind: 'symbol', file: GENERATOR, name: 'camelOf' },
      { kind: 'value', file: TYPES, name: 'TREG_REPO', equals: 'superdesigndev/treg' },
      { kind: 'symbol', file: TYPES, name: 'TREG_PLATFORM_NAMES' },
    ],
    'REQ-SCHEMA-06': [
      { kind: 'symbol', file: GENERATOR, name: 'actionsOf' },
      { kind: 'symbol', file: GENERATOR, name: 'buildSchema' },
      { kind: 'symbol', file: GENERATOR, name: 'schemaText' },
      { kind: 'symbol', file: GENERATOR, name: 'FILLS' },
    ],
    'REQ-SCHEMA-07': [
      { kind: 'symbol', file: COMMAND, name: 'platformCommand' },
      { kind: 'symbol', file: COMMAND, name: 'platformLines' },
      { kind: 'symbol', file: COMMAND, name: 'overviewLines' },
      { kind: 'symbol', file: CLIENT, name: 'thingView' },
    ],
    'REQ-SCHEMA-08': [
      { kind: 'symbol', file: CHECK, name: 'coverageProblems' },
      { kind: 'string', file: 'package.json', includes: 'bun run check:platformSchemas' },
    ],
    'REQ-SCHEMA-10': [
      { kind: 'symbol', file: CONSOLE, name: 'loadConsolePlatforms' },
      { kind: 'symbol', file: CONSOLE, name: 'platformRowOf' },
      { kind: 'symbol', file: CONSOLE, name: 'consoleDetailOf' },
      { kind: 'symbol', file: CONSOLE_SCREEN, name: 'renderPlatforms' },
      { kind: 'symbol', file: CONSOLE_SCREEN, name: 'runPlatformsScreen' },
      { kind: 'uses', file: OPERATIONS, name: 'loadConsolePlatforms' },
    ],
    'REQ-SCHEMA-09': [
      { kind: 'symbol', file: TEMPLATES, name: 'schemaYaml' },
      { kind: 'symbol', file: SCAFFOLD, name: 'tregCommitOf' },
    ],
  },
  rubrics: {
    'REQ-SCHEMA-01': noul('Does schemaPath point at src/<platform>/schema.yaml, and does loadPlatformSchema read and parse that one file for the platform it is given, throwing schemaMissing when it is absent, with loadPlatformSchemas doing so for every name in PLATFORMS?'),
    'REQ-SCHEMA-02': noul('Does schemaProblems refuse an unknown key at every level (the file, an action, the treg part, a read, a field), a platform that differs from its folder, a tool listed twice, an effect outside ACTION_EFFECTS, a field type outside FIELD_TYPES, a name that is not camelCase, a fieldsFrom entry for a field the read does not have, and identity, fields or fieldsFrom on a read with no contract; and does parseSchema throw schemaInvalid listing every problem?'),
    'REQ-SCHEMA-03': noul('Is every entry of actions required to have kind account, and does sessionNeedsOf take the cookies and page storage an account action needs from BROWSER_SESSION_NEEDS (FACEBOOK_SESSION_COOKIES for Facebook) and not from the YAML file?'),
    'REQ-SCHEMA-04': noul('Is every treg read required to have kind publicRead, and does schemaView give each one needs tregBalance and each account action the platform\'s session needs?'),
    'REQ-SCHEMA-05': noul('Does readTregCatalog read contracts.yaml and every provider file of a treg checkout with its git commit, and does readsOf keep only the capabilities of the platform whose rows are not own_account, with their providers sorted, the contract\'s identity and output fields renamed to camelCase by camelOf, and each rename recorded in fieldsFrom?'),
    'REQ-SCHEMA-06': noul('Does actionsOf keep the existing hand-written actions in order with their fills, drop a tool that no longer exists, take each effect from the command, and append tools the file lacks; and does schemaText write the same text for the same schema, so a second run on the same treg commit changes nothing?'),
    'REQ-SCHEMA-07': noul('Does log platform schema list every platform without one named, show one platform\'s account actions and public reads, show one thing\'s fields and providers with --thing, answer --json, and refuse an unknown thing with schemaThingUnknown, calling no platform and no provider?'),
    'REQ-SCHEMA-08': noul('Does checkPlatformSchemas fail when a schema.yaml does not load, when a platform tool is missing from its actions, when a listed tool is not a tool of that platform, when an effect differs from the command\'s, or when the files name more than one treg commit; and is it run by bun run check and the pre-commit hook?'),
    'REQ-SCHEMA-09': noul('Does log new platform write src/<name>/schema.yaml listing the new platform\'s session check as an account action, with no treg reads and the treg commit the other schema files name?'),
    'REQ-SCHEMA-10': noul('Does loadConsolePlatforms give one row per platform from its schema.yaml (account actions, how many are not reads, the session needs, public reads and their things) with how many of the workspace\'s accounts on it are signed in, add the full view of one platform when one is named with every read\'s providers emptied by consoleDetailOf, and throw consolePlatformInvalid for a name that is no platform; and do the terminal screen, log console platforms, the local web API and the platformsList console operation all read that one loader?'),
    unspecifiedBehavior: noul('Does the platform schema code call a platform, call treg, spend money or read an account\'s cookie values, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-SCHEMA-01': MET,
    'REQ-SCHEMA-02': MET,
    'REQ-SCHEMA-03': MET,
    'REQ-SCHEMA-04': MET,
    'REQ-SCHEMA-05': MET,
    'REQ-SCHEMA-06': MET,
    'REQ-SCHEMA-07': MET,
    'REQ-SCHEMA-08': MET,
    'REQ-SCHEMA-09': MET,
    'REQ-SCHEMA-10': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
