# Rendering

How a game paints: what the engine paints for it, the per-tile cache and its
diff key, overlays, drag previews and blitters, animation and the win flash,
sizing, and the color palette. It rests on the specs
[`engine-drawing`](../openspec/specs/engine-drawing/spec.md) (the
`GameDrawing` contract, the repaint and animation requirements),
`engine-colors`, `ts-engine` (the win flash) and
[`testing`](../openspec/specs/testing/spec.md) (in-process render
verification). Gesture semantics are [`input.md`](./input.md), what a hint
step draws is [`hints.md`](./hints.md), and the render test harness is
[`testing.md`](./testing.md). A full renderer to read end to end is the fill
board's, [`engine/fill/render.ts`](../src/engine/fill/render.ts).

## What every game does

A game states its look in its description and the engine's board paints it.
These steps bind that engine code
([`fill/render.ts`](../src/engine/fill/render.ts),
[`position/render.ts`](../src/engine/position/render.ts)).

1. Start `colors(background)` from `rolePalette`: the roles every board
   shares (the board, the win flash, the hint's outline, an error, the
   cursor) are the engine's slots, in
   [`engine/color/roles.ts`](../src/engine/color/roles.ts). Number your own
   `COL_*` slots from `FIRST_GAME_SLOT` and fill them from the meanings in
   `engine/color/palette.ts`. See § "The palette: three layers, meaning
   first".
2. Write `computeSize(params, tileSize)` with the border it uses, and export
   the preferred tile size. See § "Sizing".
3. In `newDrawState`, return `tileSize`, a `TileCache` with every overlay
   sidecar registered on it, the sidecars and a `HintMarks`. See § "The tile
   cache and the diff key" and § "Overlay sidecars".
4. `redraw(dr, ds, frame)` destructures what it reads from the `Frame`
   (`game.ts`): the state, the `Ui`, the animation, the flash, the hint step,
   the mistakes and a dead end. A new frame input is a field there, not a
   signature edit in every game.
   In `redraw`, when `ds.tiles.firstFrame()`, draw only what is the game's
   own (the grid's frame). The ground is already laid. See § "The first
   frame and a fresh draw state".
5. Read the displayed step's marks with `stepMarks(hint)`, put them in the
   sidecar, and call `eraseBeforeTiles` before the tile loop. See
   `hints-marks.md` § "Where the band goes, and who rubs it out".
6. For each tile, work out what it should show, the mistake flag, the cursor
   and `flash.win(sweepStep(x, y))` included, and pack it into a key. Paint
   the tile when `ds.tiles.changed(i, key)` says so: it compares the key and
   every registered overlay, and records both. See § "The win flash".
7. In `drawTile`, paint inside the tile's own box, with the shapes of
   `engine/render/draw.ts` and `engine/render/piece.ts`, and end with `drawUpdate`. See
   § "A warm frame must match a fresh one" and § "What a board looks like:
   pieces on a quiet surface".
8. Paint the hint marks after the tile loop, outside any clip.
9. In the painter's test, paint the mistake overlay and assert what it
   drew. Its repaint is `warm-repaint.test.ts`'s. See § "Prove the overlay
   repaints".

## Sections

| Section | Read it when |
| --- | --- |
| The first frame and a fresh draw state | you write a first-frame branch, a ground that is not color 0, or anything that would invalidate a cache |
| The tile cache and the diff key | your game has per-cell state, or a cell's key holds a digit and a candidate mask |
| – Overlay sidecars | a mistake, hint or highlight is handed to the cell painter beside the tile value |
| – A cue with no tile to live in | a cue sits in a margin or a panel with a cache of its own, or you change how a cached cue is drawn |
| – When the packed key runs out of bits | a new flag does not fit the tile word |
| – A warm frame must match a fresh one | `warm-repaint.test.ts` names your game, or its hint paints a mark no run shows |
| – A mark that crosses tiles | a mark, bar or arrow covers more than one tile |
| – Prove the overlay repaints | your game shows a mistake overlay, or repaints its whole frame with no cache |
| – A mark band with `outer: 0` lies inside the tile's clip | a tile's drawn outline is not the rect it clips to, or hint marks pile up as the hint walks |
| Drag previews and blitters | your game has a drag, a held piece or a keyboard cursor |
| – A simulated-release preview lives in `moves.ts` | `redraw` shows what releasing the drag would do |
| – `changedState` cancels a dangling drag | a key can change the board while a drag or an armed key gesture holds a piece |
| – A pointer-following overlay must erase everything it painted | something is painted after the tile loop at pointer or cursor position |
| – A transient affordance needs an authored color | a cursor or drag preview is tinted from the background |
| – A cursor is usually a cache key, not a blitter | upstream saves the pixels under a cursor, or the cursor selects part of a cell |
| A press preview must not look like a commit | a press shows a preview before the release decides |
| When two games share a mechanic, they share its look too | a second game draws a mechanic an engine module already owns |
| – The note-taking cell's picture | your game has notes mode, or a selected cell or region |
| – A shape another game also draws | you write vertex arithmetic for a frame, a bevel, an outline or brackets |
| Bespoke board geometry, draw side | the board is sheared or not a plain grid |
| A rule that input and display both need | `redraw` works out what a click or a move would do |
| Live errors are the rules' | the game marks a broken rule while the board is being filled |
| Special paint shapes | the game has a clue margin or region-inset cells, or its C stores display state |
| – A clue-ring erase must not wipe the grid | clues sit in a margin around the grid and repaint one at a time |
| – Negative-space grids | the grid lines are what the cell fills leave uncovered |
| – Display state in a narrow type | the C keeps a frame counter or a mask in a `bool` or a `char` |
| Animation and flash | a move animates, or `redraw` reads `animTime` |
| – The win flash | always: every game says where its elements are |
| – A route of lines, jumps or joined pieces | the route runs along lines, jumps across the board, or a piece covers several cells |
| – A flash that is not a win | the game flashes for a death, a loss or a dead end, or reacts to being solved |
| Sizing | you write `computeSize` or `newDrawState`, or are tempted to guard on the tile size |
| The palette: three layers, meaning first | you assign any slot in `colors()` |
| – The hues, and what each one says | the game wants a color |
| – What a board looks like: pieces on a quiet surface | you choose how a cell, a state, a given, a wall or a ruled-out mark looks |
| – A region the puzzle gives takes a fill | the board is divided into regions, the player colors regions, or a color names a group |
| – Pieces told apart by color, and a color's name | pieces differ by color alone, or a sentence or the help names a color |
| – A board that has spent a default | a shared role's color (the cursor, a hint, a mistake) is already used on your board |
| – A relative color is a named function | a color is a shade of the background or of another color |
| – Black pieces stay black | a piece, or a word in the help or a hint, is black, white, shaded or lit |
| – Assign the color, never a copy | you spread or rebuild a named color |
| – Declare the scheme beside the palette | the game draws a bevel from `mkhighlight`, or its board is not color 0 |
| – Every board is one tone | you assign the background slot |
| – Highlights from a fixed base | a beveled tile is not the board's color |
| – A cue that equals the background is a bug | a cue is white or near the board's tone |
| – Completed regions share one color | a finished region is filled |
| – An unfinished piece is pale | the player builds a piece up bit by bit, and two bits may prove to be one |
| – Dark mode is the app's concern | a color looks wrong in the dark scheme |
| – When a palette guard names your game | a color test fails, or you restyle the palette |

## The first frame and a fresh draw state

**The engine lays the ground; the game paints everything above it.** On the
first redraw of a fresh draw state the midend fills the whole canvas in color
0 before `game.redraw` runs, and on every other redraw it paints nothing
(`engine-drawing` § "The midend repaints on every transition, rebuilds the
draw state for a new tile size, and lays the ground under a fresh one").
`src/guards/first-frame-coverage.test.ts` holds every game's first frame to
full coverage.

- **A first-frame branch draws only what is the game's own** (grid frame,
  border, fixed artwork) and never repeats the color-0 fill.
- **A ground of another color is the game's to paint**, on its first frame,
  over the midend's (exemplars: the fill engine's `drawFrame`, Untangle).
- **A game that repaints its whole board every frame keeps its own fill**,
  because it is erasing the last frame (exemplars: Cube, Loopy).
- **A fresh draw state is the only cache-stale signal, and a game
  invalidates nothing.** The midend builds one for a new tile size, a
  recreated backing store (`canvasCleared()`) and a replaced palette or font
  (`forceRedraw`); `Midend.size` touches nothing at an unchanged tile size.
- **The midend repaints on every transition and drives the animation and
  flash timer.** A game never schedules its own frames.
- **Full or incremental redraw is the game's own policy, but a game with
  per-cell state uses the tile cache.** A full repaint per frame is visibly
  slow on a large board, and the cache is what makes overlays correct.

## The tile cache and the diff key

The draw state holds one packed word per tile of what the canvas shows. Each
frame works out what the tile should show, repaints only on a mismatch, and
records what it painted. The fill board's `redraw`
([`engine/fill/render.ts`](../src/engine/fill/render.ts)) is the shape, and
[`engine/render/tile-cache.ts`](../src/engine/render/tile-cache.ts) is the cache: a game
never holds a bare cache array or a `started` flag.

- **The engine owns the per-tile test, and the walk is the game's.** A ring
  of clues, a second family of tiles (a clue margin, a panel) and a clip that
  paints its neighbors are loops a game writes around `changed`, with one
  `TileCache` per family. A tile that paints into its neighbors reads
  `overlayMoved` for them before the loop and `forget`s what it painted
  over. Exemplar: [`engine/fill/render/three-d.ts`](../src/engine/fill/render/three-d.ts)
  (a raised value).
- **A tile that moves keys as no tile at rest does and is forced while it
  moves**, by a term of its own after `changed` (`|| moving`), so the
  frame after the move, which keys it at rest, repaints it too. Exemplars:
  [`engine/position/network-draw.ts`](../src/engine/position/network-draw.ts),
  [`engine/position/tiles.ts`](../src/engine/position/tiles.ts).
  **So is every tile at rest that a moving one may pass over**, painted under
  it: a move's own tiles seldom cross one, and Solve's and its undo's do.
- **Ask `changed` before any term that short-circuits it**, and ask every
  tile a whole-panel repaint covers, not up to the first miss: the cache
  records only what it is asked.
- **A board that is not tiles keeps its own form**: a full repaint each
  frame (Cube, Loopy, Untangle) has no cache to own, nor do Numgame's
  elements or Ball Sort's pour. They take the palette roles all the same.

- **Every word of the key is an `Int32Array` element, never a
  `BigInt64Array` one.** `BigInt` is expensive on the hot path. A key that
  needs more bits grows by a word: a `TileCache` built with `words` (up to
  four) compares them together, or an overlay sidecar carries it (§ "When
  the packed key runs out of bits"). Exemplar:
  [`engine/fill/render/tile-word.ts`](../src/engine/fill/render/tile-word.ts).
- **When the candidate set alone exceeds about 26 bits, key it in a word of
  its own**, not a digit and a pencil bitmap in one word. A `1 << n` mark for `n` up to 31 still fits an `Int32Array`'s element,
  sign bit and all. Candidate masks go through `engine/board/candidate-bits.ts`, which throws
  where a shift would wrap. Exemplar:
  [`fill/render.ts`](../src/engine/fill/render.ts) (`GridDrawState`).

### Overlay sidecars

**Every overlay that is not in the tile value must be in the diff test, or it
silently fails to repaint.** A mistake, hint or highlight is painted on top of
a cell, and Check & Save or a hint runs a frame after the move that drew the
cell, so an overlay compared nowhere never shows.

**Never hand-write the two-array comparison.** `OverlaySidecar`
([`engine/render/overlay-sidecar.ts`](../src/engine/render/overlay-sidecar.ts)) owns
repack, stale and commit, one instance per overlay, registered on the
`TileCache` when the draw state is built; its doc says which packer an
overlay takes. Exemplar:
[`engine/fill/render.ts`](../src/engine/fill/render.ts). A board that
folds the overlay bit into the packed tile value cannot leave it out of the
diff test.

### A cue with no tile to live in

**Prefer a bit in the per-tile key over a scalar cache on the draw state.**
A second cache is a second key to forget an input from, and the failure is
silent.

- **A second cache is right only when the cue has no tile**: a panel below
  the board, a margin outside the grid. Then name every input the painter
  reads in its key.
- **The pencil-mode indicator is the shared case.** The engine picks its
  position, and a game with the mode keeps `ds.pencilModeShown` beside its
  tile cache and repaints through `repaintPencilIndicator`
  ([`engine-catalog.md`](./engine-catalog.md) § "`pencil-indicator.ts` —
  the pencil-mode indicator").
- **When a cue stops being drawn as something the key already reads, give it
  its own term in the key.** Turning a cue from a color class into a box,
  passed to the painter as a separate predicate, drops it from a key that was
  the color class.
- **A key's comment is a claim about coverage.** When a class leaves the key,
  remove its label in the same edit.
- **Test it on a reused draw state.** A test that builds a draw state per
  frame meets a cold cache and cannot see a missing key term. A render
  snapshot cannot either: `RecordingDrawing` keeps `drawUpdate` out of `ops`,
  so assert on its `updates` channel, as `pencil-indicator.ts`'s own test
  does.

### When the packed key runs out of bits

**One `Int32Array` word has 31 usable bits, bit 31 being the sign, and
nothing warns when they are gone.**

1. Look first for a flag that is written and never read: one that appears
   exactly twice, its definition and one `val |=`, is dead. A flag for the
   state the painter takes as its `else` is the usual one.
2. With no dead flag, give the key a second word: build the `TileCache`
   with `words` (up to four) and hand `changed` each, or register an
   `OverlaySidecar`. Do not narrow an existing field to free a bit, and do
   not reach for `BigInt64Array`. The key is a repaint cache, not a wire
   format, so nothing outside the renderer limits its words. Say what each
   word holds in a comment, because a field that overflows fails silently.
3. A part of the key no word holds (a string, a list of varying length)
   is a lane of its own, tested beside `changed` after it has been asked,
   so the cache still records the words.

Exemplars: [`position/pieces.ts`](../src/engine/position/pieces.ts) (two words),
[`fill/parts/draw.ts`](../src/engine/fill/parts/draw.ts) (a board of
parts: a second word per square, and its ring key as a string lane).

### A warm frame must match a fresh one

**A frame drawn on a warm draw state must look like a fresh paint of the
same state.** `src/guards/warm-repaint.test.ts` holds every registered game
to it by driving a real `Midend` through seeded input; its header and
`engine/testing/repaint-differential.ts`'s say what is compared and why. Run
it with `npx vitest run src/guards/warm-repaint.test.ts -t <game>`. When it
names a game, the cause is one of these, and each is a rule:

- **Every input the painter reads is a term of the key.** A `Ui` field or a
  mode read in the painter and named by no key term leaves the past on
  screen. Give it a bit and make the painter read that bit.
- **No field is wider than its lane.** A shift counts mod 32, so a value past
  bit 31 lands on another field (`engine/board/candidate-bits.ts` throws).
- **A tile paints only its own box.** Paint to `ts - 1` and let the neighbor
  fill from its own edge.
- **Tiles that share pixels repaint together.** A shared border row, or a
  mark band laid over the border, belongs to both tiles, and a fresh paint
  settles it in loop order. Repaint the neighbor too, or erase before the
  tile loop (`HintMarks.eraseBeforeTiles`) and let every tile the band
  touches repaint on top.
- **Every square a mark crosses carries the mark in its key, and every pixel
  the mark lands on belongs to one of those squares.** Each tile clips to
  what it owns, and a tile on the board's edge owns the ground beside it
  that the mark reaches. Exemplar:
  [`fill/render/tile-words.ts`](../src/engine/fill/render/tile-words.ts)
  keys each square, and
  [`fill/render/tile.ts`](../src/engine/fill/render/tile.ts) clips it.
- **A tile that repaints over a decoration forgets what the decoration
  showed.** A decoration inside a tile's box that repaints only on its own
  change (the pencil indicator in a clue ring's corner) is otherwise filled
  over.
- **Erase a cue on everything that retires it**, not only on the event that
  usually does.

**Read the report before the code.** It names the frame, the event before
it, the first differing pixel, what each canvas shows there and which frame
painted the warm one. Suspect the instrument too: it is an estimate for text
and thick lines.

**A hinted game must have painted every mark its renderer asks for**: each
`role|kind` read through `StepMarks.of(role, kind)` in a role the legend
(`hint.marks`) lists, and every role in the legend must be asked for.

- **A mark the seeded run never shows is searched for**, over the boards
  every sweep deals, each mode's first then each one's next, up to
  `SEARCH_BOUND`; the run prints which board painted what. Nothing is
  pinned by hand, so a change that moves which board a seed deals does not
  fail the guard.
- **A mark no board within the bound reaches** is a hint that never paints
  it on a dealt board, a bound too low, or a mark that goes in `UNREACHED`
  with its reason.
- **A mark that is not a hint mark is outside that requirement.** Pin its
  board and moves in the game's own tests; a born game's are a `positions`
  case with `draws` in its cases file (exemplar: `lightup.cases.yaml`, the
  wash a bulb casts).

**A game that finds mistakes must have painted its mistake overlay on a warm
frame.** The run's check puts the overlay on a board already painted, and
the next event takes it off: the two frames a key without the overlay gets
wrong. Where the seeded run never checks a wrong board, a second run plays
input on the same deal until the check finds a mistake, up to
`SEEK_EVENTS`, so no game pins one. A game whose input reaches no mistake
within the bound fails: raise the bound if more input would reach one.

### A mark that crosses tiles

**A mark that crosses tiles goes into each tile's key, by piece or by
identity.** The choice is the game's, and there is no engine helper for
either.

- **By piece**, the tile's key says which piece of the mark it draws: a
  side, a direction, half a bar, in the game's own geometry. Hint outlines
  are the shared case: their sides are the engine's (`OverlaySidecar`,
  `evidenceSides`, `MarkOutlines.packed`, `engine/render/hint-mark.ts`).
  Exemplars: Bridges' spans, Pearl's edges, Net's sides, Bricks' rule flags.
- **By identity**, the tile's key names the marks crossing it, and the tile
  draws each one whole while clipped to its box. It suits a mark whose shape
  is not a grid's, such as an arrow over three squares, at the cost of a key
  that lists marks. Exemplar: [`position/discs-draw.ts`](../src/engine/position/discs-draw.ts).

**A line drawn as two halves is one stroke where it runs straight.** Lines
have round ends, so two halves meeting in a square's middle overlap, and
their soft edges, drawn twice, darken into a knob at every square a line
passes. Draw a square's two opposite halves as one stroke, and let only a
turn meet in the middle.

**A cross on a side is drawn by both squares, so the hint's outline goes
under it.** An outline band painted after the tiles covers half of every
cross and line on the squares' sides. Draw the outline in the tile, before
what the square holds, with its sides in the key (`drawMarkSides`,
`evidenceSides`). Exemplars: Pearl and Path.

### Prove the overlay repaints

**A cold-frame test proves nothing about an overlay.** On frame 1 every cell
misses the cache, so an overlay missing from the diff test still paints.

- **The hint overlay is guarded for every game with a hint** by
  [`hint-overlay.test.ts`](../src/guards/hint-overlay.test.ts). A game owes
  it nothing.
- **The mistake overlay is guarded for every game that finds mistakes** by
  `warm-repaint.test.ts`, which compares a warm mistaken frame, and the frame
  that takes the overlay off, with a fresh paint (§ "A warm frame must match
  a fresh one"). A game owes it nothing, whether the flag rides a sidecar or
  the tile key.
- **The look is the engine's to test.** `src/guards/mistake-outline.test.ts`
  paints a wrong entry on every fill game with Check & Save and asserts the
  frame draws it in the error color; a game owes no test of its own.
- **The bug needs an overlay handed to the painter beside the key.** A
  sidecar or a hand-packed side channel is where the stale clause has to be
  (`openspec/postmortems/2026-09-09-tile-loop-inversion-withdrawal.md`). A
  flag folded into the tile key cannot be left out of the diff test; what
  goes wrong there is a painter that reads the mistake from anywhere else,
  and the comparison catches that too.

**A game that repaints its whole frame needs none of this.** With no tile
cache it adds no sidecar and erases nothing: `redraw` reads the displayed
step and draws its marks every frame. It owes the z-order: a mark goes under
the content it points at, so the content stays legible, and labels go last,
so nothing covers them. Exemplar:
[`fill/tiling/draw.ts`](../src/engine/fill/tiling/draw.ts).

### A mark band with `outer: 0` lies inside the tile's clip

**Take a hint band's box from the rect the painter clips to, not from the
outline it draws, and check the two against each other.** `HintMarks` with
`MarkBand.outer` 0 keeps no history: the cell's own repaint, which the hint
`OverlaySidecar` triggers, erases the band. That holds only for pixels the
cell may paint, so a game that traces its cell outline a pixel outside its
clip rect leaves the band's outer row in nobody's tile. The symptom is marks
that accumulate as the hint walks and clear on a reload. No recorded single
frame shows it, so run the app.

## Drag previews and blitters

What a game with a drag, a held piece or a keyboard cursor owes on the draw
side. The gestures themselves are [`input.md`](./input.md).

### A simulated-release preview lives in `moves.ts`

**A game whose `redraw` previews a drag by simulating the release keeps move
application in a module of its own.** `render.ts` needs `executeMove` and
the release-move helper, and if those live in `index.ts` the two files
import each other. Put them in a small `moves.ts` both import. In the engine
the release's move is `released` in
[`fill/follow/input.ts`](../src/engine/fill/follow/input.ts), which the
board's renderer asks and then applies.

**Reach for this before a table of cases.** Where a release does one of
several things, ask the release's own function for its move, execute it, and
draw only the gesture's own cells from the result. `render.ts` then holds no
second statement of what a drag does, and cells packed into the tile key
repaint and restore themselves. Read no more than those cells from the
executed board: it carries the release's consequences elsewhere, and showing
them recolors pieces the finger is not on. Exemplar:
[`fill/spans/input.ts`](../src/engine/fill/spans/input.ts) (`previewed`).

### `changedState` cancels a dangling drag

**Make a drag's preview fall back to the plain board when the simulated
move is refused.** When `changedState` cancels a drag, and when the engine
does, is [`input.md`](./input.md) § "A board change under a gesture is the
engine's".

- **Tell:** a `redraw` that calls the game's own move helper on `ui` state
  and cannot handle "no".
- **A keyboard arm is the same bug with a longer window.** A gesture armed by
  Enter and fired by a later arrow sits armed across any number of presses.
  Ask "can a state change make what I am holding false?", not "is this a
  drag?". It is safe when what is remembered is fixed geometry, or when the
  fire derives it again (`changedState`'s doc in
  [`engine/contract/game.ts`](../src/engine/contract/game.ts)).

Exemplars: [`position/hold.ts`](../src/engine/position/hold.ts) and
[`position/carry-input.ts`](../src/engine/position/carry-input.ts)
(`changedState`), with the repro in `carry-input.test.ts`.

### A pointer-following overlay must erase everything it painted

**An overlay drawn outside the per-tile cache owns its own cleanup, in
full.** Before drawing anything at pointer or cursor position after the tile
loop, ask what erases it, tile by tile, off-board pixels included: the
border repaints only on the first frame.

- **The default is to snap the preview into cells**, so the cache's own
  repaint is the eraser ([`input.md`](./input.md) § "The aim drag").
- **A mark on a vertex or an edge needs no blitter.** It straddles up to four
  tiles: give each tile a bit per subcell position of its own 3×3 block and
  let each paint its clipped share, as for dots on tile corners.
- **Sweep the file for the whole class**: grep for paint outside the cell
  loop, not only the overlay you came to fix. A low-contrast affordance is
  an unreviewed one, so look hardest there.

Exemplar: the fill engine's arrows
([`engine/fill/render/layers/aims.ts`](../src/engine/fill/render/layers/aims.ts)),
where a drag under way is drawn in each square it would mark, in that
square's own repaint.

### A transient affordance needs an authored color

**A color derived from the board cannot be prominent against the board, in
either scheme.** A tint computed from the background is pale in the light
scheme, and dark mode adapts it by calculation into another faint tint. Take
a meaning authored for each scheme from
[`color/palette.ts`](../src/engine/color/palette.ts): `CURSOR` for the
keyboard cursor, `DRAG_ADD` for "let go and this is laid". Keep
board-relative derivation for fills, grids and shades meant to sit close to
the board.

### A cursor is usually a cache key, not a blitter

**Fold a cursor that sits inside a cell, or a slot of one, into that cell's
packed key, and draw it in the cell repaint.** The old cell repaints when
the cursor leaves, with no save and restore, and the recording double sees
real ops. Keep a blitter for a sprite that crosses cell boundaries mid-drag
(Pegs' and Signpost's drag sprites). Exemplar:
the fill engine's `FEATURE_CURSOR_SHIFT` in
[`render/tile-word.ts`](../src/engine/fill/render/tile-word.ts) (a
cursor-slot field of the tile's word).

- **The exception is a cell repaint that does not clear the whole cell.**
  Folding the cursor into the key erases it only because the repaint paints
  over where it was. Where the cursor lands outside what the repaint clears,
  the blitter is right, and its draw ops are still recorded, since the
  double no-ops only `blitterSave` and `blitterLoad`. Exemplar:
  [`fill/hubs/draw.ts`](../src/engine/fill/hubs/draw.ts) (module header).
- **Draw the cursor inside the thing it selects, not merely in the right
  cell.** Ask what the selection is before asking where its mark goes: a
  selection that is a region is outlined as a region (§ "The note-taking
  cell's picture"), and a point is marked at a point inside its own part of
  a divided cell.
- **When a selection starts being acted on, ask again whether it is
  legible.**

## A press preview must not look like a commit

**Make a transient press preview distinct from a committed state, or
suppress it on the gesture that usually will not commit.** A preview drawn
like the committed state reads as a glitch when the release does not commit.
Exemplar: the chord's preview (`previewed` in [`fill/buttons/buttons.ts`](../src/engine/fill/buttons/buttons.ts)),
which shows only where the release will act.

## When two games share a mechanic, they share its look too

**A renderer is shared when what it draws is a shared mechanic, not when it
merely resembles another renderer**, which is true of almost any grid game.
Exemplar: the fill engine's tile
([`engine/fill/render/tile.ts`](../src/engine/fill/render/tile.ts)), which
every born fill game draws through; each layer under `render/layers/` says
what it owns, and none asks which game it is drawing.

- **Use a callback when order is the point.** Content goes under the edges,
  and the clip, unclip and `drawUpdate` wrap all of it. Exporting separate
  steps puts that bookkeeping back in both games.
- **The diff key is part of the shared contract.** Unifying a bit layout is
  free only because the flags are draw state, rebuilt by `newDrawState` and
  never in a desc or a save. Check that first, and reserve the game's own
  bits above a named floor.
- **The proof is a byte-clean snapshot, not a green suite.** A pure
  extraction leaves every draw call, argument and order identical. If a
  snapshot needs `-u`, pixels moved and the extraction is wrong.

### The note-taking cell's picture

**Paint a cell's background through `drawCellBackground`**
([`engine/fill/note-taking-cell.ts`](../src/engine/fill/note-taking-cell.ts)), handing
it the rect the game paints. The selected cell then looks the same in every
note-taking game, whether the mouse or the keyboard put it there: the whole
cell washed when typing enters a value, a triangle in its top-left corner
when typing enters a note. The function's doc says how the triangle is sized
and why it is background, under any clue or note in its corner.

- **Pack the cell's `CellHighlight`, three bits, into the tile key**, or the
  old cell never repaints when the highlight leaves.
- **A game that hides the highlight for its own reasons still makes the
  call**, passing `HIGHLIGHT_NONE`. A cell the win flash is on passes
  `HIGHLIGHT_WIN` or `HIGHLIGHT_WIN_LEAD` and the two flash slots.
- **The color is `highlightWash(background)`**, at an index the game names.
  It is not a choice a game makes.

**What differs stays in the game, and says more than the picture can.** A
square with no background to wash keeps a mark of its own (Crossing's wall
takes corner brackets), and a state the picture cannot show adds to it
(Rome's armed cursor adds a `?`). Both are in those games' specs.

**Marks on a cell's corners hide what is drawn there.** Where clues sit where
grid lines cross, corner brackets and the notes triangle lie under them, so a
fill board washes the whole cell in both modes and the pencil indicator says
the mode (`FillPalette.washesCursor`).

**A region takes the picture in its own shape.** Where the fill is the
answer, a wash would read as a different fill, so draw a band in `CURSOR`
just inside the region's whole boundary in both modes, and in notes mode the
corner triangle in the region's first cell. Exemplar: `drawBands` in
[`fill/render/parts-bands.ts`](../src/engine/fill/render/parts-bands.ts).

### A shape another game also draws

**A single shape any other game also draws belongs in
[`engine/render/draw.ts`](../src/engine/render/draw.ts)**: a recessed frame, a raised tile
and its bevel width, a rect outline, corner brackets. A primitive takes a
rect and colors and draws; it needs no callback and no shared cache key. An
arrow from one sprite to another is
[`render/path-arrow.ts`](../src/engine/render/path-arrow.ts)'s `connect`,
given each sprite's outline ([`engine-catalog.md`](./engine-catalog.md)
§ "`draw.ts` — shared drawing primitives").

- **Pass `drawRaisedTile` the pixels the tile covers.** For a tile inside a
  grid line that is `{ x: tx + 1, y: ty + 1, w: ts - 1, h: ts - 1 }`. It
  draws the face too.
- **Take a bevel's thickness from `raisedBevelWidth`**, so one idiom is one
  width at one tile size in every game.

When promoting a shape:

- **Check whether the dimensions drifted across the copies too.** Put the
  extraction (no pixels move) and the sizing fix (pixels move) in two
  commits.
- **If every caller follows the helper with the same next call, the helper
  stopped one call short.**
- **Break the helper deliberately** and see what goes red before trusting an
  unchanged snapshot.
- **The copies may disagree on something invisible in the frame**, such as
  vertex order in a polygon. A snapshot records it, so move those games in
  the commit where a moved recording is expected.

## Bespoke board geometry, draw side

A game that stores an odd-shaped board in a padded rectangle and shears it
on draw keeps the state half (the bounds mask, the neighbor table, the
inverse pointer transform) by [`mechanics.md`](./mechanics.md) § "Bespoke
geometry". On the draw side:

- **Force the tile size even** (`ts & ~1`) in both `computeSize` and
  `newDrawState`, so half-tile shears are exact.
- **The shear, origin and bevel choices are display**: match the look and
  keep the code clean.
- **Check a shear with an SVG dump.** `toSvg` a `renderScenario` frame and
  rasterize it ([`testing.md`](./testing.md)). A wrong offset shows as a
  staircase.

- **On a sheared board only a row's cells share a whole side**, so an
  outline joins cells along a row alone (`joinEvidence`), and a block that
  counts the corners leaves them out.

Exemplar: a fill game's hexagon in
[`fill/render/geometry.ts`](../src/engine/fill/render/geometry.ts), the shift shared with the
pointer (`hexShift`).

## A rule that input and display both need

**Render asks; move code decides**: one function, called by both
([`mechanics.md`](./mechanics.md) § "One function, both callers").

## Live errors are the rules'

**A described game writes no error checker.** Its `Game.rules`, built by
[`describedRules`](../src/engine/solve/described-rules.ts), gives the board
as its description reads it, 0 where undecided, and the module's
`violations` over it ([`descriptions.md`](./descriptions.md) § "Where a rule
breaks"); its redraw takes the marks from
[`liveErrors`](../src/engine/render/live-errors.ts), passing the previewed
grid while a gesture is live, and paints only what they say:

- **A state's own live errors are read once and shared**: `liveErrors` with
  no grid of the caller's is memoized by the state, which is immutable, as
  the moved-marks search draws a frame several times over. So a renderer
  never writes into what it returns, `at` included; it reads its own
  additions beside it.
- **A violation at two elements is a pair**, drawn between them where the
  game has a mark for two pieces clashing (Tents' diamond on the shared side
  or corner), and on both otherwise.
- **Any other violation marks its elements**, and a clue's marks the clue.
  A fill board reads its cells' shape first
  ([`engine/fill/render/layers/live-errors.ts`](../src/engine/fill/render/layers/live-errors.ts), `lineShape`):
  three or more in a row along part of a line get a bar along them, two or
  more whole parallel lines a bar across each, and the rest their pieces in
  error, which a pair piece shows as a `!` badge (Unruly's run of three,
  its two lines alike, an over-full line's pieces). A shape, never a rule's
  name, so no game names its rules to the renderer.
- **Where a fill board marks a broken clue is fixed per kind as the game
  is built** (`render/setup.ts`, `breachPlaces`): at its line, margin, slot,
  disc, center, gap or part, on the record beneath the board (a list, a row
  of counts, Wordtrail's boxes or a tally, which strikes a piece found too
  often in red itself), along a spelled record's squares, or at its cell or
  edge. A kind dealt with none of these fails the build, never a player's
  redraw, and a tally's board clue counts as dealt; a new way to draw a clue
  adds its place there.
- **A violation the description labels (`breaches`) is its labels
  alone**, in `LiveErrors.labels` and in neither `at` nor `byRule`: a fill
  board writes each small in red over or under its square
  ([`layers/breaches.ts`](../src/engine/fill/render/layers/breaches.ts)),
  where a failed product's four squares in red would say nothing of which
  product failed (Group's `(ab)c` and `a(bc)`).
- **A game that draws one rule's breach its own way reads `byRule`**, the
  rule named by a constant typed as its module's `RuleName`, so renaming or
  moving the rule fails the typecheck.
- **`rules.grid` reads what one rule makes certain of every answer**, so a
  statement read alone sees it as the player does: Light Up's lit square
  holds no bulb; and in a one-loop game (`linesHeld`, Loopy
  and Pearl) an open edge at a dot with two lines is none, and every open
  edge is once a loop closes, so the loop and the lines apart from it are
  each finished, and a clue it leaves short shows; and in a game of regions
  as walls (`regionsHeld`) an open edge inside a group the walls close off
  that must be one region is none, so a wall left inside it, or a number
  inside it short or over, shows. A described game states which groups
  those are (`play.closed`, a formula of the group `G`: `|G| <= k` in
  regions of `k`); the fill board reads it for the live errors and shades
  such a group finished where its own rules hold, judged with every edge
  it does not touch undecided, so a neighbor in error takes nothing from
  it (`render/layers/finished.ts`). A game whose space is
  no grid passes `space` instead of `size` (Loopy's tiling).
- **A mark the description reads through its `of` goes in as the last of
  `deals`**, a mask of values per element (Tracks' square marked track;
  Bridges' line, from the bridges drawn to what its limit, the island
  marked done and both islands' needs allow),
  and the rules then offer `marksHold`, which the guard asks of the
  answer at each board a hint walk passes ([`descriptions.md`](./descriptions.md)
  § "Where a rule breaks").
- **A reading the player opts into is passed to `liveErrors`, never made
  `rules.grid`**, which the guard holds to the answer: Net's loops through
  unlocked tiles read the tiles as turned, for one rule's marks, where the
  preference asks for them.
- **What the rules do not say is not an error.** A game that flagged more
  (a heuristic, a "largest piece wins") flagged a guess; a game that flagged
  less now shows what its rules already make certain. Where the marks are
  too coarse, the fix is the statement's shape or the compiler's bound on
  its form, so every game gains it.

Exemplar: [`engine/fill/render/layers/live-errors.ts`](../src/engine/fill/render/layers/live-errors.ts) and
`rulesOf` in [`engine/fill/answer.ts`](../src/engine/fill/answer.ts).

## Special paint shapes

Three shapes a port meets on the drawing path.

### A clue-ring erase must not wipe the grid

**Do not fold a clue margin's four per-side erase rects into one uniform
rect.** A game with a margin of clues repaints one clue tile at a time, and
on one edge the grid's outermost border line lands on the clue tile's first
pixel, so a symmetric erase wipes it. The asymmetry is load-bearing. Pin the
invariant, "no clue-tile erase overlaps the grid's outline box", and not the
pixel offset. Exemplar: `salad-render.test.ts` ("does not let a border
clue's erase wipe the grid's outline").

### Negative-space grids

**Where the grid lines are negative space, do not add the lines you cannot
find.** The first frame floods the canvas with the border color, and every
square paints its own background rect, inset by one pixel everywhere and
further on each side that meets a different region. What the fills leave is
the grid; stroking the boundaries draws it twice. Assert the inset in a
render test: a square whose neighbor shares its region against one whose
neighbor does not, expecting a wider rect. No game draws its grid this way
now: Rome's did, until its board was born and drew its areas' walls.

### Display state in a narrow type

**A display-only value stored in too narrow a type is a bug to fix, not to
port.** On the drawing path a visual improvement is the point.

- **Tell:** a frame counter, phase index or animation step stored in a
  `bool` or a `char`; any bitmask copied into a narrower local before use.
- **A snapshot alone does not show that an animation is moving.**
- **When the input that exposes it is one the generator never produces,
  build the board by hand through the game's own codec** for the regression
  test. That also proves the input is reachable in play.

Exemplar: a born board's notes, a bit a value in an `Int32Array`
(`FillBoard.pencil`, [`fill/board.ts`](../src/engine/fill/board.ts)), where
the hand-written Seismic's narrower mask once dropped its 9.

## Animation and flash

**`animLength(a, b, dir, ui)` returns a duration, the midend runs the timer,
and the game interpolates in `redraw` from `animTime`.** A transition with
no animation paints once. Animation frames, the first included, are driven
by the timer (`engine-drawing` § "The midend repaints on every transition,
rebuilds the draw state for a new tile size, and lays the ground under a
fresh one").

**`animTime` arrives eased, so interpolate linearly in it.** The midend
passes it through `easeOut` (`engine/render/easing.ts`): a move starts fast and
settles, in every game alike. Do not ease again in `redraw`, and do not
read a constant speed from `animTime`; a move of several stages (Cube's
rolls, Ball Sort's stream of balls) plays them in order, front-loaded.

**Only a change of position ends an animation.** An input that changes the
`Ui` alone (`UI_UPDATE`, a hover, a release that tidies the `Ui`) leaves a
move's animation and any flash running (`engine-drawing` § "A change of the
Ui alone leaves an animation running"). So `redraw` can be handed an
`animTime` partway through with a `Ui` that has moved on: paint the `Ui` as
it is.

### The win flash

**The win flash is the engine's, and a game only says where its elements
are** (`ts-engine` § "The win flash is one traveling highlight in every
game"). Its timing, its length and what reduced motion shows are
[`engine/render/win-wave.ts`](../src/engine/render/win-wave.ts)'s and the midend's, and a
game has no hook for any of them.

In the loop where `redraw` builds an element's flags, ask
`flash.win(position)` and paint the element lit when the answer is not
`WIN_NONE`. The position is the element's
place along the route, in steps (`ts-engine` § "A game gives each element a
position, and the route is which position it gives"):

| The board holds | Position | Exemplar |
| --- | --- | --- |
| a path | the element's step from the start | Tracks, Ascent, Signpost |
| a loop | `loopSteps` of its elements in route order | Loopy (`loopOrder`), Pearl |
| a network fed from a source | breadth-first distance from the source | Net, Netslide, Flood |
| none of these | `sweepStep(x, y)` of its center: a diagonal, bottom left to top right | Solo |
| none of these, and no grid | `sweepRanks(centers)`: the same diagonal by rank, so scattered elements leave no dark stretch | Untangle's points, Map's regions |

Four rules a game can break without a type error:

- **Ask for every element that can light, on every frame, and for no
  other.** The engine learns the route's two ends from the positions asked
  about in the frame before. A square off the path is never passed in, and
  the asking happens before the tile cache's comparison, not inside a branch
  the cache can skip.
- **Ask once per element per frame.** A redraw that paints in two passes
  asks before them and reads the answer in both.
- **The tone, not a lit bit, goes in the tile's diff key.**
- **Work the route out only while `flash.winning`.** A loop walk or a
  breadth-first search on every ordinary frame is waste.

**Paint a lit element in the tone's color and change nothing else about
it** (`engine-colors` § "A solved flash drawn as a color takes a shared
color"). `flash.win` answers `WIN_LEAD` or `WIN_BODY`, and `winSlot(tone)`
picks the role slot for it, `COL_FLASH_LEAD` or `COL_FLASH`.
An element with a ground has the ground filled and keeps what it holds on
top; a line is drawn in the color, and a thin one wider than at rest.

**A game writes nothing for when the flash plays** (`ts-engine` § "The win
flash plays on a forward move that solves the board"): the midend starts it
after the winning move's own animation, and withholds it after Solve.

`src/guards/win-flash.test.ts` paints every solvable game's solved board
through a flash. Pin the route in the game's own test: `winFlashRun` paints
the flash and `expectWinFlashTravels` asserts it lit every element once, in
the order of the positions handed over (`engine/testing/win-flash.ts`;
exemplar `tracks-flash.test.ts`).

### A route of lines, jumps or joined pieces

**Where the route runs along lines across the cells (a track, a path, a
network's wires), light the lines and leave the cells** (`engine-colors` §
"A route drawn as a line lights the line"; exemplars Tracks, Path, Net). A
line that already rests in the body's yellow, as Net's powered wire, is
drawn wider while lit, so the body shows on it. A line mostly hidden under
what the cells hold, as Ascent's dashes between its number discs, is not
that route: its cells are.

**A path whose steps jump across the board draws its route while it
lights.** Signpost's consecutive numbers are seldom neighbors, so its lit
squares alone read as squares popping at random. It asks about the
positions between two numbers as well and draws the lit stretch of a line
from one square to the next, stopping short of their numbers. The line
crosses tiles: the frame after one drew it repaints every tile.

**A piece over several cells lights whole** (Dominosa's domino, a Boats
boat): each of its cells asks about the piece's middle, and the piece is
filled in the tone over its cells' own surface.

### A flash that is not a win

**`flashLength(a, b, dir, ui)` is for a flash of the game's own**: a death
(Inertia, Mines), a board with no move left (Same Game).

- **Return 0 for a win.** The midend asks on every transition, and a nonzero
  answer replaces the win flash.
- **Read it in `redraw` as `flash.time`**, seconds in. `flash.time` is 0
  through a win and `flash.winning` is false through a flash of the game's
  own, so a redraw needs no `Ui` field to tell which it is drawing.
- **A loss's blink is the engine's `lossBlink`** (`win-wave.ts`): over
  `LOSS_BLINK_S`, every element's tone is `WIN_LOST` on the first and third
  beats, which `winSlot` paints in the error color, so a redraw that keys
  its tiles on the tone draws it with no code of its own. A planning game
  blinks so on the move that loses it.
- **A game that reacts to becoming solved in another way, such as hiding its
  cursor, does it in `changedState` on the transition into solved**, never
  as a side effect of drawing the flash.

## Sizing

**`computeSize(params, tileSize)` is the pure size function, and
`newDrawState(state, tileSize)` builds the draw state at the chosen size.**
Derive any tile-size geometry (radii, gaps, offsets) in `newDrawState`, so
`interpretMove`'s coordinate mapping and `redraw` agree. `preferredTileSize`
is the baseline (its default is on `Game.preferredTileSize`).

- **A draw state lives at one tile size, so a game writes no resize
  invalidation** (`engine-drawing` § "A draw state is at one tile size for
  its whole life"). No `if (ds.tileSize !== ts)` guard, no cache wipe, no
  dropping a wrongly sized blitter: for a blitter allocated lazily in
  `redraw`, `if (!ds.bl)` is the whole check.
- **`redraw` and `interpretMove` are handed a draw state that is non-null
  and at the size on screen** (`engine-drawing` § "A game is handed a draw
  state, never the absence of one"). No `if (!ds) return;` and no
  `ds?.tileSize ?? PREFERRED_TILE_SIZE` ([`mechanics.md`](./mechanics.md)
  § "interpretMove and UI_UPDATE").
- **The draw state's field is `tileSize`**, also for a board that is not
  tiled, whose scale is the number `newDrawState` is handed.
  `src/guards/capability-surface.test.ts` records the field names, and another
  spelling shows there as a line.
- **A game with notes mode finds room for the pencil-mode indicator**
  ([`engine-catalog.md`](./engine-catalog.md) § "`pencil-indicator.ts` —
  the pencil-mode indicator").
- **A border constant that looks surprisingly small is upstream's
  `NARROW_BORDERS` variant.** Leave it.

## The palette: three layers, meaning first

**A game contains no color value. Not one** (`engine-colors` § "A game
contains no color value"). Every color a game shows is a reference into the
collection's color system, or a call to a shared function from it. The fill
board's palette
([`fill/render/palette.ts`](../src/engine/fill/render/palette.ts)) is the
shape: it starts from `rolePalette`, which fills
the slots every board shares, and assigns its own from the meanings,
`out[COL_SHADED] = SHADED`. Which of three layers you reach for is the
decision:

- [`engine/color/palette.ts`](../src/engine/color/palette.ts) holds **the
  meanings**, and is the default: roles such as `ERROR`, `CURSOR` and
  `SHADED`, and functions of the background such as `cellSurface` and
  `highlightWash`.
- [`engine/color/colors.ts`](../src/engine/color/colors.ts) holds **the
  palette itself**: the named colors, most at three intensities (base,
  `_WASH`, `_BOLD`), and the sets made to be told apart (`FREE`,
  `REGION_FILLS`, `FOUR_FILLS`).
- [`engine/color/materials.ts`](../src/engine/color/materials.ts) holds
  those of a board of beveled blocks and of the pieces drawn on one in a
  family of their own (the monsters), which no shared role names. Also
  functions.

A token has no `COL_` prefix, which here means a palette index, so a game's
index constants and the tokens never collide. Nothing outside a game
addresses its palette by number, so the order of its `COL_*` constants is
its own, from `FIRST_GAME_SLOT` on. A test names a slot, never its number.

- **A role's slot holds the role's color.** A slot named for a role that
  holds another color keeps a slot of its own, named for what it is: a
  purple cursor is `COL_PURPLE_CURSOR`. A second slot that held a role's color is the role,
  or the role under the game's own name (`COL_MISTAKE = COL_ERROR`).
- **A board whose slot 0 is not its board** (Untangle's dead space round
  the play area) keeps slot 0 for what the midend lays, gives the board a
  slot of its own, and names it in `paletteScheme`.

- **The cursor** is `CURSOR` when it is a mark (a ring, outline, line or
  disc) and `highlightWash` when it fills a cell under the cell's content.
  On a board that has spent green, the second choice is `PURPLE` (the doc on
  `CURSOR` says why).
- **"This clue is done"** is `clueDoneColor` for retired text and
  `REGION_DONE` for a completed fill.
- **Reach past a meaning to a named color only where the name is
  load-bearing to the player**: a member of a set whose job is to be told
  apart, or a color the game says out loud (§ "Pieces told apart by color,
  and a color's name").
- **A game whose board has spent the default may pick a different named
  color, and says why on the assignment's line or the line above**
  (§ "A board that has spent a default").

### The hues, and what each one says

**One hue says one thing on every board**, and the logo says the same: a grid
of the player's violet in an amber bubble, the hint speaking.

| Hue | What it says | Tokens |
| --- | --- | --- |
| pale blue, deep navy in dark | the board, and the surfaces that are steps off it | `BOARD`, `cellSurface`, `surfaceGrid`, `wallFill` |
| navy ink, near-white in dark | what the puzzle gives, and every line | `INK` |
| violet | what the player makes: a piece, an entry, a finished region | `SHADED`, `PLAYER_ENTRY`, `REGION_DONE` |
| amber | a light, a goal, the win (led by a glint, orange in light and white in dark) | `TWO[1]`, `GOAL`, `FLASH`, `FLASH_LEAD` |
| the region fills | areas the puzzle defines | `REGION_FILLS` |
| red | a mistake | `ERROR` |
| green | where you are, or what you hold | `CURSOR` |

A new game that wants a color looks here first: the hue that already says it is
the one to take.

### What a board looks like: pieces on a quiet surface

**Take the look of a board of pieces from the engine, by reference.** These
hold for every game they fit. The requirements are `engine-colors`', from
"The engine owns what a board of pieces looks like" on, and each bullet
names the one it applies.

- **The board recedes and the content carries the color.** A cell is
  `cellSurface`, the line between cells is `surfaceGrid`, thin, and the
  frame around the grid is no heavier than it.
- **A state is a piece, drawn with `drawPiece`**
  ([`engine/render/piece.ts`](../src/engine/render/piece.ts); "A piece is drawn inset on
  its cell"). State is never a step of gray alone.
- **A piece over two cells or more is one tile, drawn with `drawPiecePart`**:
  a domino (Dominosa, Norinori's shaded pairs) or a boat. Each cell draws its
  part, reaching its cell's edge on the joined sides, so the side its partner
  is on goes in the tile key, and the tile is clipped to its cell, or the
  later half's edge paints over its partner's half of the divider. A domino
  has a divider in the board's own color; a boat has round ends and none, as
  it is one hull. A piece that bends is cut back at the inside of its bend; where
  each part of a dealt partition holds one, `play.pieces` joins it and gives it its shape's color once it is whole (Fourfold). In a
  fill game a painter that `runs` (`hull`) is told its
  joins by the engine, its way still open (`JOINED_OPEN`) drawn as a small
  square, so a game writes no join rule of its own. A joined piece covers the line or wall between its cells:
  a wall through it reads as two pieces, and the wall still shows beside it.
  Two rounded pieces with a bar between them read as a lump, not a tile.
- **Two states where neither is the important one are `TWO`, and the game
  names no hue** ("A game that uses the pair names no hue or shape of its
  own"). It takes `TWO[i]`, `TWO_SHAPES[i]` and, for its hint words and
  verbs, `PAIR_NAMES[i]` (a description says `{piece term}`), and its help
  page writes `{{pair:0}}` and `{{pair:1}}`
  ([`help-pages.md`](./help-pages.md)). Exemplars:
  the painters `block` and `disc`
  ([`engine/render/pieces/pair.ts`](../src/engine/render/pieces/pair.ts)),
  which [`unruly.description.yaml`](../src/games/unruly/unruly.description.yaml)
  paints with. A planning game's `draw:` names its layer as a `pair`
  ([`engine/position/render.ts`](../src/engine/position/render.ts)), or an
  arrangement as `tiles`
  ([`engine/position/tiles.ts`](../src/engine/position/tiles.ts)), which are
  followed and marked by their value and not by their cell (but where a
  `block` gesture turns them,
  [`engine/position/block-draw.ts`](../src/engine/position/block-draw.ts),
  which turns each with its block, its bevel's edges in the gentle
  pair of `bevelOn` on the way round, and marks
  them by their cell), or its pieces of
  several cells as `pieces`
  ([`engine/position/pieces.ts`](../src/engine/position/pieces.ts)), which
  are drawn and lit whole, and marked by their cells under the name of their
  layer (a piece its move keeps to one axis gets a double arrow along it, read
  off the move, so a description says nothing for it), or as a `network`
  ([`engine/position/network-draw.ts`](../src/engine/position/network-draw.ts)),
  marked by its cells, or as `paths`
  ([`engine/position/path-draw.ts`](../src/engine/position/path-draw.ts)),
  marked as pieces of several cells are and lit as lines. How a path looks is its art's
  ([`engine/position/path-art.ts`](../src/engine/position/path-art.ts)), which
  draws it at rest, clipped to each cell, and on its way out. A line for a player's mark takes its route from the cells
  alone, never from the rules, or drawing it would check the mark.
- **Shaded or not is the `SHADED` piece alone** ("Shaded or not is the
  pair's first member alone"): a cell ruled out is quiet surface with a
  cross, and an undecided one is plain surface. The words are `SHADED_NAME`
  and `UNSHADED_NAME`, never "black" and "white". A game whose two states
  are both the player's making (Flip's lit and unlit) takes `TWO`.
- **A shaded square says something is there** (owner, 2027-01-01): a boat, an
  island, a wall that stops a number's sight (Range), a block over a number
  (Singles). So in a puzzle that parts the board in two, ask which side is the
  thing and which is what is left, and shade the thing, whichever side the
  puzzle shades elsewhere. Where the usual drawing is the other way round
  (Nurikabe's sea), name the two sides for what they are, land and sea, not
  shaded and clear, and say so on the help page.
- **Ruled out is a cross in every game**: a cell, slot or square the player
  has said holds nothing takes `drawRuledOutCross`, never a mark of the
  game's own. Where the puzzle has its own mark for a kept cell (Singles'
  ring around its number), that is the mark.
- **Where the work is coloring the whole board one way or the other, a clear
  square is the `clear` painter** (`engine/render/pieces/stock.ts`; "A board colored half and half gives its
  clear squares a surface"). A retired number on it takes `CLEAR_MARK`, not
  `clueDoneColor`, and a contradicted number is a badge. A game that draws
  the bare cross (`git grep -l drawRuledOutCross -- src/games`) and might
  fit is put to the owner with a drawing, not changed.
- **Content beyond two states is `MOVED`, `GOAL` or, for the figure the
  player steers, `CURSOR`'s green** ("The pair's hues carry what a player
  moves, seeks and finishes"). One kind of placed thing is `SHADED`. A drawn
  line takes none of them, since beside the hint's line of the same width it
  is a pair a color-blind player cannot tell; nor does text. A hue that is
  the puzzle's own meaning stays (Map, Flood, Undead).
- **A given is told by the cell under it** (`GIVEN_SURFACE`), not by a mark
  on the piece.
- **The two surfaces mean one thing everywhere.** The plain cell is "still
  yours to work" and the lifted one is "settled": a given, a locked tile, a
  hub that has what it needs, a closed region, a square still covered. A
  game that needs a second cell tone takes the lifted surface for the
  settled side and says which reading it is at the assignment.
- **A selected cell is `highlightWash` and a finished region is
  `REGION_DONE`**, so neither is taken for a given. A finished region is
  never a step of gray. A game whose clues each wear a region fill
  (`REGION_FILLS`) finishes a region in its clue's fill instead, and draws
  a line in that hue from `REGION_LINES`, never from the fill itself, which
  is too pale to read as a line. Exemplar: `engine/fill/render/palette.ts`
  (`play.colored`).
- **A wall is one strong fill** (`wallFill`), not a game's own black. A digit on it is the pinned `WHITE`.
- **A glyph that sits on a piece is a badge**: its own disc, with the glyph
  in the fill's text color (`ERROR` under `ERROR_TEXT`). Where a piece is
  itself the error's red (Magnets' + pole), the disc takes an `INK` rim
  (the owner, 2026-11-21).
- **Nothing is drawn for decoration alone.** Every mark belongs to an element
  that carries state, a rule or a way to act: a piece, a cell, the board's
  edge. An embellishment of such an element is welcome, drawn as part of it
  and sized with it: a bevel, a needle's eye, a mine's glint, a monster's
  face. A mark that stands on its own and says nothing is not, however
  faint: a texture on the empty surface, an ornament in a dialog (the owner,
  2026-12-19).

### A region the puzzle gives takes a fill

- **A region the puzzle gives may take a fill in place of `cellSurface`**
  ("The palette holds one set of fills for regions"): one of `REGION_FILLS`,
  the region palette, eight faint fills of which a board takes the first
  four, six or eight, with `regionFills`
  ([`engine/generate/region-fill.ts`](../src/engine/generate/region-fill.ts)) choosing so
  that regions sharing a side differ. It says only "these cells are one
  region": the heavy border still tells two regions apart, and everything
  else is drawn over the fill as over the plain surface. A mistake's wash
  and the win flash take its place. Exemplar: a fill game's parts
  ([`engine/fill/render/layers/surface.ts`](../src/engine/fill/render/layers/surface.ts)).
  On a fill board, a partition listed among the units is the one walled
  and filled; a second, dealt beside it (Killer's cages), is drawn inset
  with its clues; a diagonal unit is stroked. A diagonal that is no unit
  but frames the board (Group's identity line) is `play.leadingDiagonal`.
  - **A region's color is one value a scheme in every game** (the owner,
    2026-10-15: consistency first), so a yellow region in Map and in Star
    Battle is one yellow in both schemes.
  - **Where the fill is the player's answer**, the game takes `FOUR_FILLS`,
    the first four as themselves in the order its numbers name them, and
    `FOUR_NAMES` for the words. Only the first four stand off a region with
    no color, so such a game has four. A dot or a swatch of the color drawn
    on a surface that is not the color takes `FOUR_FILL_MARKS`, stronger in
    the dark scheme, where a dot of the fill's own value does not show.
    Exemplar: Map, its pencil stipples.
  - **A color that names a group rather than a region**, as Signpost's
    chains do, is the palette's eight in turn and repeats past the eighth;
    the group's own label tells two of one color apart. Two fills are never
    mixed for a ninth: a mix of two fills this faint is a gray near the
    others.
  - **A game with numbers, notes or `REGION_DONE` in its regions is put to
    the owner with a drawing first.** Measured on the palette, not yet in
    the app: a pencil note and a player's entry read weaker on a dark fill
    than on a plain cell, and `REGION_DONE` is close to the light violet.

### Pieces told apart by color, and a color's name

- **A color's name is a `ColorWord`** (`engine/contract/color-word.ts`), a word
  for each scheme, since a dark value can leave its light word (Map's dark
  yellow is a brown). A sentence takes it as a `phrase` part and is shown in
  the scheme in force. A text shown alike in every scheme, a help page, a
  control's `does` or a mark's own words, takes `.only`, which refuses a
  color with two words. `colors.test.ts` holds every word to its color in
  both schemes. A painter that is a color alone carries its word
  (`Painter.word`), and a board of pictures named by that word says it in
  the player's scheme in every hint sentence (`spokenOf`, `glyphs.ts`).
- **Pieces told apart by a color that means nothing take `FREE`**, the one
  such set, its first members first: Flood's tiles and Guess's pegs, whose
  color is all that tells them apart, and Path's pairs, whose numbers say
  which is which. Only a game with that second carrier may repeat it past
  its ten, spread by `spreadColors` (`engine/render/spread-colors.ts`). No member
  is near the error, the cursor, the drag or the hint's first ring and
  outline, so a piece never hides a mark. A game drawing pale members as
  lines on the light cell edges them in `BLACK`, and one that writes a
  number on a member takes `FREE_TEXT`. Exemplar:
  [`fill/render/palette.ts`](../src/engine/fill/render/palette.ts), a line
  through numbers.

### A board that has spent a default

- **A departure from a shared role says why on the assignment's line or the
  line above** (`engine-colors` § "A departure from a shared role is stated
  at the assignment").
  [`palette-departures.test.ts`](../src/engine/color/palette-departures.test.ts)
  fails a bare departure in a slot named for a cursor, a held or dragged
  item, a hint or a mistake. Exemplar:
  [`fill/hubs/draw.ts`](../src/engine/fill/hubs/draw.ts) (`PURPLE` cursor).
- **Pick the replacement against everything it lands on, in both schemes.**
  A cursor sits on every material the board has, and the lightness ladder
  flips in the dark scheme, so an argument from one scheme's ordering fails
  in the other. Where no lightness clears both ends, choose by chroma and
  hue: a strong color against a neutral reads at equal lightness, and it
  should be opposite in hue to the materials, not adjacent. Exemplar:
  [`position/pieces.ts`](../src/engine/position/pieces.ts).
- **If nothing in the palette fits**, record the color in `palette.ts` as a
  meaning, with why no other meaning and no named color serves. Aim to add
  none.

### A relative color is a named function

**A color defined relative to something is a named function in
`palette.ts`**, never `bg[0] * 0.9` written out in the game. The game
is handed a light background in both schemes, and the app adapts the
returned palette itself. So a color that must stay legible against the board
is a function of the background, and an absolute color is a named one.

`scale(c, 1 / 1.5)` is not `c / 1.5`: the ratio is not representable. Use
`divide(c, 1.5)` ([`color-token.ts`](../src/engine/color/color-token.ts)).

### Black pieces stay black

**A color that means "this piece is black" or "white" is `BLACK` or `WHITE`
from `colors.ts`, not `INK` or `PAPER`.** They look the same in the light
scheme, but `INK`, `PAPER` and a bevel's highlight invert in the dark
scheme, and a piece's color is its identity and is pinned.

- **A color your words name is a piece's color.** A help page names a piece
  by the rules or its shape first ([`help-pages.md`](./help-pages.md) §
  "A game's page"); where the help page, a hint or a parameter label still
  calls something black, white, shaded or lit, paint it in a pinned color.
  Where the thing really is ink, fix the word.
- **A digit on a pinned cell is pinned with it**, and a grid between
  pinned-white cells is `GRID_DARK`.
- [`help-lightness-words.test.ts`](../src/guards/help-lightness-words.test.ts)
  holds the help page to this. It checks that the palette holds such a
  color, not where it is painted, so look at the dark frame too.

### Assign the color, never a copy

**Assign the token itself.** A named color carries its dark value as an own
property of the array, so `[...BLACK]` is the right color with its scheme
decision removed, and no test catches that in general.

### Declare the scheme beside the palette

**What a palette needs from the color schemes beyond its tokens is
`Game.paletteScheme`, written with the game's own `COL_*` constants.** Most
games declare nothing. It names slots and never a color: a color that is
wrong in the dark scheme is fixed by authoring the dark value on its token.

- **`darkSwaps` are the pairs dark mode exchanges.** A bevel whose dark
  values are calculated lists its highlight and lowlight to stay lit from one
  side. A highlight used as a cursor or a selection is not a bevel and stays
  out. A bevel from `bevelOn`, or from `mkhighlightSpecific` on a base that
  authors its dark value, authors its own and must stay out: the swap would
  turn it over.
- **`board` is the color the board is painted in, when it is not color 0.**
  The page around the canvas takes it. Exemplar: Untangle.
- **A bevel's color that is also a tint or a fill takes two slots holding
  the one color, and only the bevel's is swapped.** A swap changes the dark
  value of every use of the slot, and a tint wants the opposite of what a
  bevel wants.

Exemplar: [`position/pieces.ts`](../src/engine/position/pieces.ts).

### Every board is one tone

**Assign the color `colors()` receives to the background slot, and never a
copy of it.** It is the engine's `BOARD`, handed over by `resolvePalette`
([`color-mkhighlight.ts`](../src/engine/color/color-mkhighlight.ts)), and its
dark value rides on the array. The page has no say in it. Call `mkhighlight`
only for the bevel trio. The board is near white, so a highlight has little
room above it and the lowlight carries the bevel.
`src/puzzle/board-background.test.ts` holds every registered game to one
board.

### Highlights from a fixed base

**A highlight and lowlight from a color that is not the board come from
`bevelOn(face)`, where the face authors both its values and must stay put, or
from `mkhighlightSpecific(base)`, not `mkhighlight(board)`**
([`color-mkhighlight.ts`](../src/engine/color/color-mkhighlight.ts)). The
last extrapolates a near-extreme base toward the opposite extreme; the others
never do. Exemplars: a sliding tile, and Slide's blocks.

### A cue that equals the background is a bug

**A cue that has to be seen is a clear step away from the board, in both
schemes, and a determined state does not look like an undecided one.** A
highlight upstream draws as pure white may be invisible here. Take the
surfaces of § "What a board looks like: pieces on a quiet surface". When a
game's own color nearly equals its background, fix it.

**Pair the cue with a `GamePref` when it is a solving aid and not game
state.** Exemplars: [`fill/hubs/draw.ts`](../src/engine/fill/hubs/draw.ts)
(`COL_SATISFIED`, under the `mark-satisfied` pref Spokes' description names),
[`fill/spans/draw.ts`](../src/engine/fill/spans/draw.ts)
(`auto-mark-complete`, likewise Bridges').

### An unfinished piece is pale

**Two pieces in two colors read as two different things, so a color that may yet
prove to be another's is drawn pale and comes up whole when the piece is
finished**: a chain not yet numbered, a band not yet closed. Take
`unfinishedPiece(surface, color)`
([`color-token.ts`](../src/engine/color/color-token.ts)) for a color of `FREE`,
and keep what else tells the piece apart, a symbol or a letter, at full
strength. Say in the help that two pale pieces may be one. Where a piece's own
joins can be seen, give it no color of its own until it is finished (Loopy,
Wordtrail).

### Completed regions share one color

**Fill a completed and correct region with `REGION_DONE`**
([`palette.ts`](../src/engine/color/palette.ts)), never an invented hue.
Compute validity per wall-bounded component, key the tile cache on it so it
paints and clears as regions complete and break, and rank it below flash and
hint fills. A fill game's answer on the edges states when a closed group is
one region (`play.closed`), and the engine shades it
([`render/layers/finished.ts`](../src/engine/fill/render/layers/finished.ts)).
A board of numbers states its finished squares and its walls as formulas of
the values (`play.finished`, `play.walls`).

### Dark mode is the app's concern

**Do not make a color derivation luminance-aware in the game.** `colors()`
never sees a dark background; the app adapts the returned palette, taking a
token's authored dark value first, calculation otherwise, and the game's
`paletteScheme` on top. A luminance test in a game is dead code.

**When a derived dark value is wrong, author the dark value on the role
with `token(light, dark)`**; do not patch the game. Exemplar: `ruledEdgeColor`
in [`palette.ts`](../src/engine/color/palette.ts), used by
[`fill/tiling/draw.ts`](../src/engine/fill/tiling/draw.ts).

### When a palette guard names your game

**After a restyle, run `npm run icons`** and look at the pictures: the catalog's
icons are drawn from stored positions, and
[`icons-current.test.ts`](../src/puzzle/icons-current.test.ts) fails for every
game that is drawn differently from its icon.

Each guard reads every game without being told about it.

- [`palette-source.test.ts`](../src/engine/color/palette-source.test.ts)
  fails on a color literal, on indexing the background's channels and on
  importing the color combinators. A
  color literal is an array TypeScript reads as a `Color`, computed channels
  included, so a triple of numbers that is no color passes as it is; a color a
  game must compute is a named function in `palette.ts`.
- [`neighbor-contrast.test.ts`](../src/puzzle/neighbor-contrast.test.ts)
  fails when two things painted side by side stand too close in the dark
  scheme. Look at the game in the dark scheme before deciding: a pair close
  on purpose goes in its ledger with what it is, and any other gets an
  authored dark value on the shared role. A region fill (`REGION_FILLS`)
  beside the board's margin is close by the fills' design and passes in every
  game, known by its token, so paint the token itself and not a copy. It reads the deal and one frame
  some hint steps in, so a color only input brings out is not covered.
- [`mark-collisions.test.ts`](../src/puzzle/mark-collisions.test.ts) fails
  when two slots a player cannot tell apart by color in one scheme are drawn
  as the same kind of mark at less than twice the other's thickness and
  reach; the `MarkKind` doc in `src/puzzle/testing/mark-collisions.ts` lists the
  kinds. A digit and a grid line in one ink pass, and a wall and a line in one ink do not. Give one of the two a color
  of its own, as Path's walls took `wallFill`. A pair that is one meaning (a
  number in ink on a cell and in white on a dark piece), or that the player
  tells apart by more than the stroke (an arrow's head), goes in its
  `DECLARED` with the reason. Declare a family of slots once, as the text on
  each of a game's colors with its plain text (Wordtrail's words, Path's
  pairs), so which members collide may move with the boards dealt. A rim is
  no mark of its own, and neither are a bevel's `darkSwaps` edges. It reads
  the deal and the board half solved by the hint, on a board of every mode
  and the default one, so a slot only a drag, a mistake or the flash brings
  out is not covered.
- [`bevels.test.ts`](../src/puzzle/bevels.test.ts) fails when a bevel's
  lighter color is not the lighter one in both schemes, which is a forgotten
  `darkSwaps` pair, and when a game draws the shared bevel shape itself. It
  finds bevels by the shape `engine/render/draw.ts`'s bevel primitives emit, so
  draw through them where the shape allows.
- `colors.test.ts` and `palette.test.ts` hold the palette's own sets and
  meanings; a game meets them only by changing `colors.ts` or `palette.ts`.

**To see a palette change across the collection, run the contact sheet**:
`npx vitest run -c scripts/checks/diff.vitest.config.mts contact-sheet`.
It shows every game in both schemes on one page, with the close pairs
listed. Its `repaint` paints a recorded frame through any palette, which is
how to mock up a restyle without touching a game.
