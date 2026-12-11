# Design

## Context

Filed 2026-12-10 from `describe-the-whole-catalog` task 1.5, whose design.md
§ "What every group does" binds this change. Non-test TypeScript at filing:
Numgame 1,634 lines (`render.ts` 497, `index.ts` 325, `state.ts` 282,
`solver.ts` 234, `hint.ts` 213, `generator.ts` 56), Cube 2,061 and Untangle
4,187.

All three descriptions state `position`, `freedom: transition`, `moves` and
`steps` already. Nothing else is read yet. Task 1.1 writes the gap lists,
and this file's sections are added from them, with the order, the decisions
and the drafts.

## Carried from gaps.md § "Moving pieces"

- Each of the three is near a model of its own, so the share met may start
  low; a new game is recommended for family (Cube, Untangle), not required.
- Met for later games, from the families before: a press that selects first
  (Same Game), the carry gesture and a target read off the legal moves (Pegs,
  Ball Sort), the aim gesture and a token's travel (Inertia), a full search
  and a score or count in the status bar, a deal at random made good by the
  planner, and `deal.backward`.
- Numgame's places are a list in reading order that no rule reads as a
  rectangle (`space.cells: places`); a pick of two numbers and an operator
  is a move binding a source, a target and which of four moves.
- Cube's tilings are the moving pieces' own, not the fill board's.
- Cost lesson from Inertia and Sokoban: a planner moved into the engine is
  moved, not removed, and is counted with the lines added; § 1.1 says for each
  planner whether it is moved or replaced, and raises a planner kept as the
  game's own with the owner before building.

## The gap lists (task 1.1, 2026-12-10)

Read against `engine/position/` and `describe/` at `709ebd44b`. Each
description states `position`, `freedom`, `moves`, `finish` and `steps`, and
compiles; Cube's states `deadEnds` and dealt roll tables too, and Untangle's a
dealt relation and the crossing test. What each lacks is `id`, `play` (its
gestures and `draw`), `deal` and `hint`, and the settings: every gap is one of
those keys, or a board that is not a grid. M is met by what is built, N new.

**The three share one thing, and only one.** Each description's cells are a
list (`space.cells`), which the compiled rules already read as a strip of one
row (the hand-written games call `describedSpace(units, n, 1)`); none is a
rectangle the position board can lay out. What lays the list out is each
game's own: places in rows (Numgame), a tiling's polygons (Cube), points at
coordinates the position holds (Untangle). So the shared capability is a
**list board**: the board's cells a list whose length the sizes give and the
params need not write as `WxH`, laid out by the draw. Built once, in the first
flip, and taken by the other two.

### Numgame (1,634 lines: render 497, index 325, state 282, solver 234, hint 213, generator 56)

| Need | | What serves it, or what it is |
|---|---|---|
| Moves `add` `subtract` `multiply` `divide`, `lands`, finish | M | compiled already |
| Settings: `large` 0 to 4 (`l`), the tier (`d`, `enth`, written only in a full ID); menu of three boards; default `l1dn` | M | `number` and `choice` settings, read in any order; the tier a `choice` only the deal reads |
| Params with no size: the board is always six places | N | the list board, its length fixed by `sizes` (`places: { min: 6, max: 6 }`), the params writing no `WxH` |
| Six places, two rows of three; the target above, the operators' buttons below | N | the list board laid out in rows (`row: 3`); the target a size drawn in a box above (`play.draw.cards.target`) |
| `id`: `25,50,3,7,8,1=952` | M | `{ list: value }` then `{ number: target, before: "=" }`; the list's values are free, not arranged, which `list` must allow (checked in the task) |
| A made number says beneath it how it was made (`100 + 3`) | N, in the description | three `carried` layers each move sets on `a` (`hi`, `sign`, `lo`), which no rule reads, as Same Game's `score`; the draw writes them beneath the value. The save format changes, as the proposal allows |
| Pick a number, an operator, another number, in either order of the two numbers; a tap on the selected number puts it down; another number moves the selection while no operator is chosen; numbers the chosen operator cannot combine with dimmed | N | the gesture `pick`: one gesture for moves of the same two cell binders, chosen by a row of buttons, one a move, below the board. Same Game's `selects` meets only "a press selects first" |
| Keys `+ - * x /` choose an operator, picking the number under the cursor where none is picked; Escape puts the pick down; the cursor walks the places then the buttons' row | N | `pick`'s buttons each name their keys; the cursor's last row is the buttons |
| The hint's gesture: the taps from the selection as it stands | N | derived from `pick`, as `aim` derives its drag |
| Draw: cards (value, its sum beneath), an empty place's outline, the selected card and button lit, the cursor | N | `draw.cards`: a painter for a list of numbers, with a line beneath from carried layers |
| Animation: the smaller number slides onto the larger | N | read off two positions: the place emptied, and the place whose value changed. `cells-draw`'s travel is a token's, not a merge |
| Win wave over the elements | M | `win-wave`, by element centers |
| Hint: the fewest operations from the board, by subset (`Reach`, exhaustive); the first step is the combination on the biggest number; rival judging over the other starts, one a board they leave (`starts`, `onlyStart`, `last`) | N | the planner `folds`: a game whose every move empties one place and sets another from the two values. It is `solver.ts`'s subset search, moved, with the combining read off the compiled moves played on two places, so the operators are the description's. Its facts `left`, `ways`, `verdict`, `relation` |
| Refusal where the numbers left cannot make the target | M | the planner proves it lost (exhaustive); `hint.undo` needs a dead-end claim, which this is not, so the hint says the engine's "no solution from here" in place of "can no longer make 952. Undo." A difference listed for the flip |
| Solve: a shortest line, from the numbers dealt where none finishes from the board | M | `solveBySearch` with `restart` (`hint.ts`) |
| `keepTrack`: the step's combination picked in either order | M | `lands` makes one order legal, so the compiled move is the same |
| Deal: two each of 1 to 10 and one each of 25, 50, 75, 100, `large` of them large; a target from 100 to 999 whose fewest operations are the tier's plus two | N | `deal.cards`: values drawn without replacement from stated decks onto the list; and a size dealt from what the planner measures (`aim: { size: target, within: [100, 999], fewest: "diff + 2" }`) |
| Tiers: a target made within the tier's count, made only with more, or not at all (`solveAtCap`) | N | a position game's difficulty: the tier as the planner's count. None has tiers yet |
| Text format: `Target: 952` and the rows | N | `positionText` of `cards` |
| Callouts: a number that is the target | M | `positionCallouts`, its kind the draw's |
| No mistakes; the board turns no way | M | `noMistakes`, `noTranspose` |

New for Numgame: 9 (the list board, `cards` with the target and the carried
sum, `pick` with its buttons and keys, the merge animation, `folds`,
`deal.cards` with the dealt aim, tiers by the planner's count, and the text).
Met: 9 of 18.

### Cube (2,061 lines: solver 334, state 242, index 279, render 284, solids 267, roll 233, grid 193, hint 173, generator 47)

| Need | | What serves it, or what it is |
|---|---|---|
| Position, the roll, finish, dead end `short` | M | compiled already, on dealt `dest`, `source`, `down` |
| Params `c4x4`: the solid's letter `tcoi` first, then `d1xd2`; a bare `4x4` is a cube | N | a `choice` setting written before the size (Ball Sort's bare number leads its params; a choice does not yet) |
| The arena: a grid of squares for the cube; for the others a patch of triangles, hexagonal or (one side 0) triangular, `d1² + d2² + 4·d1·d2` of them, in upstream's order, which IDs index | N | the list board laid out by a **tiling** the sizes name: each cell a polygon, a center and its sides. `grid.ts` moved (193), as `engine/position/` owns no tiling. Loopy's `board/grid` tilings number their faces otherwise, so the ID's order would break |
| Settings refused: classes too small for their faces, too few squares, more than the most squares a board may have, on squares both sides at least 2 | N | the bounds of a tiling's area; the classes' room is the deal's (below) |
| Transposed on squares only | N | `noTranspose` is all or nothing: a turn by the ruleset |
| The roll tables, dealt from the solid's geometry: where a roll lands, which face's paint each face then carries, the face down | N | a dealt table the engine computes from a named solid on the tiling (`deal.rolls: { solid: ... }`): `solids.ts` (267) and `rollGeometry` (about 120) moved. The concept is a solid rolled over a tiling, whatever the rules do with its faces |
| `id`: the painted squares as hex, four a digit, then `,` and the solid's square | N | `bits` writes a bitmap; hex four a digit is checked in the task. The solid's square as an index: `at` writes `column,row`, which a list board writes as its index |
| Keys: arrows and the keypad's eight; on triangles a diagonal is the roll across the side it leans toward | N | `aim` on a tiling: a key names a way, and the way the cell's side lies that way |
| A click rolls toward the sector it falls in: quarters on a square, thirds on a triangle | N | `aim`'s octant read as the side of the token's cell whose sector the press is in |
| The hint's gesture: a click on the square the roll lands on | M | `aim`'s, once it reads sides |
| Draw: the arena's polygons, painted or plain; the win flash swept by centers; the hint's ring (a circle inside the sides) and outline (the polygon drawn in) | N | `draw.tiling`: a painter for a layer's values on each cell's polygon, with the ring and outline of a polygon |
| Draw: the solid, sheared and culled, its faces painted from `paint`; a roll turns it about the edge it crosses; Solve's line played roll by roll, quickened past five seconds; an undo rolls back | N | `draw.solid: { at, paint }`, the painter of the rolled solid (render's 150 lines of it, moved) |
| Status bar `Moves: N` | M | the count |
| Hint: windowed search for a line that lowers the painted squares, a potential so that a hint asked again cannot circle (`solver.ts`); legs to a goal square, each roll said as `collect`, `travel`, `comeRound`, `forcedDrop`, `drop` (`hint.ts`) | N | a planner `gathers`, moved: the potential and its windows (by solid, a setting's value), played on the compiled roll or, where that costs more than twice the hand-written, on the dealt tables as `pushes` plays its own push. Its facts: `left`, `goal`, `lands` (paint comes up, goes down, or neither), `comesRound` (every roll onto the goal lands paint on it), `forced` (no square comes up without paint going down first; the exhaustive search of `canCollectWithoutDropping`), `then` (`another`, `later`, `none`) |
| Solve: the whole line, out of reach where it stops short | M | the planner's line |
| Callouts: a square the solid may finish on | M | `positionCallouts` |
| Deal: one painted square a face, spread evenly over the classes of square the solid's faces can rest on (four on the tetrahedron, two on the octahedron), the solid on a plain square | N | `deal.sprinkle` counts values onto cells; the classes are the tiling's, so `sprinkle` gains counts by class. Upstream's random sequence is not kept: the app hands out boards, never seeds |
| No mistakes | M | `noMistakes` |

New for Cube: 10 (the tiling, a choice before the size, the tiling's bounds and
turn, the dealt roll tables, `at` as an index and hex bits, `aim` on a tiling's
sides, `draw.tiling`, `draw.solid`, `gathers`, `sprinkle` by class), with the
list board Numgame's. Met: 8 of 19, and 9 with the list board.

### Untangle (4,187 lines: hint 990, endgame 703, planar 626, index 520, state 419, render 316, solution 280, generator 171, geometry 60, landing 55, hint-marks 36)

Read by a subagent at the same commit and checked here against the files.

| Need | | What serves it, or what it is |
|---|---|---|
| Move `place`, finish (no two lines cross) | M | compiled, exact: the integer layers widen to BigInt |
| Params a bare count (`10`), 4 to 2,000; menu 6, 10, 15, 20, 25 | N | the list board, its length written bare |
| The board a square of `floor(sqrt(3n))` units | N | a list board's extent by a formula |
| `id`: the lines as `a-b` pairs, no positions; reversed pairs read | N | a relation written as a list of pairs (`bits … relation` writes a bitmap) |
| The start: points round a circle, from `n` alone, in no ID | N | a laid start of the list, with no ID: the compiler's rule that `id` writes every layer bends |
| Crossed lines drawn red, counted for the hint | N | a crossing pass over the lines, once a frame: the compiled view `crossed` costs 10 to 13 times `findCrossings`, and must keep its order (the later line first), or a count is off by one from the red lines |
| Drag a point anywhere, grabbed within 12 px, held inside the frame; snap to a lattice of `n - 1` | N | a gesture placing a point at coordinates; `hold` takes a piece cell to cell |
| Keys: an arrow picks the nearest point that way, Tab and Space cycle, Enter picks up and puts down, an arrow moves a held point | N | a cursor over points, not a grid |
| Preferences: snap, show crossed lines, circles or numbers | N | no position game has a preference; the hint reads snap, and the planner is given no `Ui` |
| Draw: frame, lines, points in four roles, numbered or not; win sweep | N, M | a look of points and lines over coordinate layers; the sweep is `win-wave`'s |
| Animation: points glide, Solve slower, a drop lands at once | N, M | tweening coordinate layers; `settled` is met |
| Hint marks at a spot and at a crossing, a line from a point to its spot | N | marks and facts at coordinates: a fact is a number, flag, cell, cells or relation |
| Hint planner (`hint.ts` search, `endgame.ts`, `landing.ts`) | N | moved, as `untangles`; nothing built plans off a grid. The compiled move is never listed (bound over every integer), so the planner makes every move and no rival is judged by the engine |
| A step followed when the point lands within half a pixel of its spot with the same crossings | N | `keepTrack` with a tolerance |
| Deal: a planar graph scattered on a grid, greedy lines of at most four a point; points shuffled round the circle until a line crosses; `aux` the scattered layout | N, M | a planar-graph relation source; `aux` met (`positionDeal`, `solve(start, s, aux)`) |
| Solve: the nearest of eight turns of the solved layout, every point placed | N, M | a `line` of `place` met; its layout from `planar.ts` and `solution.ts` (906, moved) |
| No solution where the lines cannot be drawn apart | N | with the planarity test |
| Callouts, hint sentences, held finger | M | `positionCallouts`, `steps` and `phrases` compiled, `ignoresSecondaryButton` |

New for Untangle: 15, met 6. Everything but the list board is its own model:
real coordinates, a free drag, preferences, marks off the cells and about
2,300 lines of geometry and search, all moved.

### The order, and the split

**Numgame, then Cube; Untangle splits off** into
`untangle-from-its-description`, filed with its list (§ above) as its design.
Numgame is the smallest and proves the list board on the simplest layout;
Cube takes the list board and adds the tiling and the solid, and shares
nothing else with Numgame. Untangle shares the list board only, and needs as
much again of its own as the other two together (15 new, a look, a gesture, a
cursor, preferences, coordinate marks), which `describe-the-whole-catalog`'s
design.md § "Risks / Trade-offs" says is the reason to split. It starts once
this change is archived, so the list board is built.

### The planners: every one moved, none kept as the game's own

As the owner chose for `pushes` and `tours` (the archived
`pieces-and-a-mover-games-from-their-descriptions`' design.md § "Read in
3.4"), a planner moves into the engine as the concept it serves, and counts
against the line ratio. None is kept as the game's own, so none goes to the
owner.

- **`folds`** (Numgame): `solver.ts`'s subset search, moved (234 lines). Its
  arithmetic is replaced: a pair's results are the compiled moves played on
  two places, so the four operators live in the description alone. Any game
  of combining two places into one takes it.
- **`gathers`** (Cube): the windowed potential search, moved (334 lines),
  with `canCollectWithoutDropping` and the legs `hint.ts` narrates. It plays
  the compiled roll unless that costs more than twice the hand-written, which
  task 3 measures before it is built on.
- **`untangles`** (Untangle): moved, in its own change.

### A new game

None here is cheap enough to recommend. Numgame's family has an obvious
variation (every number must be used: one `finish` formula), which is a
setting, not a game; 5.1 judges it.

### The drafts

Written as the keys will read. Keys that exist parse today; a new key
parses when its task adds it to the schema, and its fixture shows it. `...`
marks what the task chooses.

```yaml
# numgame: position, settings, id, play, deal, hint
position:
  value: { domain: "integers" }
  # How a made number was made, which no rule reads.
  hi: { domain: "integers", carried: true }
  sign: { domain: "range(0, 4)", carried: true }
  lo: { domain: "integers", carried: true }
settings:
  large: { kind: number, letter: l, kw: large, name: Large numbers, min: 0, max: 4, default: 1, words: "{n} large" }
  diff: { kind: choice, letter: d, choices: [Easy, Normal, Tricky, Hard], default: 1, ... }
id:
  - { list: value }
  - { number: target, before: "=" }
  - { blank: hi }
  - { blank: sign }
  - { blank: lo }
play:
  size: { places: 6 }                          # new: a list board
  gestures:
    combine:                                   # new: pick
      pick: [a, b]
      buttons: { add: { sign: "+", keys: "+" }, subtract: { sign: "−", keys: "-" },
                 multiply: { sign: "×", keys: "*xX" }, divide: { sign: "÷", keys: "/" } }
  draw:
    - { cards: value, row: 3, beneath: [hi, sign, lo], target: target }   # new
  boards: [l1de, l2de, l4de]
  default: l1dn
deal:
  cards: { layer: value, decks: [{ values: [25, 50, 75, 100], count: large },
                                 { values: "1..10", copies: 2, count: "places - large" }] }  # new
  aim: { size: target, within: [100, 999], fewest: "diff + 2" }                     # new
hint:
  planner: { folds: [add, subtract, multiply, divide] }                           # new
  say:
    - { step: last, when: "left = 1", ring: { high: ..., sign: ..., low: ... } }
    - { step: onlyStart, when: "verdict = only", ring: ..., relation: judged }
    - { step: starts, ring: ..., terms: { ways: ways }, relation: judged }
```

```yaml
# cube: settings, space, id, play, deal, hint
settings:
  solid: { kind: choice, letter: "", choices: [Tetrahedron, Cube, Octahedron, Icosahedron],
           codes: tcoi, default: 1, leads: true }                                  # new: leads
space:
  tiling: { by: solid, squares: [d1, d2], triangles: [d1, d2] }                   # new
id:
  - { bits: blue }                             # hex, four a digit: checked
  - { at: at, before: ",", once: 1 }           # an index on a list board
  - { blank: paint }
play:
  gestures:
    roll: { aim: s, toward: r }                # new: r a side of the tiling's cell
  draw:
    - { tiling: blue, painters: [plain, paint] }   # new
    - { solid: at, faces: paint }                  # new
  noMistakes: Every position of the solid is a step on the way to the answer, so no roll can be wrong, only longer.
deal:
  rolls: { solid: solid }                      # new: dest, source, down dealt
  sprinkle: { counts: { blue: { 1: nfaces } }, by: class, at: { layer: at, where: "blue(c) = 0" } }  # by class: new
hint:
  planner: { gathers: roll, lowers: "count(c in cells where blue(c) = 1)", window: [4, 6, 5, 3], budget: 2000000 }  # new
  say:
    - { step: collect, when: "lands = up", ring: "{dest(s, r)}", terms: { left: left } }
    - { step: forcedDrop, when: "lands = down and forced", ... }
    - { step: drop, when: "lands = down", terms: { another: "then = another", later: "then = later" } }
    - { step: comeRound, when: comesRound, ... }
    - { step: travel, ring: "{dest(s, r)}", marks: { outline: { square: "{goal}" } } }
```

### The list board (task 2.1)

- **A list board is `space.cells` with a `play:`, and no new key.** The draft's
  `play.size` would say again what `space.cells` and `sizes` say, so the
  compiled `play.size` is `{ list, length }` read off them: `length` where
  the size's least and most are one number (Numgame's six), and none where
  a number setting gives the size (Untangle's bare count), which the
  params then write as any setting.
- **Inside, the list is a strip: `w` its length, `h` 1**, as the hand-written
  games already build it (`describedSpace(units, n, 1)`). No rule reads its
  shape, since the compiler refuses the grid's geometry on cells. A menu's
  board is read as the strip and the settings after it, so a fixed list
  names only settings (`l1de`) and a given one leads with its count (`10`).
- **Its layout is its painter's.** The grid's painters draw the strip as one
  row, which a fixture needs and no game shows; `cards` lays its list in
  rows (2.2), Cube's tiling in polygons, Untangle's points where they stand.
  A list is never turned on its side, so `transposeParams` is not
  applicable to it, and `noTranspose` is refused as said already.
- **Numgame's `id` is `values`, not `list`.** `values` already writes free
  values with commas between; `list` writes an arrangement of the finished
  board, so it stays as it is.

### The cards (task 2.2)

- **The line beneath a card is its terms, not a format string.** `beneath`
  lists carried layers, each written as its number or, with `glyphs`, as the
  glyph of its value (Numgame's `sign`, `["", "+", "−", "×", "÷"]`), joined
  by spaces; it shows where any term is not 0, so a dealt number has none. A
  format string would say again what the layers' order says.
- **A carried layer from 0 may be `blank`** in the ID, and an `integers` one
  is held exactly (`open`), which Numgame's `hi` and `lo` need: a product of
  six numbers passes an `Int32Array`.
- **Its palette is Numgame's, slot for slot**, the button, the picked and the
  dimmed colors among them though only `pick` (2.3) paints them, so the test
  holds the cards and the target to the hand-written op for op. The buttons'
  row is 2.3's: `cards-layout.ts` lays out none yet.
- **The cursor is held as the strip's cell** (`{ x: place, y: 0 }`), and an
  arrow walks the rows the layout lays, so a gesture and a hint read a cell
  as on any board.
- **The merge is read off the two positions**: one place emptied and one
  changed. An undo fills the place it empties, so it is drawn at once, as the
  hand-written did.

### The pick (task 2.3)

- **A pick is keyed by its own name, and its buttons are the moves.** One
  gesture makes four moves, so keying it by one of them would read as that
  move's alone; the compiler refuses a pick named for a move, a button for
  no move, and a move with a gesture besides its button, so every move still
  has exactly one gesture.
- **What a player may pick is read off the legal moves**: a place some move
  of the row binds. The hand-written Numgame let the last number left be
  picked, which no move can use; the pick does not.
- **Its targets are the strip's cells and `{ x: button, y: 1 }`**, so the
  layout (`cards-layout.ts`) finds both and the cursor's last row is the
  buttons'. An arrow keeps to the row it steps into, clamped to its length,
  as Numgame's did onto its operators; on a short last row of cards that
  changed 2.2's walk, which stayed put.
- **The button row's keys are the description's**, handled before the
  target verbs as the hand-written input did, and not verb keys: the help's
  prose says them, and the controls paragraph is word for word Numgame's.
- **A mark on a button is the sort `button`, keyed by the move** (`BUTTON`
  in `pick-input.ts`). The planner's `say` that rings it is 2.4's.
- Held op for op to the hand-written board, buttons, pick, dimming, cursor,
  ring and win flash included (`cards-draw.test.ts`), and the hint's taps
  played through the input from all 31 picks a player can hold, for every
  legal move of a dealt board (`pick-input.test.ts`). No game plays a pick
  until Numgame flips (2.6), which is where the app is run.

### The planner (task 2.4)

- **`folds` names the pick, not a move**: its buttons are the moves it plans,
  as the pick is keyed by its own name (§ "The pick"), so no list of moves
  is written again. Its layer is the cards' and its goal `finish`'s `t`, both
  read where they are stated.
- **A pair is combined by the compiled moves**, played on two places of an
  empty board both ways round and kept per pair; each fold of a line is
  played on the board, the value landing on whichever place the move leaves
  holding one. The subset search is `solver.ts`'s, moved.
- **The operator's ring is the move's button, written `move`**: the say
  gives it as the button's index in the row, which the engine marks as the
  sort `button` keyed by the move. Its word is the fact `sign`, whose words
  are the buttons' signs, so a term of them takes it by name.
- **Judged against the hand-written** (2026-12-10, 25 boards each of `l1de`,
  `l2de`, `l4de` and `l1dn`): the same move, rung and words at all 225 steps
  of the hint's walk, and the same Solve line. Cost: the hint 6.6 to 18 ms a
  step against 3.9 to 9.3, Solve 6 to 13 ms against 2 to 4; the compiled
  move is the difference, and no packed copy is kept at that size.

### The deal (task 2.5)

- **A deck's count is a number setting, and one deck is the rest.** The
  draft's `count: "places - large"` would say again what the list's length
  says; with one deck naming no count, no formula of the settings is read,
  and the compiler holds the decks to fill every length the list may have.
- **The aim counts one number a tier** (`fewest: [2, 3, 4, 5]`), not the
  draft's formula of the tier: the list is what `solveAtCap` and the deal
  both read, so neither carries arithmetic.
- **A planning game's tiers are its top-level `tiers:`**, as a fill game
  states its ladder, written `d` and their first letters in a full ID alone,
  and refused where no `deal.aim` counts by them. A menu's board names its
  tier as the ID does (`l1de`), and the default may be one of them at another
  tier (`l1dn`), as the hand-written Numgame's menu and default are.
- **A setting only the deal reads stays out of a brief ID**, as every such
  setting already does (`brief` writes it there): the hand-written Numgame
  writes `l` in a brief ID too, which 2.6 keeps with `brief` or lists as a
  difference.
- **A tier's refusal names a board through `SettingContext.size`**: `6x6`
  on a grid, a list's setting words, nothing on a fixed list. No setting of
  a planning game has tier bounds yet, so it is reached by the unit tests of
  the setting kinds alone.
- **The `combining` fixture keeps to six places.** `folds` holds every value
  each subset makes; at nine places with large numbers that ran the test
  worker out of heap. Numgame's six is the planner's range.
- **Its cost** (2026-12-10, 40 deals each on six places): 6.9 to 11.5 ms a
  board against the hand-written 2.6 to 4.1, at Easy and Normal with one and
  two large; the compiled moves are the difference, as for the hint.

### The flip (task 2.6)

- **A layer of every integer written as `values` is bounded by the decks**:
  an ID reads any number from the least card to the most (1 to 100, the
  hand-written's bounds), and the layer is a `Float64Array` read, dealt and
  played, so a product of six numbers is held exactly. The decks are the one
  statement of what a board starts with; a layer with no deck is refused.
- **Gained for it, each a concept**: `hint.lost`, the words a planner that
  proves a board lost says (Numgame's "The numbers left can no longer make
  the target"); `unsaid: never`, a number every board's name says, so the
  menu reads "Easy, 1 large" beside "Easy, 2 large"; the tier's doc in the
  Custom form read off `deal.aim` ("2 at Easy, ..."); a number term read off
  an exact layer said as a number; a planning game with tiers held to them
  in place of `finishesByDeduction`; and a case's Solve asked from the board
  as loaded, as the midend asks, so a lost board's Solve starts again.
- **Judged against the hand-written** (2026-12-10, 48 boards it dealt over
  eight params): the same step, rung, move, words and text format at all
  162 steps of the hint's walk, the same tier verdict at every cap, and
  Solve's line as long. The steps on the cost walk's 12 boards: 42 and 42.
  Cost: the walk 2.3 and the deal 3.2 times the instructions, the compiled
  moves (as 2.4 and 2.5 measured); the slowest deal of 144 is 63 ms, every
  menu board's median 12 to 32 ms, none over 100.
- **Lines**: 1,634 of TypeScript removed; Numgame's tasks 2.1 to 2.6 added
  2,212 net to `src/engine/` and `src/describe/` (tests, JSON and fixtures
  out), the folds planner, the cards' painter and layout, the pick and the
  deal among them. Numgame alone adds more than it removes, which is
  fine where the lines are better organized (the owner, 2026-12-10); Cube's
  flip takes the list board, and 4.1 judges the two.
- **Differences from the hand-written**, each the engine's way for every
  position game: saves break (the position's layers are the description's,
  as the proposal allows); the status bar counts moves; a lost board says
  "the target" where it said the number; the Custom form puts Difficulty
  before Large numbers; the menu names a board "Easy, 1 large" where it said
  "1 large Easy"; the last number left cannot be picked, since no move uses
  it; and `transposeParams` says the places are a list. Game IDs load as
  the same boards.

### The roll `gathers` plays (task 3.1)

- **`gathers` plays the dealt tables on packed words, not the compiled
  roll**, as `pushes` plays its own push. Measured 2026-12-10, six dealt
  boards on each solid's menu board, the hand-written search run twice, as
  it is and with each roll the compiled `play` on layers unpacked from the
  node and packed back (once a node): the same line and the same positions
  stored on all 24, at 2.9 to 3.8 times the cost on the tetrahedron and the
  cube, 4.9 on the octahedron (whose worst request stores 854,000
  positions) and 6.6 on the icosahedron, past the twice the design allowed.
- **A better compiled play would not close it.** Per call the compiled
  `play` is 15 to 30 times the packed roll: it copies the three layers, and
  it evaluates `painted`, a loop over the faces, again for each face, 400
  reads a roll on the icosahedron. Written with `painted` evaluated once, as
  a compiler hoisting a loop-invariant quantifier would, the search is still
  2.3 to 5.4 times: the rest is a copy of every square a roll, which a
  move over layers makes on any board.
- **The roll is then said twice, so the two are held to one**: the
  planner's roll is the description's tables and the one rule a solid's
  roll has (the face that comes down swaps paint with the square, unless
  every face is painted), and an `agrees` check, as `pushes` has, plays
  every legal roll both ways from the board at each hint and throws where
  they differ; the planner's tests plant a roll that disagrees.

### The tiling (task 3.2)

- **`space.tiles: { by, w, h }`, not the draft's `space.tiling`**, which is
  Loopy's dealt tiling already, and not a list of tilings by choice: the
  tiling is the one the faces of the solid a choice names tile, read off
  the choice's names (`SOLID_TILINGS` in `engine/position/tiling.ts`), so
  the solid is said once, and 3.3's rolls read the same choice.
- **Inside it is a list board's strip**, `w` its tiles and `h` 1, the sides
  sizes of their own in `p.sizes`, and the tiles' count the tiling's
  (`d1² + d2² + 4·d1·d2` on triangles), held to the cells' size's range.
- **The tiling's choice is written first, and no `leads` key says so**: the
  sides are read by the tiling it names, so it is the one choice that comes
  before them. The params are then the codes segment and `dims`, which the
  codec already had; `c4x4`, `4x4` and `o2` read as the hand-written reads
  them.
- **The bounds that are the tiling's are the engine's** (squares at least 2
  each way, a patch with a side, at most the cells' most), word for word
  the hand-written's. The room for one painted square a face in each class
  and a plain square for the solid is the deal's, 3.3: the hand-written
  refuses `c2x3`, `t2x0` and `o0x3` there, the tiling alone does not yet.
- **The turn is the board's**: a tiled board's params turn a grid of squares
  and return none for a patch of triangles, so `transposeParams` is
  implemented, not "not applicable".
- **A tiled board's name always says its choice, and its sides only where
  they are not that choice's menu board's** ("Cube", "3x5 Cube"), the
  hand-written's naming: the sides alone do not say what the tiles are.
- **The Custom fields are the hand-written's**, `width-top` and
  `height-bottom`, their docs said of squares and triangles where they said
  "the cube" and "the other solids"; the second loses "room for every
  painted square" until the deal states it (3.3).
- **Judged against the hand-written** (2026-12-10, `cube.test.ts`): every
  menu board, and custom boards each side of each bound but the deal's,
  read as the same sizes, tile count, params text, refusal, name and turn;
  the fields are the same, in the same order. The rest of a game ID, the
  hex bits and the solid's index, is 3.3's.
- **`grid.ts` moved verbatim** (its body diffed) to
  `engine/position/tiling.ts`, keyed by the tiling, and Cube's code reads
  it there until it flips. `Direction` is a const object: node's type
  stripping, which `npm run describe` loads the compiler under, refuses an
  `enum`.

### The rolls and the deal (task 3.3)

- **`deal.rolls: { lands, carries, down }` names the tables by role**, not
  the draft's `{ solid: solid }`: the solid is `space.tiles`' choice (3.2),
  said once, and the tables are the description's own names. The compiler
  holds each to its shape. They are read off the geometry for every board
  the params name, at load as at the deal (`rolledTables` in `game.ts`), so
  no ID writes them; a table no deal makes is still refused.
- **`space.faces` on a tiled board is the solid's count**, settled with the
  tiles' in the params, so no setting gives it and the deal, the ID's
  blank faces and the room all read it from the sizes.
- **The solid's geometry moved, not copied**: `solids.ts` to
  `engine/position/solids.ts` (its `enum` a const object, as `Direction`),
  each solid stating its `classes`; `findMoveDest`, `rollGeometry` and the
  dihedral angle to `engine/position/rolls.ts`. Cube's code reads them
  there until it flips; its `classCount` and `squareClass` are gone for
  `restClass`.
- **`sprinkle` gains `spread: classes`, not a new start**: the class is the
  solid's (`restClass`), each count shared evenly among them. `fill` and
  `keep` became optional together, and a layer over faces starts at 0. The
  unspread path draws as it did, so Inertia's deals are unchanged.
- **The room is the deal's, named in the description's words** (`room: {
  counts, once, doc }`): what the board is too small to place, which the
  params' own sentence says ("The grid is too small to place ..."), so the
  refusal scan still reads a sentence; and the Custom form's second side
  says `doc`. Generic words could not say "painted squares" and "the
  solid", and the hand-written's are the ones a player has seen.
  Measured against the hand-written: `o0x3` is a class short of squares,
  `c2x3` and `t2x0` have none left for the solid (the task's list had them
  the other way round).
- **The ID**: `bits` with `upper` writes and reads capitals only, as the
  hand-written did (upstream reads either case but writes capitals, so
  nothing upstream writes is refused); `at` on a list board writes the
  index, the compiler marking it, with no key; `blank` of a layer over faces
  is as long as the faces' size.
- **The fixture's roll is a tap on the tile it lands on** (`tumbling`), the
  way `r` chosen as the least side toward it, until 3.4's `aim` on a tiling.
- **Judged against the hand-written** (2026-12-10, `cube.test.ts`): on every
  menu board, 20 game IDs each the hand-written dealt load as the same
  painted squares, solid's square and faces, write back the same string,
  and give the same three tables; 40 deals each load in the hand-written
  with a face's worth of paint in each class and the solid on a plain
  square; the refusals of every menu board and eight custom ones each side
  of the room are the hand-written's, word for word.
- **Its cost** (2026-12-10, 200 deals and loads each): 0.012 to 0.031 ms a
  menu board against the hand-written 0.009 to 0.018. The tables are read
  once a board, the last eight boards' tiles kept: on a custom `i20x20`
  (2,000 tiles) that first read is about a second, upstream's search for
  each roll's tile over every tile, which the hand-written Cube pays too.

### The aim on a tiling (task 3.4)

- **`aim` keeps its keys, and the board says what `toward` is**: on a board
  of `space.tiles` it is `in {0, 1, 2, 3}`, the side crossed, numbered as
  `deal.rolls`' `lands` reads it, and the compiler refuses any other set
  (`SIDE_WAYS` in `tiling.ts`, which `rolls.ts` reads too). No new gesture
  key: a tiling's aim is the aim, read on the tiles it has.
- **A press reads its sector at once, and there is no drag**: a press
  anywhere but the exact center of the token's tile, the tile itself
  included, crosses the side whose sector it falls in, parted by the rays
  to the tile's corners. That is one rule for any polygon, and on a square
  and a triangle it is upstream's quarters and thirds. The grid's aim, a
  press on the token dragged out, is left off: its arrow points along one of
  eight octants, which are not a polygon's sides, and on Cube the solid
  covers its whole tile, so a drag would take the press nearest the solid.
- **The hint's click is the token's center reflected across the side**
  (`beyondSide`), which on both tilings is the center of the tile beyond, the
  hand-written's click, read off the tile alone with no table.
- **The layout is the tiling's** (`tilingLayout`, `pixelOf`): its box with
  the solid's border, a grid unit a tile's size, cube.c's `compute_size` and
  origin. The press and the hint read it now, and 3.5's draw and size will.
  The `keys` gesture is refused on a tiling: its ways are an aim's.
- **Judged against the hand-written** (2026-12-11, `cube.test.ts`): on every
  menu board, the solid on every tile, 13 keys (the arrows and the pad's
  nine) and 109 presses at three distances and 36 angles that miss every
  corner's ray each make the same roll as the hand-written, or none where it
  makes none; the keys act at the same pixel; and the click beyond each side
  a roll crosses makes that roll. One difference, the aim's for every game:
  the top row's digits roll as the pad's, since a laptop has no pad.

### The tiling and the solid drawn (task 3.5)

- **One draw, `tiling`, with its `solid` beside it**, as `cells` takes its
  `mover`: the solid rolls over the tiles and is drawn on them, so the
  compiler holds a `solid` to a drawn `tiling`, and a `tiling` to a board of
  `space.tiles`. `tiling` is a layer of bits a tile and names a sort for
  marks, which are on cells (`{ x: tile, y: 0 }`); `solid` is a once layer of
  bits and `faces` a layer of bits over the faces.
- **The solid's pose is read off the two positions**: at rest, seated on its
  tile as `alignPolyKeys` seats it; rolling, the way of the four whose
  `rollGeometry` lands on the new tile gives the edge and the angle. The
  hand-written kept those keys in its state; nothing in the description
  needs to say them. It needs the solid's geometry, not the dealt tables, so
  `deal.rolls` is not required of it.
- **A line keeps the positions it passed** (`PositionState.via`, set by
  `executeMove`, none after one move), the first capability any position
  draw has to play a line move by move; the look's `moveTime` reads it, the
  later state's on an undo. Saves keep moves, not states, so no save
  changes.
- **No text format**, as the hand-written Cube has none.
- **Judged against the hand-written** (2026-12-11, `cube.test.ts`): on every
  menu board, the solid on every tile at rest, under the win flash and under
  a hint's ring and outline, and every roll from each tile at two points
  forward and undone, draw the same ops as the hand-written, with the same
  size, palette and animation length; a line of 3 rolls and one of 60,
  quickened, play roll by roll the same, forward and undone.
  `tiling-draw.test.ts` holds the same without the hand-written, for the
  flip, and `npm run probe` has five cases on it.

### The planner `gathers` (task 3.6)

- **`gathers: roll, budget`, and nothing else written**: the draft's
  `lowers` and `window` are not keys. What it gathers is the `tiling`
  draw's layer onto the `solid` draw's faces, read where they are drawn, and
  the roll is the aim's binders; the compiler refuses a board that is no
  tiling, a roll no aim makes and a tiling drawn with no solid.
- **The window is the solid's, kept in the planner** (`WINDOW` in
  `gathers.ts`): it was measured per solid, for what a search on that solid
  costs, so any game rolling the solid would want it the same, and a list
  by the choice's order in a description would say the solids again.
- **Its rolls are read off the solid's geometry** (`rollTables`, which
  `deal.rolls` reads too), so the planner needs no table named; `agrees`
  holds them to the compiled roll at every hint, as 3.1 decided.
- **Its facts are the hand-written's branches**: `left`, `lands` (`up`,
  `down`, `none`), `goal` (cells: none where the leg paints the tile it then
  picks up, or lands on it), `comesRound`, `forced` (searched only for a
  roll that puts paint down), `again` (`another`, `later`, `none`; `then`
  is a thenable's name, which lint refuses) and `continues`. The `say` picks
  the step in the hand-written's order.
- **Solve is `solveBySearch`**, so a plan that stops short from the board
  tries the board as dealt, as every planner's Solve does; the hand-written
  tried the board alone. Every position of a dealt board can be finished,
  so the two differ only where the budget runs out.
- **Judged against the hand-written** (2026-12-11, six boards of each menu
  board, the hint's first roll followed to the finish): the same plan, roll
  for roll, with the same rung, words, ring, outline and leg at all 1,098
  positions, and the same Solve line from the deal. Cost a request, `agrees`
  included: 0.10 ms on `t1x2` against 0.12, 2.4 against 2.6 on `c4x4`, 4.9
  against 5.2 on `o2x2` and 3.4 against 4.5 on `i3x3`. `cube.test.ts`
  holds two boards each so until 3.7 deletes the hand-written;
  `gathers.test.ts` holds the fixture alone, and `npm run probe` has five
  cases on it. The rungs are named as the description's steps
  (`comeRound`, `forcedDrop`), which 3.7 lists if a pin reads them.

### The flip (task 3.7)

- **The description is the `tumbling` fixture's, word for word**, with
  Cube's help, callouts, steps, dead end and catalog: the sizes, `space.tiles`,
  the setting, the ID, the play, the deal and the planner. Nothing was gained
  in the engine for it but the dead-end checker's boards, now read off the
  description's own tiles and tables (`research/technique-check/boards/cube.ts`),
  with the same counts as the hand-written's on every board it checks.
- **Judged against the hand-written** (2026-12-11): `cube.test.ts`'s 81
  judging tests, run with the compiled Cube in place of the fixture before
  they were deleted, all pass (IDs, refusals, keys, presses, the draw op for
  op, the planner on its boards). The pinned rungs say the hand-written's
  words. On the same four boards, the walk takes the same 170 steps.
- **Cost** (`compare-cost --quick --times 12`, against the commit before):
  the walk 8.9% fewer instructions. The deal is 0.014 G against 0.274 G
  over the four boards, the roll tables read off the geometry on a board's
  first deal (3.3): a cold deal is 0.5 to 3.8 ms and a warm one 0.013 to
  0.034 ms, none near the 100 ms bar.
- **Lines**: 1,467 of TypeScript removed at the flip, 2,061 since the change
  was filed (the tiling, the solids and the roll geometry moved to the
  engine in 3.2 and 3.3); tasks 3.2 to 3.7 added 2,599 net to `src/engine/`
  and `src/describe/`, tests, JSON and fixtures out: the tiling, the rolls and
  their deal, the aim on a tiling, the tiling's and the solid's painter and
  the planner `gathers`.
- **What the spec said that was already untrue**, fixed in its delta: a
  board with paint to spare loads, since the description's `short` refuses
  too little paint alone (as the hand-written did, reading the same claim);
  the right button clicks as the left, as in every game with no second
  action; and the main row's digits roll as the keypad's (3.4).
- **Differences from the hand-written**, each the engine's way: saves break;
  the rungs are named as the description's steps (`forcedDrop`,
  `comeRound`); the boards a seed deals moved, upstream's random sequence
  not kept; Solve tries the board as dealt where a plan from the board
  stops short (3.6). The cases' scan meets every rung by following the
  hint, `comeRound` on 12 of 2,221 positions, so Cube needs no `stray` line
  of play. Game IDs load as the same boards.

### The two judged (task 4.1)

By `docs/descriptions.md` § "Judging a family moved onto its description",
2026-12-11, from § "The flip (task 2.6)" and § "The flip (task 3.7)".

1. **Lines.** 3,695 of TypeScript gone from `src/games/` (Numgame 1,634,
   Cube 2,061); 4,811 net added to `src/engine/` and `src/describe/`
   (Numgame's tasks 2,212, Cube's 2,599, of which about 580 is the solid's
   geometry and tilings moved verbatim). More is added than removed, each
   in the module of its concern: the list board, the cards' painter and
   layout, the pick, `deal.cards` with its aim and tiers, the planner
   `folds`; the tiling, the rolls dealt from a solid, `sprinkle` spread by
   class, the aim on a tiling's sides, the tiling's and the solid's painter
   and the planner `gathers`.
2. **Concepts.** Each is a key any game could take: places that are not a
   grid, numbers dealt from decks, two places and a button picking a move,
   values folded two at a time, a regular solid rolled over the tiling its
   faces tile. None names a game; the solids are a table of geometry, as
   the tilings are.
3. **What was reused.** Numgame met 9 of 18 needs; Cube 9 of 19 with the
   list board, the one thing the two share. The share did not rise, as the
   gap lists said it would not: free-form games are each near a model of
   their own, which is why Untangle was split off and the catalog's order
   goes on to families that share more.
4. **Cost.** Numgame's walk 2.3 and deal 3.2 times the instructions, the
   compiled moves, its slowest deal 63 ms; Cube's walk 8.9% fewer, its deal
   a few milliseconds once a board for the roll tables. No menu board's
   deal or walk passes 100 ms.
5. **Steps.** The same on the same boards: 42 and 42 for Numgame, 170 and
   170 for Cube.
6. **A new game.** None: § "A new game" stands. Numgame's every-number
   variation is a setting, and neither flip made a new free-form game cheap.

### What the cost will be, and the risk

Removed if both flip: 3,695 lines. New: 9 for Numgame and 10 for Cube. The
planners moved are about 570 lines and the solid's geometry and painter about
600. No bar holds the lines added (the owner, 2026-12-10, `docs/descriptions.md`
§ "Judging a family moved onto its description", 1); each is judged by
where it went. The risks: Cube's planner on compiled moves (measured first, in
task 3.1), Cube's IDs (the tiling's order must be upstream's exactly, checked
by every menu board's ID loading as the same board), and Numgame's `pick`,
the first gesture with buttons off the board.
