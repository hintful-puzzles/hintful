# Notes toward 4.4: tiles that turn with their block

Written 2026-12-04, at the end of a session that read for 4.4 and wrote no
code. Nothing here is built or verified by running it, except where a line
says "checked". Everything else is read from the tree at `1b77e70cc` and
still has to be tried. `design.md` remains the authority; where this note
and `design.md` differ, the note is wrong until 4.4 proves it.

## Where the code stands

4.1 to 4.3 are committed (2026-11-29). The tree is clean. 4.4 has no edits.

## What 4.4 must make the engine do

From `tasks.md` 4.4 and `design.md` § "The sizes judged, and Twiddle's draft
(4.1)" and § "A block and its move back (4.3)":

1. Tiles that turn with their block: the block rotates about its center, each
   tile's bevel edges recolored through the turn.
2. The outline of the block the cursor is on and the block the mouse is over
   (`ui.hovered`, kept by 4.3 and not drawn).
3. A pivot dot at every block's pivot.
4. The hint's ring at the pivot of the block to turn, with an arrow inside
   showing which way it turns.
5. Compare with the hand-written Twiddle: the border, the turn's time, the
   text format's arrows and the tiles' palette. "No frame has been compared"
   yet (design.md 4.1).

`design.md` 4.1 also records, as decided:

- The tiles of a block game carry stripes, under any of the step's sorts.
- Where pieces may repeat, a mark names a cell, as a network's does.
- The ring's `block` is the gesture's, drawn at the pivot with its arrow.
- `palette-games.ts` has Twiddle's gentle bevels, "which the engine's turning
  tiles take under a name of their own".
- 4.2 settled that the turning layer is read off the layer (`turns:`), so
  4.4 needs no `turned` key of its own.

## What the engine has today (read, not run)

### The tiles look: `src/engine/position/tiles.ts` (225 lines)

- `redrawTiles(draw, dr, ds, frame, sliding)` follows each tile from its cell
  in `was` (the previous state's layer) to its cell in `values`, in a straight
  line, by `progressOf(animTime)` (`SLIDE_TIME = 0.13`). A turn needs rotation
  about the block's center instead of a straight line between cells.
- The cache key is `tone | (marked << 2) | (under ? 16 : 0) | (squares.has(c) ? 32 : 0)`,
  with `MOVING` (-2) for a disturbed cell, on a 2-word `TileCache`. A cell in a
  turning block has to repaint every frame of the turn, as Twiddle's keys
  `-1` for it.
- The cursor is the tile's face in `COL_LOWLIGHT`, on the one cell the cursor
  is at. That is what 4.3 meant by "the tiles draw a cursor on the block's
  first cell alone".
- Marks: `ringed` and `outlined` are sets of **tile values** (`pieceKind(draw)`
  is `{ name: sort, key: String }` over values); `squares` is a set of cells
  (`SQUARE` kind). Ringed squares are redrawn after the tiles.
- Slots: `COL_TEXT`, `COL_HIGHLIGHT +1`, `COL_LOWLIGHT +2`, `COL_TILE +3`,
  `COL_WELL +4`, `COL_ARROW +5`; `tilesScheme` swaps highlight and lowlight
  in the dark scheme. Gentle bevels are not there.
- The border is `border(ts) = ts >> 1` with `drawRecessedBorder` inset by
  `raisedBevelWidth(ts) = max(1, floor(ts/16))`. Twiddle's is
  `Math.floor(ts / 2)` with `highlightWidth = max(1, floor(ts / 20))`.

### How the look is chosen: `src/engine/position/look.ts` and `game.ts`

- `lookOf(draw, sliding, network)` gets only the draw, the sliding lines and
  the network. It does **not** get the gesture, so it cannot know that the
  game is played by blocks.
- `positionParts` calls `lookOf(play.draw, …)` and uses `moveTime` as a
  constant: `animLength: (_from, _to, _dir, { settled }) => settled === true ? 0 : moveTime`.
  A turn's time is `0.13 * sqrt(n - 1)`, which depends on the block's size
  `n` (read from `board.dealt[gesture.side]`), so `animLength` has to read the
  state, or the look has to take a function of it.
- The midend reports `animTime` already divided by the animation's length
  (`midend-animation.ts` `frame()`: `time: this.easedTime() / this.scale`), so
  a renderer computes progress as `animTime / animLength` itself.

### What a compiled play holds

From the `whirling` fixture's compiled output (`src/generated/engine/testing/
fixtures/whirling/whirling.compiled.ts`):

- `play.gesture = { move: "left", block: "b", side: "n", does: …, back: { move: "right", does: … } }`.
- `play.draw = { tiles: { layer: "plate", sort: "plate" } }`.
- `play.id = [{ list: "plate", turned: { layer: "lean", letters: "uldr", on: "upright" } }]`.
- `start = { times: "whirls", pieces: "plate", turned: { layer: "lean", ways: 4 }, … }`.

**So the turning layer is not in `play.draw`.** `turningOf` (in
`src/describe/compile-position-play.ts`) computes it at compile time and
passes it to the deal and play blocks, but `positionPlayBlock` does not put
it in the emitted `play` object. 4.4 needs it in the drawing and must either
add it to the compiled `play` or read it from the module (`start.turned`,
`play.id`'s `turned`). Checked: `play` has no `turned` key.

### State and moves

- `PositionState` has `board`, `position`, `count`, `carried`, `slid`,
  `start`, `waits`. A compiled move resets `carried` and `slid` to `null`
  (`board.ts` `executeMove`); nothing records which block was turned or which
  way. A turning renderer has to find the block itself.
- `prev` is the state before the move, `dir` is +1 forward and -1 for undo
  (`Frame` in `contract/game.ts`). An undo shows the turn the other way.
- `positionText` (`text.ts`) writes the tile numbers in columns and the hole
  blank, with no arrows. Twiddle's text format adds `^<v>` after each number
  when orientable (`state.ts` `TEXT_ARROWS`, `textFormat`).
- `positionParts` calls `positionText(play.draw, s)`, so the text format has
  only the draw to go on, as the look does.

### Marks

- `markedOn` in `compile-position-play.ts` returns, for tiles,
  `{ sort, striped: false, squares: true }`. The hint compiler refuses a
  step's non-outline role where `!marked.striped` and a ring of several
  sorts where `marked.squares === null`.
  So stripes on tiles are refused by the compiler today, and 4.4 has to
  change `markedOn` (a block game's tiles are striped) and the schema text
  ("A tile carries a ring or an outline, and no stripes").
- `hint.ts` `speaker()` uses `pieceKind(draw)` for tiles, so a step's marks
  name tiles by value. Where pieces may repeat that cannot work, and the
  design says a mark names a cell there, "as a network's does": `wiredKind`
  is `{ name: network.sort, key: String }` over **cell indices**, used as
  `speaker(wiredKind(draw), (_s, c) => c)`.
- The hint's `targets` for a block are `[squareAt(cellOf(m, gesture.block), s.board)]`
  (`hint.ts` `tapOf()` returns `gesture.block`).
- Hand-written Twiddle's kinds (`src/games/twiddle/kinds.ts`): `BLOCK`, `TILE`
  and `LIFTED` are all keyed by **cell** (`key: (c) => String`). Its hint
  gives `ring: [t.block]` and `marks: { outline: { tile: [...] }, stripes: { lifted: [...], returned: [...] } }`
  (`src/games/twiddle/hint.ts`).

## The hand-written Twiddle renderer to port from

`src/games/twiddle/render.ts` (625 lines). Read in full.

- `animLength(n) = 0.13 * Math.sqrt(n - 1)`; `border(ts) = Math.floor(ts / 2)`;
  `highlightWidth(ts) = Math.max(1, Math.floor(ts / 20))`.
- `rotate(px, py, rot)` about the block's center, rounding to nearest.
- `highlightColor(angle)`: `step = Math.floor((angle + 2π) / (π/16)) & 31`;
  7..16 highlight, 4..19 gentle highlight, 1..22 gentle lowlight, else
  lowlight. The four sides of a turning tile take
  `highlightColor(π + angle)`, `(angle)`, `(π/2 + angle)`, `(-π/2 + angle)`.
- `drawTile`: four bevel triangles from the corners to the center, rotated
  when turning; the face; an orientation triangle when orientable; stripes
  under the number; the number; the cursor band; the hint outline inside the
  bevel.
- `pivotDot(bx, by, n, ts)`: `r = max(2, round(ts/26))`, at
  `coord + n*ts/2`, and `ts*0.32` further down for odd `n`. Drawn every frame,
  over the tiles, in `COL_CURSOR`.
- `drawPivotRing` and `drawTurnArrow`: the ring fits the middle 2x2 cells of
  an even block or 3x3 of an odd one, keeps clear of the numbers and the
  neighboring pivot dots, and holds a three-quarter arc with a head pointing
  the way the block turns.
- The outline of the cursor's block and the hovered block:
  `drawMarkSides(dr, { box: tile, outer: 0, inner: hw }, cedges, COL_CURSOR)`
  with `cedges = outlineSides(tx, ty, inBlock)`.
- Palette: `buildColors(bg, hi, lo)` with `twiddleGentleHighlight(bg)` and
  `twiddleGentleLowlight(bg)` from `palette-games.ts`; `paletteScheme.darkSwaps`
  swaps highlight with lowlight and gentle highlight with gentle lowlight
  (`index.ts`).

## Design points 4.4 has to settle (none decided here)

1. **Where the turning look lives**: in `tiles.ts` or a module beside it. It
   needs the `BlockGesture` (move and back, the block binder, the side
   setting) and the turning layer, neither of which `lookOf` receives today.
2. **How the turning layer reaches the drawing**: add it to the compiled
   `play` (`positionPlayBlock` already has `turning`), or read it from
   `start.turned` / `play.id`.
3. **Which way a block turns**: compare `prev.position` and `state.position`
   to find the block and direction, as Twiddle reads `lastX/lastY/lastR` from
   its state. The engine's state records neither; a state field would be a
   change to `board.ts` and every state literal.
4. **The marks**: how a step names the block to ring, the tiles to outline
   and the cells to stripe; what `markedOn` returns for a block game; what
   `speaker()` names where pieces may repeat.
5. **`animLength` by block side**, and the eased `animTime` the midend
   reports.
6. **The text format's arrows** for turned tiles.
7. **The border, bevel width and gentle bevel slots**, compared with
   `tiles.ts`; the engine's turning tiles take Twiddle's gentle bevels "under
   a name of their own".
8. **Existing tile games' frames must not change** (Sixteen, Fifteen, the
   `shunting` and `rolling` fixtures): the block parts must key off the
   gesture.

## Things to do that are easy to forget

- **Browser check.** The `whirling` fixture is not in the app
  (`src/games/index.ts` globs only `src/games/*/index.ts` and
  `src/generated/games/*/*.game.ts`), so a turn each way in Chrome needs a
  throwaway registration, as 1.4 and 3.4 did. Browser checks are Chrome only,
  through the `playwright-cli` CLI (it is a binary at
  `/opt/homebrew/bin/playwright-cli`, not a Skill).
- **The hint's comparison (decision 5)**: record the hand-written game
  through the `Game` contract before it goes, and run the same test on the
  born one. `hint-gesture.test.ts` is near its CI budget.
- `npm run probe` cases in `scripts/feedback-probe-cases.mjs` for each new
  module (`testedVia`, `within` / `find` / `replace`), with a plant for each.
- Record the section in `design.md` with its net lines, counted as
  § "After Sixteen (2.1)" counts them. The draft guessed 400 for the drawing.
  4.2 and 4.3 together are 481, under the 500 that was to be said before 4.4;
  4.4's outline was not in 4.3's count and "nothing says the two would have
  stayed under with it".
- `docs/descriptions.md`, `docs/engine-catalog.md`, `docs/rendering.md` and
  `docs/hints-marks.md` are the guides this touches.

## What was not read, and so is not covered

- `src/engine/position/planners.ts` beyond its name type, and
  `src/engine/solve/permutation-planner.ts` (4.5's `stages`).
- `src/engine/position/turned.test.ts` and the rest of
  `block-input.test.ts` beyond their setup.
- `src/engine/color/palette.ts` beyond `surfaceGrid` and the flash roles.
- The midend's `findMovedMarks` / `movedMarks` (3.4a), which decide which
  marks a move carries off. A turning block's marks are the first case where
  tiles rotate rather than slide, so it is worth re-reading for 4.4.
- `openspec/specs/twiddle/spec.md` beyond its Look requirements, and the
  change's `specs/engine-drawing/spec.md`.
