## Why

Route: `ready-the-engine-for-next-games`, step 3.

`fill-modes-as-records` (archived 2026-12-17) gave each fill mode a record
and a typed slot in the `Ui`. Board state, edits, answer judging, text copy
and settling did not move. Measured 2026-12-19:

- **16 shared files of `src/engine/fill/` name a mode key 58 times**:
  `board.ts` 17, `answer.ts` 8, `hint.ts` 6, `text-copy.ts` 4, `edit.ts` 4,
  `new-state.ts` 3, and ten more. `text-copy.ts` `textOf` is an if-chain over
  `hubs`, `follow`, `spans` and `tiling`. Query:
  `grep -E '\b(play|p|deal)\??\.(hubs|follow|spans|sequence|turns|parts|tiling)\b'`
  over the non-test files at the top of `src/engine/fill/`.
- `docs/engine-catalog.md` says `fillGame` and the modules every mode shares
  "name none". That is false.
- `FillBoard` holds six fields for one mode only (`limits`, `corners`,
  `pairs`, `chain`, `joins`, `turned`), and `Edit` five (`limit`, `corner`,
  `pair`, `join`, `turn`). A mode with state of its own touches about twelve
  files (a reviewer's trace of `spans` and `turns`).
- **A kind of mark is spread over five places**: the `FillMistake.kind`
  union, `clearMistakes` (`answer.ts`, complexity 40, at the cap), an `Edit`
  field, a `FillBoard` field and `applyEdit`. The owner's rule that a mark a
  hint reads is judged by Check & Save (Tents, 2026-12-19) holds by a sweep
  under that shape, not by construction.
- **Which modes may share a board is three hand-kept lists that disagree**:
  `describe/fill/lines.ts` (spans: 7 keys; hubs: 5) and `describe/fill/turns.ts`
  (5, none of them `follow`, `sequence` or `tiling`). A description with both
  `turns` and `follow` compiles (read from code).

The Slitherlink variant in `next-games` adds a face side to the tiling mode,
and the Rikudo-like game a given link to the sequence mode: each is board
state, an edit, a mark and a judge, and would add to every list above.

## What Changes

- A mode's record declares its own board state (kept in a keyed slot, as
  `slot.ts` keeps its `Ui`), its part of `applyEdit`, how its answer is
  filled, judged and cleared, its text copy and its settling. The shared
  modules call these hooks and name no mode.
- One record per kind of mark: its board field, its edit, its judge and its
  clear. `FillMistake.kind`, `clearMistakes` and the edit's fields derive
  from the records, and a mark without a judge does not compile.
- Which modes may share a board is derived from `FILL_MODES` at compile time;
  the three hand-kept lists go.
- `docs/engine-catalog.md`'s rule is true again.
- Every game ID and save opens byte for byte as before
  (`old-saves-keep-opening`'s guard).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/` (`board.ts`, `edit.ts`, `answer.ts`, `hint.ts`,
`text-copy.ts`, `new-state.ts`, `notes.ts`, `solving.ts`, `search.ts`, each
mode's directory), `src/describe/fill/lines.ts` and `turns.ts`,
`docs/engine-catalog.md`, and the complexity cap if `clearMistakes` was its
top.
