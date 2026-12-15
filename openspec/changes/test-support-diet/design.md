## Context

This is one of the changes on the route `clean-after-the-restructuring`.

**Ratchet rule of the route:** a change that shrinks a function lowers
`maxAllowedComplexity` in `biome.json` to the new maximum in the same commit.
The cap itself is owned by `ratchet-cognitive-complexity`. `parseGameCases` is
one of the long functions, so this change is likely to lower the cap.

## Goals / Non-Goals

**Goals:**
- One schema-backed validator per YAML format.
- Render tests whose failures a reviewer reads.
- One copy of each test helper.
- No production imports of test support.

**Non-Goals:**
- Changing what any test catches without saying so here.
- The draw-op recording format.
- `params-stability`'s guarantees.

## Decisions

### The cases schema

- `src/engine/testing/cases.schema.json` is written from what `parseGameCases`
  accepts today, key by key.
- It is validated with the same `ajv` setup as `src/describe/load.ts`.
- Errors are mapped from ajv's `instancePath` to the YAML node with
  `doc.getIn(path, true)` and its range, so a failure still reads
  `path:line: message`. Today's validator gives that, and it must not be lost.
- Types come from the schema through `json-schema-to-typescript`, as
  `src/describe/schema-types.ts` does for descriptions.
- Checks the schema cannot express stay as code, with a comment saying why.
  Examples are a step's id existing in the game, or a position loading.
- **Seen failing:** a planted bad key in one cases file names its line.

### Draw snapshots → assertions plus one golden

For each of tubes, discs and cards, list what the frames show. The headers
already name them: the settled board, the cursor, a lifted piece, a drag, a
hint's rings and stripes, the win flash, in both schemes.

- **Each property becomes an assertion** on the recorded ops, for example "a
  lifted run's top piece is drawn above its tube's mouth" or "the hint's ring
  is drawn in the hint color around exactly the cells it names".
- **One golden frame per capability and scheme** (the settled board) stays as
  a small snapshot, the net for what no assertion names.
- **The test is strong enough** when every assertion fails on a planted defect
  in the drawing it covers. Plant at least one per property and record the
  plants in tasks.md (`docs/test-strength.md` § 3).

### Guard snapshots, one by one

- **`params-stability`** stays. It is the compatibility promise of shared game
  IDs.
- **`capability-surface`** was built as the migration's net. The migration is
  finished, but a capability lost silently is still the failure it catches.
  - Keep it if it fails on a planted capability loss and is under one screen
    per game.
  - Otherwise replace it with a derived assertion per capability.
  - Record which one in this file.
- **`note-taking-cell-render`** asserts the picture in code and keeps frames
  as a record. Keep the assertions and drop the frames if the assertions alone
  fail on the defects its header names (a game that leaves the highlight out of
  its tile key).

### Helpers

- A local `dealt` or `play` whose shape matches `testing/dealt.ts` is replaced
  by the shared one.
- A shape used by several files that differs from the shared one becomes a
  second named export there.
- A truly one-off helper stays local.
- **Check:** the diff of the bulk edit is read, not just the suite run
  (`docs/method.md`).

### Production imports of `testing/`

- **`describe/lint.ts`'s `hint-reference` import.** If lint needs the
  reference at compile time, the reference is production code and moves out of
  `testing/`. Otherwise the lint check moves into a test.
- **The three `src/puzzle/` modules** are dev-only checks of the palettes. They
  move beside the tests that run them, or become tests themselves.
- **A boundary check** is added so this cannot recur. It is an entry in
  `lint-rules-out-of-tests`'s source-rules runner if that change has landed,
  else a `noRestrictedImports` rule in `biome.json`. It reports any import of
  `src/engine/testing/` from a non-test file.

## Risks / Trade-offs

- **Assertions miss what the golden caught.** An assertion set can miss a
  stray op that the whole-record snapshot would have caught. The golden frame
  stays as the net for exactly that.
- **The schema validator reports differently.** It may word errors less well
  than the hand-written one. Compare messages for five planted errors before
  deleting the old code.
