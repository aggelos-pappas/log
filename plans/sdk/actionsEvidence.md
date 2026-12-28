# Evidence for the SDK's actions

[The plan](actions.md) · [Plans for the SDK](__plan__.md)

## Check it

```powershell
bun run prove:sdk
```

It needs Lean 4.37.0 and pdd-kit's `lsc` 0.6.19, and takes about two minutes. It exits 0 only when all of this holds:

| Step | What it shows |
| --- | --- |
| `check:docs` | The methods and the table are what log's tools give now |
| Translate `decisions.ts` again and compare | The Lean file is about the code log ships |
| `lake build --wfail`, from an empty build folder | Lean accepts every theorem, with no warning and no gap |
| Print each theorem's axioms | Each rests on Lean's own three (`propext`, `Classical.choice`, `Quot.sound`) or none |
| Compare the proven table with the client's `METHODS` | The 434 methods proven are the 434 shipped |
| Ask Lean and TypeScript the same 208 questions | The translation gives the same answers |
| Drive the real client through all 434 methods | The code around the proven functions does as they say |
| Give the real client 22 good and bad answers, single and followed | Each ends as the proofs say |
| Break the code in 16 ways and the table in 2 | The proofs fail each time, so they aren't empty |
| Look for every theorem the plan names | None has been dropped |

## Proof strategy

All 434 methods run through one function, `call`, so one proof about `requestOf` covers them. The table adds what differs: a path, a tool, whether it takes `json` and whether it must be confirmed. `docs:build` writes that table from log's tools, and `check:docs` fails when it is behind.

- **The three functions** are plain choices with no loops, so each theorem looks at every case.
- **The table** is checked by Lean's kernel, row by row. Names are compared as numbers, which is much faster.
- **`finish`** is a loop over answers. The proof goes one answer at a time, for a list of any length. `follow` in the proof file is that loop written in Lean. The real loop was run against a stand-in server.

Four more theorems start with `false_that_`. Each states a wrong version of a claim and shows an example that breaks it.

## Bugs the proof found

These were in the first version of the client, found while writing the claims and rereading the code they cover. log's own server isn't known to send such answers.

| The server's answer | Before | Now |
| --- | --- | --- |
| Marked as an error, but says ok | Success | `LogRefusal` |
| Still running, with no run id | Handed back as the final answer | `LogRefusal` |
| A status about another run | That run's success | `LogAnswerLost` |
| The run failed, but its result says ok | Success | `LogAnswerLost` |
| The run ended, but its result says still running | Handed back as the final answer | `LogAnswerLost` |
| Not ok, with no exit code | Success | `LogRefusal` |
| An `ok` that is a word, not true or false | Success | `LogRefusal` |

Handing `finish` an answer that was already refused also returned it as if it were fine. It now throws the refusal.

A caller's `json: undefined` also hid the `json` the client adds. It is now ignored, as an undefined field never reaches the server anyway.

## Independent reviews

pdd-kit asks for two reviewers from other model families, each running the checker, who both fail to break the claim in the same round. **That hasn't been met.**

| Reviewer | Result |
| --- | --- |
| Gemini, by reading only | Broke the first version: an `ok` that is a word with no exit code, following an answer refused for its error mark, the undefined `json`, and two sentences in the plan that said more than the theorems. All are fixed |
| Gemini again, on the fixed code | Broke it again, on answers log's server isn't known to send: a refusal with a code but no `ok`, a status answer that was itself unfinished, and an error mark inside a run's result. It also found ways to weaken `prove:sdk` by editing it or the theorems. It found the theorems sound, and no way to send an unconfirmed live call. All but the last kind are fixed. It wasn't allowed to run commands in either round, so it never ran the checker |
| A second family | Missing. Codex and Grok couldn't connect or sign in here, and DeepSeek's model wasn't available |

## Why it is not pdd-kit's own gate

pdd-kit's gate for TypeScript also needs Lean 4.34.0 and Mathlib. A Lean toolchain takes 3.6 GB on disk and this computer had about 5 GB free, so they weren't installed. Its checks that need neither were run: `pdd-kit tool backend` accepts `decisions.ts` as provable in place, and its report finds nothing unfaithful in it.

The generated file asks for a library named `LemmaScript`. [The one here](../../src/sdk/client/helpers/lean/LemmaScript.lean) is empty, and the build still passes, so no proof rests on it.

So pdd-kit's own record doesn't say "proved" for this work. To get that, install its toolchain and turn each theorem into its contract form, which needs `//@` comments in the TypeScript.
