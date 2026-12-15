## Why

The architecture review of 2026-12-15 (route: `clean-after-the-restructuring`)
found that the formula language of the descriptions has one parser and
three implementations of its meaning, with nothing holding them to each
other. Its normative statement lives in an archived change.

Measured 2026-12-15:

- **The parser.** `src/describe/expr.ts` (500 lines) is the one parser.
- **Three meanings.**
  - `src/describe/compile-expr.ts` (3,887 lines) generates code. Its
    `call()` (lines 2902–3380, cognitive complexity 128) branches on the
    function's name: 57 distinct names, each with its own arity, sort
    checks and generated code.
  - `research/describe/evaluate.ts` (467 lines, 54 `case` arms) interprets
    a formula on a board. Its only importer is
    `research/technique-check/dead-end-check.ts`.
  - `research/technique-check/describe-check.ts` (3,905 lines, 154 `case`
    arms) translates a formula to z3. It is the soundness checker:
    `src/describe/soundness.json` records its verdicts, and
    `compile.test.ts` fails where a compiled technique's fingerprint is not
    recorded there.
- **Nothing checks that they agree.** No test runs a formula compiled and
  interpreted, or compiled and through z3, on the same board. A technique
  is proved sound under the z3 reading, and the game runs the compiled one.
  If they differ, the proof is of another technique.
- **The normative statement is in the archive.**
  `openspec/changes/archive/2026-10-29-investigate-a-language-for-puzzle-games/language.md`
  § "Expressions" is what `expr.ts`, `evaluate.ts`, `describe-check.ts`'s
  README and `docs/descriptions.md` § "The formula syntax" all cite. No
  spec under `openspec/specs/` states it.
- **Unused built-ins.** The review suspected `cuts`, `per` and `reaches`
  had no users. They have: `per` in six descriptions, and `cuts` and
  `reaches` through the rule kinds in `src/describe/kinds.ts` (lines 477,
  769 and 787). No built-in is removed for lack of use.

## What Changes

- **One table of built-ins.** Each library function and operator is one
  entry. The entry gives the function's signature in sorts, and its three
  readings: the generated code, the evaluator, and the z3 term. All three
  are written beside each other, and a reader looks it up by name.
  `call()`'s switch, `evaluate.ts`'s switch and `describe-check.ts`'s
  switch become lookups. A built-in missing a reading is a type error, so
  a new one cannot be added to only one of them.
- **A differential check.** For every technique and rule of every
  description, on small boards with partial marks, the compiled function
  and the evaluator must give the same result. A z3 reading of the same
  board's statement must agree with both.
- **The language spec is promoted.** A new capability,
  `description-formulas`, states the formula language's forms (the tree,
  `Expr`) and their meaning, and the notation's syntax: the expression
  layer of `language.md`, updated to what `expr.ts` parses today. It speaks
  of the tree first, because `descriptions-in-typescript`, which follows
  this change, writes formulas with builders and keeps the notation only as
  what its printer writes. `docs/descriptions.md` § "The formula syntax" and
  the code then cite the spec, not the archive.
- **`evaluate.ts` moves from `research/` to `src/describe/`.** It is no
  longer research: it is one of the language's three readings, and the
  differential check needs it.

## Capabilities

### New Capabilities

- `description-formulas`: the formula language's syntax and meaning, and
  the rule that its readings agree.

### Modified Capabilities

(none)

## Impact

- `src/describe/compile-expr.ts`, `compile-sorts.ts` and `expr.ts`.
- `research/describe/evaluate.ts`, which moves to `src/describe/`.
- `research/technique-check/describe-check.ts`.
- `docs/descriptions.md` § "The formula syntax".

No player-visible behavior changes. No technique's meaning changes, unless
the differential check finds that two readings disagree. Such a finding is
fixed in the reading that departs from the spec, and its soundness verdict
is run again.
