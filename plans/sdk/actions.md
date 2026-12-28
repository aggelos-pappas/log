Status: draft

# SDK Actions Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `sdk`, `lean`, `live`, `refusals` |

# Summary

- **What it does:** Each SDK method does its own action and nothing else, a live one waits for a confirmation, and a failure is never reported as a success.
- **Entrypoints:**
  - `log.<path>(input)`: Calls the one log tool the method is named for and gives back its answer.
  - `log.finish(answer)`: Follows a long run and gives back that run's own result.

[Plans for the SDK](__plan__.md) · [Evidence](actionsEvidence.md) · [Proof strategy](actionsEvidence.md#proof-strategy) · [Spec](../../docs/specs/sdk.md)

```text
your code ── log.twitter.dmLive(input)
               │
               ▼
        requestOf ── not confirmed ──► LogRefusal, nothing is sent
               │ send
               ▼
        log's server ── its own gates, governor and claims
               │ answer
               ▼
        verdictOf ── finished ──► the answer
               ├──── refused ───► LogRefusal
               └──── running ───► log.finish ──► runStepOf, answer by answer
```

**Caption:** `requestOf`, `verdictOf` and `runStepOf` make every decision and are proven. The arrows between them are ordinary code, which is tested on all 434 methods.

## Decisions

- **Refuse an unconfirmed live call in the SDK too?** log's server already refuses it. The SDK now refuses it first, so nothing is sent and the rule can be proven here. This is an assumed decision.
- **Contracts in comments?** pdd-kit's usual contracts are `//@` comments, which rule 70 forbids. The theorems are in Lean files beside the code instead, so the rule and its check stay as they are.

# Entrypoints

## 1. `log.<path>(input)` → [`requestOf`](../../src/sdk/client/helpers/decisions.ts), [`verdictOf`](../../src/sdk/client/helpers/decisions.ts)

- **Description:** Calls the one log tool the method is named for and gives back its answer.

### Invariants

Each one is a theorem in [decisions.proof.lean](../../src/sdk/client/helpers/decisions.proof.lean) or [methods.proof.lean](../../src/sdk/client/helpers/methods.proof.lean).

| What always holds | Theorem | Covers |
| --- | --- | --- |
| A method that must be confirmed sends nothing until it is | `unconfirmed_sends_nothing` | the 101 methods that take a required `confirmLive` |
| Every live method must be confirmed, but for `repl` | `live_methods_must_be_confirmed` | the 102 methods that take `confirmLive` |
| Whatever is sent goes to the method's own tool | `sent_to_its_own_tool` | all 434 |
| The fields sent are the fields given, with only `json` ever added, where the tool takes it | `sent_fields_are_the_given_ones` | all 434 |
| The SDK never adds a confirmation by itself | `never_confirms_by_itself` | all 434 |
| Each path leads to one method, and no two share a tool | `each_path_leads_to_its_method`, `no_two_methods_share_a_tool` | all 434 |
| An answer is a success exactly when it is ok, exits 0 and has no error mark | `finished_iff` | every answer |
| A failure is always reported as a refusal, with log's own code when there is one | `failure_is_refused`, `refused_code` | every answer |

`every_method_does_its_own_action` joins these for each method in the table: its path leads to it alone, unconfirmed it sends nothing, and what it sends goes to its own tool with those fields.

```gherkin
Scenario: a live message with no confirmation
  Given log.twitter.dmLive, called with an account, a person and a text
  When  confirmLive is missing, false or the word "true"
  Then  it throws LogRefusal with liveNotConfirmed
  And   the server receives nothing

Scenario: a failure that says it is ok
  Given an answer with ok true, exit 0 and an error mark
  Then  it throws LogRefusal
```

## 2. `log.finish(answer)` → [`runStepOf`](../../src/sdk/client/helpers/decisions.ts)

- **Description:** Follows a long run and gives back that run's own result.

### Invariants

| What always holds | Theorem |
| --- | --- |
| A run is done only by an answer about that same run, which completed with a good result | `run_finished_iff` |
| It keeps waiting exactly while its own run is still running | `run_waits_iff` |
| A refused run is that same run, with its own code | `run_refused_is_its_own` |
| The first and third hold however many answers come first, and following never ends on "still running" | `follow_finished`, `follow_refused`, `follow_never_ends_waiting` |

The `follow_` theorems are about `follow`, a copy of the loop written by hand in Lean. The loop that ships was tested, not proven.

```gherkin
Scenario: an answer about another run
  Given a run j1 that is still going
  When  the server answers that j2 completed
  Then  it throws LogAnswerLost, not j2's result
```

# What is assumed

| Assumed | Why it is not proven here |
| --- | --- |
| Every tool that acts for real has `confirmLive` | The table is written from log's tools, so "live" means what log marks as live. Tools without it, such as `governorReset` or `jobCancel`, run when called, as they do over MCP |
| log's server does what a tool's name says | It is a separate program. Its own live gate was tested on all 101 methods and refused each one |
| The network, the platforms and the MCP library | They are outside this code. A lost connection becomes `LogAnswerLost` |
| `lsc` translates TypeScript to Lean faithfully | It is a published tool that isn't itself proven. Its checks accept the file, and both sides agree on 208 inputs |
| The code around the three functions | It is async code `lsc` doesn't take. It was run on all 434 methods against a recording server, each reached by its own path, and on 22 good and bad answers |
| Lean, `lake` and `prove:sdk` itself | They do the checking. `prove:sdk` can't tell whether a theorem says the right thing, so a change to a theorem's statement needs a reader |
| `src/sdk/catalog` reads log's tools correctly | It writes the table. `check:docs` fails when the table falls behind |
| The calling program doesn't change the SDK's own tables while it runs | JavaScript would let it |

# What is not proven

- **`log.repl`:** one method for many actions. log's server decides from the action whether it needs confirming, so the SDK passes it on.
- **`log.play`, `log.close` and `createLog`'s connection:** they aren't actions on an account.
- **That a run ends:** a server that always says "running" is followed for ever, until the caller stops it.
- **Field values:** the proof covers which fields are sent. That each keeps its value is tested, on all 434.
- **What an action does on a platform:** no account was used.

# Glossary

- **Live method:** one that acts for real, such as sending, posting or deleting.
- **Confirmation:** `confirmLive: true`, passed only when the owner asked for that action.
- **Run:** a call that outlasts its answer. log keeps going and reports under a run id.
- **Error mark:** the `isError` flag on an MCP answer.
