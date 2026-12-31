## Why

Route: `types-carry-what-is-known`, step 3.

`Clues` in `src/engine/fill/board.ts` gives any key a `ClueList`, a `ListClues`,
a `Partition`, a `number` or a `FieldClue`, and `ClueKind` is `string`. So a
reader that knows its kind is a partition must say so with a cast, and nothing
checks it: a wrong one reads `undefined` off the wrong shape and goes on.

- About 170 casts in some 90 files of `src/engine/fill/` are of this family
  (2026-12-31, by a pattern over their text, so a rough count).
- `b.dealt[…] as unknown as FieldClue` is written in `record-list.ts`,
  `counts.ts`, `chains.ts`, `live-errors.ts`, `boxes.ts` and `word-panel.ts`.
- The rows of a probe are read with one same double cast in `row-probe.ts`,
  `row-choose.ts`, `row-words.ts`, `render/rows.ts` and `text-copy.ts`.
- The sizes a deal starts from are cast to `Clues` in `samplers.ts`,
  `domain.ts` and `every-set.ts`.

## What Changes

- One reader a shape (a clue list, lists, a partition, a size, records), which
  takes the clues and a kind, returns that shape, and throws naming the kind
  where the board holds another or none.
- The casts become calls of them.
- A deal's sizes are a `Clues` by type.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/`, `docs/engine-catalog.md`.
