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
- **A mark that says what a square may hold is read as a mask**
  (`ExtraPart.allows`): the compiled checks, the lines a square takes and an
  arrow's count ask what is left at a square, and none knows whose mark it is.
- **An extra may add targets to an answer on the edges**
  (`ButtonExtra.targets`), which the cursor and the verbs take as they take an
  edge, and may say what a click on a square does where lines are drawn from
  square to square (`FillExtra.traced`). The two are apart since the two inputs
  share nothing but the marks.
- **What an extra draws in the tiles may lie under a mistake's outline**
  (`inTiles.under`) and may color the surface (`bed`). It is given the live
  errors of the board as shown, a drag's included, as the lines are.
- **The view is the engine's, the order an extra's.** The renderer and the
  input read a board drawn in whatever order an extra gives (`lines`), and an
  extra that keeps something on the board says how a view holds it.

## What stays central

- **The order tiles are painted in**, and the order presses are offered in:
  both are behavior. A record gives its part; the list says the order.
- **A check is probing's** (2026-12-31). It throws on a board that is not
  probed, its button is a place `probe-input.ts` presses, its errors are the
  count `probe-game.ts` keeps, and what a wrong one shows is a probe. An extra
  acts on a board without knowing its mode, and this one cannot, so it goes
  into probing's directory with the rest.
- **The pictures of the nine modes that draw themselves stay apart.** They
  differ for good reasons; only the contract is split. `FillRender` is what the
  game reads of any of them, `TypedRender` what typing into squares needs too,
  and `GridRender` what the shared grid answers, which a mode drawn on it hands
  over as `ModeBoard.grid`. The draw state is split alike: a mode's own holds
  what it draws from, and `GridDrawState` the grid's lanes.

## The modes on the shared grid

`trace`, `shaping` and `pieces` stay modes: each is its board's one input, so
none is an extra. All three draw on the buttons' grid, and what each draws there
of its own goes through the hooks an extra has: the mode hands its colors and
its `DrawnExtra`s to the grid as an `OwnDrawing` (`FillLook.own`), and the grid
does not ask whose one is. A thing painted at another place in the tile's order
is a second `DrawnExtra`, as a held shape and a penciled letter are
(`inTiles.place`). The play data of a mode may still be read where it is a fact
of the board (`play.trace` where a press is asked what it means).

## The flat directory

`src/engine/fill/` has 107 modules at its top. Once features own their code,
each with more than one file gets a directory, and the 16 modules of probing
(`probe*`, `row-*`, `dig*`, `check`) form one. Moving files before that is only
filing.

## The check

It belongs in `scripts/checks/module-layering.ts`, as a rule on edges, which
reads imports and not words. An owner is a mode or an extra: its directory, or
its one module, found from what the registries import (`modes.ts`, `extras.ts`,
`states.ts`), so that a new one is held without being named in the check. The
rule: a module of `fill/` that no owner has imports from none, but for the
registries.

What it would refuse, read off the imports on 2026-12-31:

- `hint.ts` takes from `turning`, `sequence` and `spans`, and `mode-spaces.ts`
  from `turning` and `bands`.
- `play.ts` takes types from `sequence`, `tiling` and `lamps`.
- `space.ts` and `game-id.ts` take from `parts`, as does `deal/partition.ts`;
  and `render/layers/layer.ts` and `mode.ts` take from `numbers`.
- `features.ts` takes from `band`.
- `deal/gaps.ts` takes `squareSlot`, to deal a board with squares marked; and
  `deal/turned.ts`, `deal/bands.ts`, `deal/lamps.ts` and their like under
  `segments/` are a mode's own deal, kept with the deals: those are the owner's
  files in another place, which grouping by owner (3.2) settles.

An owner may name another it acts on or is built from (`shaping` on `buttons`,
`parts` on `numbers`, `order` on `dividers`), as "The record" says. A read of a
mode's `play` key is a separate matter, and an import rule does not see it: the
palette, the chains and the text read `play.trace` as a fact of the board.
