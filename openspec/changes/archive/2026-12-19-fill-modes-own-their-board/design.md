## Where a mode's board side lives

`modes.ts` cannot hold it: its records import renderers and input, which import
the answer, which would ask `modes.ts`, a runtime import cycle the gate
refuses. So a mode with board state has a second record, `<mode>/state.ts`, on
a leaf side of the graph, listed in `states.ts`. `board.ts` keeps the types and
the geometry and imports no state; laying a fresh board moves to
`new-board.ts`, above the registry. `spaceOf`'s one mode case (turned pieces)
reads its own leaf list, `mode-spaces.ts`.

The hint and the text copy are not board state: they are on the mode records
`modes.ts` already lists, and `game.ts` passes them on.

## The hook set (measured 2026-12-19, by what each branch did)

`<mode>/state.ts` (`BoardState`):

| Branch did | Hook | Modes |
| --- | --- | --- |
| lay a fresh board's fields | `slot`, `fresh`, `linkFixed`, `given` | spans, tiling, follow, sequence, turning |
| clear them as dealt | `asDealt` | spans, tiling, sequence |
| apply an edit's fields | `fields`, `apply`, `writes` | spans, tiling, sequence, turning |
| carry the board on after a move | `settle` | follow, sequence |
| judge, fill, count as won | `judged`, `fill`, `unfill` | spans, turning, tiling |
| read for rules and live errors | `ruled`, `cands` | spans, turning |
| ready the ladder's marks | `ladder`, `decided` | spans, tiling |
| kinds of mark | `marks` | spans, tiling, turning |
| search and deal | `clueCells`, `noUnits`, `noChecks` | turning, tiling, follow |

`FillMode` (`mode.ts`): `textCopy`, `hint` parts for the ladder's walk.

## What stays named in shared modules

`deal.tiling` and `deal.parts` where params, desc and deal read which grid an
ID lays out: they say what the deal is, below any mode, and no `play` key.

## The edit keeps its shape

A mode declares its own fields of `Edit` beside its state, and `Edit` is the
core's fields joined with theirs. Field names and order are what a save holds,
so they do not change.

## Marks

A mark record is its `kind`, `judge` (the elements the answer refuses) and
`clear` (what one costs to take back: fields of an edit, or a move). Both are
required. A mode's record of a kind the core has (`value`, spans) replaces the
core's. `FillMistake.kind` is derived from the lists.
