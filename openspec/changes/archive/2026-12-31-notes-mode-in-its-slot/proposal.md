## Why

Route: `types-carry-what-is-known`, step 5.

28 of the 36 members of `FillUi` are optional (2026-12-31), each absent on the
boards that do not use it, and the type cannot say which go together.

- **Notes.** `pencilMode`, `pencilSticky`, `pencilKeepHighlight` and `autoPencil`
  are all there or none is. A board with none is given a stand-in by
  `noteTaking` (`typed-extra.ts`), whose setter drops what is written to it. It
  is called in about 16 places, and a caller that sets the mode on a board
  without notes is told nothing.
- **The row.** `RowUi` is `FillUi` with `entries` and `holds` made present, and
  `row-input.ts` casts to it 8 times.

A mode's part of the `Ui` is already kept in a slot of its own type (`slot.ts`,
`input/ui-slot.ts`). These predate it.

## What Changes

- The notes mode and what goes with it are one part of the `Ui`, present or
  `null`. `Game.atHand` reads it, and the stand-in goes.
- The row being written is in a slot.
- Other groups that belong to one feature follow where they are as plain:
  `stroke`; `aim` with `aimRings`; `way` with `held`, `advance` and `runWash`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `loopy`: its notes requirement no longer names the field the mode was kept in.

## Impact

`src/engine/fill/`, the `capability-surface` snapshot, which lists `Ui` fields,
the guards that set the mode, `docs/input.md` and `docs/mechanics.md`.
