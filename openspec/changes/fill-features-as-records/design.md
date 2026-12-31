## A pilot first

`picks`, `band` and `counts` are piloted: three of different shape (a mark on
squares, a strip with a cursor of its own, a row of clues). The record is
settled from them, and the rest follow only if the pilot leaves fewer files
naming each. If it does not, stop there, say so here, and keep the slots.

**The rest follow** (2026-12-31). Files of `src/engine/fill/` naming each,
outside its own modules and the tests, before and after: `picks` 9 and 3,
`band` 11 and 5, `counts` 11 and 3. What is left is `play.ts`, which declares the field,
`mode-keys.ts`, which says the modes that take it, `extras.ts`, which lists
the record, and for the band `features.ts` and `numbers/mode.ts`, whose hint
gesture and arrow keys go into it.

## The record

The record is an **extra** (`FillExtra`, `extra.ts`), listed in `extras.ts`.
It is not called a feature, because in this directory a feature is already one
of the letters a set of Subsets has (`play.numbers.features`, `features.ts`).

- Of a board's `play:` alone: `has`, `start`, `won`, `prefs`, `records` (what
  the text copy prints) and `colors`.
- On one game's grid, from `drawn(look)`: `beneath`, `overGaps`, `press`,
  `lit` and `inkOf`. A record's own code reaches further through `drawnOf`,
  which gives back the type its `drawn` returned (`DrawnBand`).
- A field is added when a feature that moves needs it, never ahead.

What moving the three settled:

- **A board has one thing beneath it**, so the draw state keeps one lane for
  it (`ds.beneath`) where five features each had one.
- **The setup hands an extra's colors to the palette.** `palette.ts` cannot
  import `extras.ts`: the extras' painters import its slots.
- **An extra answers a press before the mode sees it**, so `pressReads` puts
  out a lit item, as the mode's input would have.

What the rest settled, in the order they moved:

- **An extra's preferences come after the marks' and before the notes'**, where
  the highlights' were: what a game has of its own is offered ahead of what
  every game with notes has. Undead's count style moved up with them.
- **What an extra keeps on the board is a second record**, as a mode's is, for
  the same reason: an extra imports the renderer, which imports the answer,
  which reads the board. The two share `BoardPart` (`state.ts`), and
  `partsOf` runs them as one list. What a save calls each layer is unchanged.
- **An extra may name another it acts on**: a line moved in the order takes
  away the dividers it parts and ends a selection, and a header drag that
  never moved is a divider's press (`order.ts`). Only a shared module may name
  none.
- **An extra's input on a board of numbers is a third part** (`TypedExtra`),
  because such a board's own input is offered a press after them and takes a
  value typed. It is given the press with where it landed worked out, so it
  needs neither the renderer nor the draw state.
- **An extra's input on a board of buttons is the like of that**
  (`ButtonExtra`): it is offered a press before the verbs, is given them, since
  a click it does not want is theirs, and says the preview and the hint's
  gesture of its own drag.
- **An extra may have the board read otherwise than it is drawn** without
  keeping anything on it (`ExtraReading`): the rules, the ladder and the answer
  check all ask `meantValues`, and none knows why a wall is not one yet.
- **A mark an extra keeps is its part's**: the field of the edit, the judge and
  the bound on the ladder moved up from the modes' record to `BoardPart`, so
  `applyEdit`, Check & Save and the ladder run one list. An extra's marks are
  judged after every board's, since Clear takes them in that order.
- **What an extra draws in the tiles has a lane of its own**
  (`DrawnExtra.inTiles`), keyed by the extra: a tile is painted again when the
  extra's word for it changes, and the tile's own words do not grow.
- **The view is the engine's, the order an extra's.** The renderer and the
  input read a board drawn in whatever order an extra gives (`lines`), and an
  extra that keeps something on the board says how a view holds it.

## What stays central

- **The order tiles are painted in**, and the order presses are offered in:
  both are behavior. A record gives its part; the list says the order.
- **`squares` and `tie` are marks**, with a judge and a clear, so they extend
  the marks' records and are taken last.
- **The pictures of the nine modes that draw themselves stay apart.** They
  differ for good reasons; only the contract they stub is split.

## The flat directory

`src/engine/fill/` has 107 modules at its top. Once features own their code,
each with more than one file gets a directory, and the 16 modules of probing
(`probe*`, `row-*`, `dig*`, `check`) form one. Moving files before that is only
filing.
