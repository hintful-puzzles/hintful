# Design

## Context

Filed 2026-12-09 from `describe-the-whole-catalog` task 1.5, whose design.md
§ "What every group does" binds this change. Non-test TypeScript at filing:
Inertia 2,431 lines (`solver.ts` 673, `render.ts` 471, `hint.ts` 431,
`state.ts` 399, `index.ts` 315, `generator.ts` 126), Sokoban 3,031
(`solver.ts` 853, `hint.ts` 525, `render.ts` 414, `state.ts` 426,
`index.ts` 358, `generator.ts` 260, `motion.ts` 153).

Nothing else is read yet. Task 1.1 writes the gap lists, and this file's
sections are added from them, with the order, the decisions and the drafts.

## Carried from gaps.md § "Moving pieces"

- Met for later games, from Slide and Thrums: a hold gesture and a full
  search; losses counted in the `Ui` and a layer that shows a loss
  (Inertia); a press that makes one of two moves.
- Run until blocked is stated in Inertia's description, and has no drawing
  or planner on the position board yet.
- New by the group's own list: a push, a walk then a push as one gesture,
  and a two-ended push search (Sokoban).
- Pegs and Ball Sort: the carry gesture, `reaches` and the planner's numeric
  key are met; their cost lesson (a full-position sweep is 1.9 times the
  hand-written deal) applies to Sokoban's search.

## The gap lists (task 1.1, 2026-12-09)

Read against `engine/position/` at `3b5e74cbf`. Both descriptions already
state `position`, `freedom`, `define`, `moves`, `finish`, `lose`, `deadEnds`
and `steps`, and compile; what each lacks is `hint`, `id`, `play`, `draw`
and a real `deal` (both say `deal.start` in words only). So every gap is one
of those five keys. M is met by what is built, N new.

### Inertia (2,431 lines: solver 673, render 471, hint 431, state 399, index 315, generator 126)

| Need | | What serves it, or what it is |
|---|---|---|
| Size, settings, params codec, `WxH` | M | `sizes`, `paramsCodec`; `bounds: { min: 2 }` becomes `play.bounds` area ≥ 6 |
| Position, moves, finish, lose, dead end `stranded`, `legal`, `lost` | M | compiled already |
| Deaths tally in the `Ui`, "DEAD!" in the status bar, timer held while dead | M | `play.losses` (Slide, Thrums); the held timer and the label are checked on the first run |
| A held finger keeps the swipe (`ignoresSecondaryButton`) | M | the position input's own |
| Hint voice, `steps` text, marks `ring: arrow`, `outline: gem` | M | `hint.say`; sorts `arrow` and `gem` are in `steps` already |
| Rival judging for "only move" and "strands" | M | the compiled moves give every rival; `judged` relation |
| `id`: a character a square, the ball's square written `S` in place of its stop square's `s` | N | an `at` that writes in the stream, not after it; `values` already writes the letters `bgmsw` |
| Direction keys (arrows, digits as the pad) make the slide, with no cursor | N | a once-layer's token has a key per neighbor in `adj8`; `tap` with `arrows` is the nearest, and moves a cell's piece, not a token that is the move's only source |
| Click toward the octant the click falls in | N | same gesture: a press off the token is its neighbor `n` by octant |
| Press on the ball, drag out an arrow, release sends it; release on the ball calls off | N | the gesture `aim`: `{ aim: b, toward: n }`, `hold`'s sibling where the drag picks a move and no route, and the arrow is drawn on the token (`ui.aiming`, `aimDir` are today's `Ui`) |
| A hint's gesture: the drag from the ball along the arrow | N | derived from `aim` as `hold` derives its |
| Draw: five kinds of square by painter (floor, wall, stop square ringed, gem, mine with its glint) | N | no look draws a board of kinds. `draw.cells`: a painter for each value of a layer, in the palette's slots (`wall`, `goal` are named already) |
| Draw: the ball as a token on a once-layer, red when dead, its arrow (aim, or the hint's ring) | N | `draw.mover: ball`; it is a splat where the position is lost (`lose`), so it names no `lost` |
| Animation: the ball slides along its ray and each gem goes as the ball reaches it | N | read off the two positions: the token's squares between, in order, and cells that left by the time it passes. `slide-follow.ts` follows lines, not a token |
| Win wave from the ball, loss blink | M | `win-wave`, `lossBlink` in `look.ts` |
| Callouts for a gem, text format | M | `positionCallouts`; the text format's glyphs are the `cells` painters' |
| `hint.planner`: the nearest gem the ball can take without stranding, held stable across a leg; Solve a tour of all gems | N | a planner `tours`: legs to a marked cell by the compiled moves over (rest square, condition) pairs. The tour's growth (grow, splice, shorten, 400 of the 673 lines) is the game's own; its graph, which `canGo` writes by hand, comes from `moves` |
| `deal`: a fifth each of walls, stops, mines, the ball on a stop, gems on the squares of a round trip, kept only if no region is too bare | N | `deal.sample`: counts of each value shuffled onto the cells, then a layer filled on the cells a formula names (`returns(c)`, a second least fixed point beside `rests`), and a keep test; `scatter` and `carve` place shapes and carve, and neither counts values |

New for Inertia: 8 (id's `at` in the stream, the aim gesture, `cells` and
`mover` draws, a token's travel, the `tours` planner, `deal.sample`, the
key-and-octant reading of `aim`).

### Sokoban (3,031 lines: solver 853, hint 525, state 426, render 414, index 358, generator 260, motion 153)

| Need | | What serves it, or what it is |
|---|---|---|
| Size, settings, params codec | M | as above |
| Position (`on:` layers, a `carried` label), moves `step` `walk` `push`, finish, dead ends `dead` `jammed`, `reach`, `phrases` | M | compiled already |
| `id`: one letter a square from the table of ground, target, barrel (label) and man, `swptdbfuvA-Z`, and a hand-made level's labels | N | `values` writes one layer a square; this is a letter for each tuple of layers, `id.table`. Game IDs must still load as the same boards |
| A tap walks to a reachable square (`walk`, `tap: t`) | M | `tap` giving the binder the cell gives |
| A key steps, and pushes what it walks into | N | `tap` with `arrows` plus `otherwise: push`, where the push's `s` is the man's square: the gesture gives `s` from the once layer and `o` from the key. Diagonal steps stay `step`'s guard |
| Drag from the man toward a barrel, or from a barrel the way it goes, `n` squares along the axis; the push previewed; release on the start calls it off | N | one gesture of a run of one move: `push: { drag: o, along: s, count: n }`, played as `n` moves and counted as the weights say (a game with no count weighs nothing). The nearest built is `hold`'s journey, which takes a piece anywhere by shortest line; a push is a line only |
| The walk behind a push: the player goes round to the far side first | M | the push's `s in cells where reach(s)` is any reachable square; the gesture picks the shortest walk, as `route` in `motion.ts` does |
| Draw: floor, wall, pit, deep pit, target, barrel (lettered, lit on a target), man | N | `draw.cells` with painters for a layer's values, and a second layer a painter on a cell (`target` under, `barrel` over): `cells` takes layers in order |
| Draw: the player's shape, the preview of the aimed push | N | `draw.mover: man`, and the aim preview of the drag as the `hold` draws the held piece |
| Animation: the man's route square by square, the barrel pushed ahead, undo the same backward; two boards that differ otherwise change at once | N | the same capability as Inertia's, with a route not a ray: a travel of the token's `step` moves (`mover: man, travel: step`), shortest by the compiled `step`, so a diagonal corner rule is stated once. Pits and Solve change at once |
| Hint: both ends best-first search over pushes, one position a region of the player; the lost, dead and frozen proofs; `rivals` judged | N | a planner `pushes`. The two-ended search is `solver.ts`'s 853 lines, its ranking `farFrom` and `pairing` among them; the proofs are `deadEnds` already. Cost lesson from Pegs and Ball Sort: a full-position sweep is 1.9 times the hand-written deal, so the sweep is no option; the search keeps its own ordering |
| Solve: the finished board as one move | M | `place.ts` (a Solve that places the finished board as one move) |
| `deal`: the game played backward from a finished board, pulling barrels from targets, carving corridors, until the search finishes the level | N | `deal.unplay`: a stated reverse move (`pull`), played at random from a finished board, squares nothing reached left rock, and the search's check beside it as `starts` has it. `backward-deal.ts` is Same Game's removal and stands alone |
| Move count, par | M | none is shown; `weighs` default |

New for Sokoban: 7 (`id.table`, the run gesture, key-with-`otherwise` where
the source is the token, the token's route as travel, the `pushes` planner,
`deal.unplay`, `cells` painters of layers in order). Shared with Inertia and
so built once, in the first: `draw.cells`, `draw.mover`, a token's travel.

### The order

**Inertia first.** It proves the part both share (`cells`, `mover`, the
travel of a token) with the simpler gesture (one move a gesture, no route)
and a planner that reads `moves` for its graph. Sokoban then adds only what
is its own (`table`, the run, `pushes`, `unplay`), and its travel extends
Inertia's from a ray to a route. Slide went before both and is met, so
neither flip pays for the hold, the full search or the loss count.

### The drafts

Written as the keys will read. The keys that exist parse today; a new key
parses when its task adds it to the schema, and the task's own fixture is
what shows it.

```yaml
# inertia: hint, id, play, draw, deal
hint:
  planner: { tours: slide, budget: 200000 }
  say:
    - { step: forced, when: forced, ring: "arrowOf(b, n)", marks: { outline: { gem: goal } } }
    - { step: strands, when: "grab != way", ring: "arrowOf(b, n)", terms: { grab: grab, stranded: stranded } }
    - { step: collect, ring: "arrowOf(b, n)", terms: { extras: extras, only: only, mines: mines } }
id:
  - { values: kind, letters: bgmsw, mark: { layer: ball, letter: S, of: 3 } }
play:
  gestures:
    slide: { aim: b, toward: n, does: slide the ball }
  draw:
    - { cells: kind, painters: [floor, gem, mine, stop, wall] }
    - { mover: ball }
  losses: Deaths
  bounds: { area: { min: 6 } }
  noMistakes: Any route that collects every gem wins, so there is no answer to check a move against.
deal:
  sample:
    counts: { kind: { 4: area / 5, 3: area / 5, 2: area / 5 } }
    ball: "a stop square"
    fill: { layer: kind, value: 1, count: area / 5, where: "returns(c)" }
    keep: "no square is farther than 2 from one a gem could be on, relaxing after 50 tries"
```

```yaml
# sokoban: hint, id, play, draw, deal
hint:
  planner: { pushes: push, budget: 100000, rivals: { allowance: 200000 } }
id:
  - { table: { ground: ..., target: ..., barrel: ..., label: ..., man: ... },
      letters: "swptdbfuvA-Z" }
play:
  gestures:
    walk: { tap: t, does: walk there }
    step: { tap: t, arrows: { beside: man }, otherwise: push, does: step, pushing what is in the way }
    push: { drag: o, along: s, count: n, does: push a barrel }
  draw:
    - { cells: [ground, target, barrel], painters: ... }
    - { mover: man, travel: step }
deal:
  unplay: { move: pull, from: finished, rock: untouched, keep: "the hint's search finishes it" }
```

Built in 2.1 (2026-12-09): `cells` and `mover` as drafted, except that the
mover has no `lost` key (the splat is wherever `lose` holds), the painters are
a closed list owned by the engine (`floor wall gem mine stop`), and the board
keeps the position engine's half-tile margin, not Inertia's one pixel: the
pointer, the carry and the hold read that margin in three places, and a
margin shared by every position game is the consistency the doctrine asks for.
Inertia's `kind` domain must be `range(0, 4)` for `id.values` and `painters`
to read it, which task 2.4 changes. The aim arrow is drawn from `ui.aim`
(0 to 7, clockwise from north), which task 2.3's gesture sets.

Built in 2.2 (2026-12-09): the travel has no key. It is read off the two
positions whenever a `mover` is drawn (`cellsMoveTime`, `travelOf` in
`cells-draw.ts`): a straight glide of the token's square to its new one, the
larger of the two offsets being the squares crossed, which is a ray's length.
Sokoban's route (3.2) replaces that count and the straight line with the
`step` route; the cells-leave rule (a changed square keeps its old value until
the token has reached it) stands. `PositionLook.moveTime` now takes the two
positions as well as the board.

Built in 2.3 (2026-12-10): `aim: b, toward: n` as drafted, except that it has
no `does`: nothing consumes one (a hold has none, and the controls are the
help page's), so the key is not there to rot. The binder `b` must be one the
position gives and `n` an `adj8` neighbor of it, with no other binder, as the
hold's two. The gesture is `aim-input.ts`: a key or digit (the top row's too,
as Inertia reads them) names the neighbor, a press elsewhere the octant it
falls in, a press on the token starts `ui.aim = -1` (held, no way yet), a drag
sets it to the octant where the rules allow a move and -1 where they do not,
and a release on -1 calls off. The hint's drag (`hint.ts`, token's middle to
the neighbor's) is not run by a fixture, which has no planner: 2.5 tests it on
Inertia's own hint, and 2.3 tests that the drag a hint draws is the drag that
makes the move.

Built in 2.5 (2026-12-10): the planner `tours` on the `gliding` fixture
(which gained Inertia's `stranded` claim, its steps and a hint), as
`{ tours: slide, collects: 1, strands: stranded, budget }`, not the draft's
`{ tours: slide, budget }`: the value its token collects is a key, since
reading it off `finish` would parse a formula for one number. Its graph is the
compiled `slide` played from every square the ball can rest on (`rests`),
with the cells it crosses in the order it crosses them; the hand-written
`canGo`/`slideTo` are not copied. Its step's ring is `{n}`, the neighbor the
slide goes through, and `cells-draw.ts` draws the arrow on the token toward a
ringed neighbor in the hint's ink (the player's aim wins). The facts are
`way`, `grab` (compass points, `COMPASS`), `grabs`, `stranded`, `sweeps`,
`left`, `goal`, `verdict`, `relation`; `terms` formulas now read a fact that is
one of several words as a `when` does (`verdict != unsettled`).

Judged against the hand-written Inertia (the walk `tours.test.ts` quotes):
on 3,600 random boards of 5 by 5 to 10 by 8 and 35 generated ones of the 8 by
10 and 12 by 15 presets, the hint's first slide and rung were the same at
every one of 36,096 steps, the refusals the same, and Solve's tour as short
on 27 of 35 boards (1,433 slides against 1,429). The 16 by 20 preset was not
walked. The hint with Solve ran in 0.47 s against 0.70 s (8 by 10, 25 boards)
and 1.3 s against 3.4 s (12 by 15, 10 boards). Two things differ, both on
purpose. The grown tours (nearest and farthest, as the hand-written) are a
heuristic and miss a tour on about one board in 200 along a hint's own path,
where the hand-written hint then refused ("no solution from here") on a board
it had led the player along; `tours` finds the tour there by a breadth-first
search over (place, cells collected), within `budget` states, so a hint that
leads never refuses at the next square, and a board it exhausts is proved
lost (`lost`) where one it cannot is out of reach. And `grab` is a compass
point, where the hand-written `strands` words said "sliding east".

Cost, for § 4.1: `tours.ts` is 672 lines (the graph, the growth, splice and
shortening, the search, the legs, the facts), plus 47 in the compiler, 27 in
the hint, 34 of facts and 31 in `cells-draw.ts`; what its flip deletes is the
673 of `solver.ts` (the tour, 400 of them, and the gem candidates, which 2.6's
`deal.sample` replaces) and the 431 of `hint.ts`. The tour's growth is moved,
not removed (about 330 lines of `tours.ts`); the rest of the planner is new
and the hand-written 431 of narration is gone for a `say` of 30 lines.

These are drafts of shape, with `...` where the painters' names are chosen in
the fixture of the task that adds them (§ 2.2, § 3.1); the `table` and
`unplay` bodies are written when § 3 reads the generator's 260 lines against
the `pull` move.

### Built in 2.6

`deal.sprinkle`, not `deal.sample`: a fill game's deal already says `sample`
of an answer, and `sampleOf` reads it for every game. Its keys are `layer`,
`counts` (a value to a formula of the sizes), `once` (the token's layer and
the view of the squares it may start on), `fill` (`value`, `count`, the view
`where`) and `keep` (`near`, `patience`). The formula `returns(c)` of the
draft is a `define` beside `rests` in `gliding`, and the view `round(g)` is
what the hand-written `findGemCandidates` computed by a search over a square
and a way: a slide from a square the token rests on crosses `g` and ends on one
it returns from. Checked on 40 dealt boards against a search over a square
and a way written in `sprinkle.test.ts`, and the planted loss of the
`returns` condition fails it and Solve. The deal against the hand-written, 2026-12-10:
1.1 ms against 0.6 ms at 10 by 8 and 21 ms against 2 ms at 20 by 15, under the
100 ms that need not be reduced. Where the hand-written deal drew the ball on
a square of the shuffle and made it a stop, the ball is set on one of the stops
the counts made: a different board for a seed, which breaks nothing. The
engine's lines: 103 of `sprinkle.ts`, 72 of the compiler, a schema entry.
The cost of the hand-written deal it replaces is `generator.ts` (113) and the
gem candidates of `solver.ts` (about 120).

### Built in 2.7

Inertia's description is the fixture `gliding` plus its `catalog`, its help,
its callouts, `bounds` (area at least 6) and `boards` (the three presets); its
TypeScript (2,431 lines with its two test files' 1,442) is deleted, and
`inertia.cases.yaml` holds its ids, params, five moves and the hint's pins.
The game-lines ceiling fell by 2,431. What the flip needed of the engine, each
for any cells game or any lost board:

- `play.left` counts the squares drawn as a gem on a `cells` board (`Gems: 4`),
  where it counted paths only: the status bar had said "Moves: n".
- `aimInput` finds the token's square from its once layer when the rules have
  no move to give it (a dead ball), so `keysActAt` still says where the keys
  act and a zoomed board follows the ball after it dies.
- The end notification's message for a lost board is "Can’t go on from here",
  where it said "Out of moves": a mine, a snag and a spent limit are all a
  lost board, and the first two are not a count of moves.
- `play-smoke` closes an open end notification before it clicks Undo.

Where the flip differs from the hand-written game, on purpose: a hit mine now
ends the board as `lost`, so the end notification opens with Start over and
Undo (the hand-written ball was "ongoing", with DEAD! in the status bar); the
status bar has no DEAD! (the splat and the notification say it); a desc with no
gem loads, as a board already solved, where the hand-written refused it; the
step's ring is said "slide north (the ringed arrow)" (the guard needs a noun
for a ring) and `positioning`'s "round" is gone to keep 120 characters.
`declined` is not reached by 14,816 positions walked on 1,020 boards and nor
was it by the hand-written walks: `unreached` says so in the cases.

### Built in 3.1

`id.table` as `table: [layers]`, `rows` and a `series`, not the draft's
`letters:` string: a tuple is stated, so a letter that stands for a value of
no layer cannot be written. Runs are part of it (Sokoban's ids write them and
`values` does not). A layer held `once` is counted over runs, and the check
runs after the reader has found the end, as `tubes`' does. Its fixture is
`tabling`; Sokoban's own `id` is in its description, but compiles only once
the game has a `play` (3.3), so it was run against the hand-written parser
by a throwaway test: 60 generated boards of 4 by 4 to 9 by 8 and three
hand-made levels (labels A and Z, pits, a run of 15) read as the same five
layers, and the 60 write back the text `encodeBoard` does. Cost: 94 lines in
`desc.ts` (the read, the write, the type), 67 in the compiler's checks, 39 of
schema; what its flip deletes is the 83 lines of `parseDesc` and
`encodeBoard` in `state.ts`. A labeled barrel on a target (control character
1 to 26) has no letter, as in the hand-written desc: it exists only in a
board in play.

### Built in 3.2

`travel: step` on the mover, as drafted. The path is the fewest of the
named move from the token's square to its new one, each played by the
compiled rules with the token alone moved (no binder names are read), in
the earlier position; an undo plays it backward. A push is read off the
positions: the token lands on a square another layer changed at, and the
square beyond changed too, so the route ends on the square behind it (the
hand-written `motionBetween` read barrels; this reads any layer). Where no
route reaches, the token goes along the line, as it did with no `travel`.
The cells-leave rule is measured along the path; a square off it changes
when the token arrives, which is where Sokoban's barrel lands until its
painter (below) draws it pushed ahead.

The route asks `rules.moves(p, "step")`: compiled `moves` now takes an
optional move name and builds that move's instances alone. Without it the
search built a walk's `reach` fixpoint at every square, 165 ms for a walk
of 407 steps on a 30 by 30 comb of walls; with it, 1.4 ms (and 0.6 ms at
20 by 20). `aimInput` asks the same way. The motion's timing is the
engine's (0.1 s times the root of the squares), not `motion.ts`'s 0.06 s a
square bounded to 0.1 to 0.45 s: 0.6 s for a walk of 36 squares, where the
hand-written took 0.45 s. Consistent with Inertia, and changed in one place
if a long walk drags.

The fixture is `walking`. A game has one gesture with at most one
`otherwise` (`gestureOf`), so its moves are `step` and `walk` and no push:
the push's travel is tested on a position after a push built by hand,
which the travel, reading only two positions, cannot tell from a played
one. `cells` now also takes a layer a `table` writes, its values the rows'.
Cost, net: 117 lines in `cells-draw.ts`, 32 in the compiler, 24 of
wiring in `look.ts`, `game.ts` and `board.ts`, and the fixture's 63.
What the flip deletes is `motion.ts` (153) and the motion in `render.ts`.

Not done here, and Sokoban's draw needs it before 3.6: `cells` of layers
in order (`ground`, `target`, `barrel` under and over, with the barrel and
target painters), and the pushed barrel drawn sliding ahead of the man
from the step at which he reaches it. Both are the `cells` painters' work,
recorded as task 3.2a.

### Built in 3.2a

`cells` of layers as several `cells` entries, painted in the order written,
the first at the bottom, not the draft's `cells: [ground, target, barrel]`:
each layer has its own painters, and `floor` paints nothing, so a layer's 0
shows what is under it. Four painters join the engine's list, `pit`,
`deepPit`, `target` and `barrel`, drawn as the hand-written Sokoban drew
them, and `letters: label` on a layer writes its piece's letter, A to Z. A
tile's key holds every layer's value as one mixed-radix code, the compiler
refusing a board whose code would not fit a word. `tours` refuses a board
of more than one layer of cells: it collects on the first, and which layer a
token collects from is not stated.

The pushed piece: `traveling` gives the push with the path (the square it
leaves, the one it lands on, the step over which it goes), and an undo plays
it back over the man's first step. Over that step the piece is drawn as a
sprite of what the pushed square's changed layers painted before, its
letter with it, and its square shows its later value. A square now owns
its left and top grid lines, so a piece or a token crossing one is drawn
over it: before, a line ran through a sliding ball (Inertia, since 2.2) and
through the hand-written Sokoban's man and barrel. Inertia played through
in Chrome after both changes (`play-smoke`).

The fixture `walking` gained Sokoban's shape, ground with a pit, targets
and lettered crates, read by a `table`. A pit or a deep pit that takes the
barrel: the hand-written motion changed such a push at once; here a pit
that is filled is a push (the square beyond changed), so the barrel slides
into it, and a deep pit changes nothing beyond, so no route explains the
move: where the mover states a `travel` and no route reaches, the board now
changes at once, as the hand-written did, where 3.2 sent the man along the
line, through a wall if one stood there. Cost, net: 193 lines in
`cells-draw.ts`, 33 in the compiler, 8 in `game.ts`. What the flip deletes
is `render.ts`'s tile painting and motion (about 250 of its 414; its hint
marks and the aimed push's preview are 3.3's and 3.4's).

### Built in 3.3

Three gestures beside one another, the tap's and two new kinds that stand
only beside a tap with no arrows and no selection:

```yaml
walk: { tap: t, does: walk there }
step: { keys: b, toward: t, otherwise: { move: push, keys: s, toward: o } }
push: { drag: o, behind: s }
```

Not the draft's `tap: t, arrows: { beside: man }, otherwise: push`: the
keys are an aim's (eight ways, the pad's and the top row's digits, a
diagonal that only walks), so `keys` is an aim by its keys alone, and its
`otherwise` names the two binders the key gives the other move, since the
step's `b`, `t` are the push's `s`, `o`. And not `along: s, count: n`: a
run counts as the weights say, so `count` would name nothing a rule reads.
A press is the tap's, at once, where the hand-written walked on the release;
a press on a cell a legal push drags (a barrel), or on one behind it where
the tap makes no move (the man), is the drag's. No key moves a cursor, and
Enter and Space do nothing, as in the hand-written game.

The run is one move of the player's, `{ line }` of its pushes (a single
push alone), counted push by push. While the pointer is down,
`PositionUi.run` is drawn as the hand-written preview was: the aim's arrow
from the barrel to where it stops and three nested squares there, in the
aim's ink; a tile's key gains a sixth word for it (`TileCache` now takes
six). Its travel: `pushedFrom` reads a run (the piece's square is the
nearest changed one behind the token's), and a push is read before a route,
since a run may end where a walk round the barrel could have gone too: the
walk was drawn there, the barrel jumping. The hint's gesture for the run's
move is a drag of one square from the barrel, tested as the drag that makes
the push; it is walked by 3.4's planner.

Not run in the app: no fixture is, and Sokoban's `play` comes with its flip
(3.6), whose `play-smoke` and a drag by hand in Chrome check the gestures.
Inertia, whose aim input changed, played through (`play-smoke`). Cost: 210
lines of `run-input.ts`, about 60 in `aim-input.ts`, 120 in the compiler, 40
in `cells-draw.ts`, 25 in `hint.ts`, 20 in `game.ts`, 46 of schema. What the
flip deletes: the input of `index.ts` (`interpretMove`, `aimAt`, `keyStep`,
`changedState`, about 150 lines) and the preview in `render.ts` (about 40).

### Read in 3.4: the search would be moved, not removed (a question for the owner)

Read 2026-12-10 at `7cae92620`, as task 3.4 asks before a line moves.

**What the search is.** `solver.ts`'s 853 lines are a best-first search over
pushes run from both ends. Its strength, which is what lets the hint and the
deal's check reach the 16 by 20 preset, is all in the concept "pieces pushed
onto goals by a token that walks": the player's region as part of the key
(`flood`, `key`), corrals that must be opened first (`searchPushes`, 80
lines), the barrel that can never reach a goal or never move (`stuck`,
`frozen`, 60), fences searched alone (`fenced`, 50), barrels paired with
goals for the estimate (`pairing`, 60), the back side pulling from the
finished board (`pulls`, `backSide`, 60) and the rank by distance from
what is out of place (`farFrom`). None of it is in `deadEnds` or `moves`:
the description's `homeward` and `loose` state what `stuck` proves, but the
search asks it incrementally, of the barrel a push moved and those beside it.

**What the compiled rules would cost it**, measured on ten boards each of
10 by 12 and 16 by 20 dealt by `sokobanLevel`: the compiled `push` moves of
a position take 0.0028 ms against `pushes`' 0.0001 to 0.0002 (15 to 25
times), and playing one with the `dead` and `jammed` witnesses 0.010 to
0.017 ms against `apply`, `stuck` and `key` together at 0.0025 to 0.003
(4 to 6 times). The search spends 5 ms a board at 10 by 12 and 190 ms at
16 by 20, 2 of 10 there out of reach at 100,000 positions; built on the
compiled rules it would be several times that, past the 100 ms bar of
`docs/descriptions.md` § "Judging a family moved onto its description" (4)
on the larger presets, and each deal runs it up to `dealTries` times.

So a `pushes` planner that keeps the search's reach is these 853 lines in
`engine/position/`, reading layer names (piece, goal, ground, token) where
they read barrels, targets and walls: moved, not removed. The narration
(`hint.ts`, 525) would go to a `say` over facts the planner gives (`shutBy`,
`clearedBy`, `runHome`, the rivals' verdicts and the trap), most of it moved
too. The generator (3.5) is the same shape: rock untouched becomes wall,
barrels are invented on targets out of rock, routes carve it; a generic
`deal.unplay` would hold those, and its keep test runs this search.

**The family's lines already miss the bar.** Since `3b5e74cbf` the engine
and compiler gained 2,891 lines net (tests, JSON and fixtures excluded) and
`src/games/` lost Inertia's 2,431. Were Sokoban's 3,031 all removed for
nothing more added, the family would remove 5,462 against 2,891, 1.9 times,
under § "Judging" (1)'s twice. With the search and narration moved (about
1,100 more) it is about 1.3 times; with them kept as Sokoban's code, its
flip removes about 1,800 and the ratio is about the same.

**The choice, for the owner:**

1. *Recommended:* **Move the search into the engine as `pushes`**, the
   planner of any game where a token pushes pieces onto goals (a variant
   with ice, or with pieces of two colors, would adopt it), and the
   generator as `deal.unplay`. Sokoban is born; the family misses
   § "Judging" (1) at about 1.3 times, recorded as such, the additions
   named for the push games to come.
2. **Keep the search and the generator as Sokoban's code**, named by the
   description (`hint.planner: { custom }`, a new key), and flip the rest.
   Sokoban is not born (its directory keeps TypeScript); the ratio is about
   the same, and no other game can use the search.
3. **Leave Sokoban hand-written.** 3.1 to 3.3 stay for the games after it,
   with fixtures as their only users; 3.4 to 3.6 are dropped.

**The owner chose 1, 2026-12-10.** The search goes into the engine as
`pushes` and the generator as `deal.unplay`; § 4.1 records the family's
ratio as missing § "Judging" (1), with the additions named for the push
games to come. What carries the move: the planner reads the layers the
description names (the pushed piece, its goal, the ground and its values a
piece cannot enter, fills or sinks into, the token) and the move it plans
(`push`), and keeps its own bit arrays and its own push generation, since
the compiled moves would cost 15 to 25 times as much; a planted change to
the description's `push` must still be caught, so a test compares the
planner's pushes and their results with the compiled `push` on dealt
boards, as `journey-search.test.ts` does for journeys. The narration's
choices (`shutBy`, `clearedBy`, `runHome`, the trap, the rivals' verdicts)
become the planner's facts, and `hint.ts`'s branch order a `say`.

### Built in 3.4

`pushes.ts` is `solver.ts`'s search moved whole, reading the layers the
description names, and `hint.ts`'s choice of push and its branches turned
into facts. The key is

```yaml
planner:
  pushes: push
  pieces: barrel
  goals: target
  ground: { layer: ground, walls: [1], fills: [2], sinks: [3] }
  budget: 100000
  rivals: { allowance: 200000, proof: 20000 }
```

with the binders and the token read off the drag (`push: { drag: o, behind:
s }`, the third binder the square beyond) and the `mover`, as `tours` reads
its aim. Not the draft's `rivals: { allowance }` alone: the proof of one
rival is the hand-written's too (`finishes` states both). The planner keeps
its own pushes (design § "Read in 3.4"), so `agrees` holds them to the
compiled `push` at every hint: the same pushes, and each leaves the same
pieces, terrain and token. `pushes.test.ts` runs it along random pushes of
80 boards with pits and deep pits (over 1,000 pushes compared), and a rules
object that drops a push or leaves the crates where they were is thrown on.

The facts are the hand-written branches' (`planners.ts`): `trap` with
`why`, `own`, `victim` and `rival`; `verdict` with `goods`; `shuts`;
`blocked`; `lands`; `frees`; `run` and `continues`; `relation`. Three of
them say when they are computed, which is where the hand-written order
survives in the planner rather than in `say`: the rivals are judged only
where no rival springs a trap (the judging is the costly part, up to
200,000 positions), `blocked` only where the push does not free the token,
and a run only where nothing else is said of its first push (the planner
has to know whether to plan one move or several). The relation of a run's
push is its place in the run, given through `relation: judged`, which reads
the planner's relation whatever made it.

A push is one mark of two squares: the `mover` draw's new `pushes` names the
sort, and the hint's speaker makes a mark `{ from, to }` of a pair of cells
of that sort, as it does of Pegs' `jumps`, the ring included where the
step's ring is that sort. With it, a board of cells may stripe. Sokoban's
steps now call their striped and outlined pushes `push`, where they said
`rival` and `goods`; the hand-written hint names them so too.

Judged against the hand-written Sokoban, its description given `play` and
`hint` (it is not born, so its game is still the hand-written one), along
walks that follow the hand-written hint on dealt boards: on 172 boards (60
of 6 by 6, 60 of 8 by 7, 40 of 10 by 12, 12 of 12 by 16), the same push,
the same rung and the same words at all 2,328 steps, every rung met
(`alsoThese` twice), and no refusal on either side; the hand-written hints
took 27.6 s and the description's 28.9 s, `agrees` and `say` included.
`sokoban-planner.test.ts` keeps a walk of 24 boards (329 steps) of it until
the flip deletes both. The fixture `pushing` pins the rungs the fixture's
own walks do not meet, and `npm run probe` catches 7 of 7 plants.

Not done here: the marks drawn on cells. `cells-draw.ts` draws an outlined
cell and the tour's arrow only, so a push's ring, its stripes and an
outlined push as an arrow (Sokoban's `render.ts` draws them) are task 3.4a.
And for the flip (3.6): the engine's `keepTrack` drops a step at any other
move, where the hand-written kept it across a walk; and `hasNoSolution`
answers a boolean, where the hand-written outlined the stuck barrel.

Cost, for § 4.1: `pushes.ts` is 1,246 lines (the search's 853 and the
hint's 400 moved), the compiler 57, the hint's wiring 47, the facts 33, the
schema 36. What the flip deletes for it is `solver.ts` (853) and `hint.ts`
(525), `hint-marks.ts` once the legend is the description's.

### Built in 3.4a

The marks of the `mover`'s `pushes` sort, drawn by `cells-draw.ts` on the
two squares of each push: a ring in the margin round each, clear of a
crate's letter; stripes under the pieces; and an outlined push as an arrow
from the piece's middle to the next square's, which each of the two squares
draws under its own clip. The arrows are a cell's key as two sets of eight
directions (one leaves along, one arrives along), so a push's mark must be
of two squares side by side, and one that is not is thrown on. An outlined
crate or goal keeps the engine's outline on the square's edge, where the
hand-written drew a circle: compared on a real canvas in Chrome, the circle
was lost against a target's ring, and the edge clears a ring on the same
square. The fixture `pushing` draws all four (`cells-draw.test.ts`), and
`npm run probe` catches 33 of 33 plants in the module, three of them new.
Cost: about 80 lines in `cells-draw.ts`. What the flip deletes for it is
`render.ts`'s marks (about 60 of its 414 lines).

### Built in 3.5

`deal.unplay` as `{ move, budget }`, not the draft's
`{ move: pull, from: finished, rock: untouched, keep }`. Read against the
`pull` the draft wanted stated: the generator's pull is no move of the
position. Its rock is no value of any layer (a square that is neither wall
nor floor until a round touches it), a pull may invent a piece on a goal out
of that rock, and a route to the pull carves it by a heap that counts only
rock; none of it is a reverse of the compiled `push`, and a stated `pull`
would be a second copy of the push no rule plays. So the key names the
planner's move, and the deal reads the planner's layers as `pushes` does:
it is the deal of that concept, as `tubes` is of balls sorted. `from` and
`rock` named what never varies, and `keep` is the planner's search within
`budget` (20,000, a fifth of the hint's, where the hand-written deal's was),
the tries growing with the area as the hand-written `dealTries`.

`unplay.ts` (244 lines) is `generator.ts`'s 260 moved, reading layer names:
the pull, the route, upstream's heap and draws, and the tries. It deals the
same level as the hand-written from the same seed on 42 boards of 4 by 4 to
16 by 20 (`sokoban-planner.test.ts`, until the flip deletes both), in the
same time: 6.6 ms at 10 by 12 both, 181 ms against 189 ms at 16 by 20. The
fixture `pushing` deals by it, so `pushes.test.ts` no longer stubs a start;
`unplay.test.ts` holds a level's shape, the keep test at a budget that
rejects about one level in three, the last level kept, and a level pinned
from the hand-written deal; `npm run probe` catches 5 of 5 plants. A layer
the planner does not read is refused unless `carried` (Sokoban's `label`,
0 on a dealt level).

Found for the flip (3.6): a 4 by 4 board deals an empty level, already
finished, as the hand-written did. Its inside is 2 by 2, and a pull needs
three squares in a line, so no round pulls. The bounds must ask for a line
of three inside the wall (the longer side at least 5).

Cost, for § 4.1: `unplay.ts` 244, the compiler 33, the schema 16, `game.ts`
7, `pushes.ts` 14. What the flip deletes for it is `generator.ts` (260).

### Built in 3.6

Sokoban's description is its rules, `play`, `hint` and `deal` of 3.1 to 3.5
plus its `catalog`, the help's legend (`hintMarks`) and `bounds`: sides of 4
at the least, one of 5 (a pull needs a line of three inside the wall), and
1,200 squares at the most. `sizes` stays 1 to 99, so the dead-end claims are
still checked on every board of a few squares; the bounds are `play`'s. Its
TypeScript (3,031 lines, with its four test files' 1,727) is deleted, and
`sokoban.cases.yaml` holds its ids, params, pushes, the dead ends' words and
the hand-written hint's pins, which the description says at the same rungs
(`run` is `runFirst`, `runNext`, `runLast`). What the flip needed of the
engine, each for any game:

- **A dead end says why** (`hint.undo`, descriptions.md § "What a dead end
  says"): a claim's words, outlining the cells its `exists` names, refuse the
  hint and Check & save with "Undo." closing them. Pegs and Inertia had lost
  their outlined dead ends at their flips (their help still promised them);
  both have them back, and every position look now draws a dead end's marks,
  which only the joined look did. The hand-written Sokoban's third sentence,
  a barrel "wedged in a corner", is the `dead` claim's, which a corner is
  one case of.
- **A step kept across a walk**: `keepTrack` keeps a step through a move of
  the `mover`'s layer alone while the step's move is still the board's,
  where any other move dropped it.
- **Keys taken by an aim declare no target verbs** (`keysBeside`): the tap's
  verbs promised a cursor and Enter, which no key reaches, and the help's
  generated Controls said so.

Where the flip differs from the hand-written game, on purpose: a 4 by 4
board is not dealt (a level dealt there is empty and finished), and its game
ID loads, as a board past 1,200 squares does, by `play.bounds.dealt`, bounds
held only where a board is dealt (an upstream 4 by 4 desc in the corpus,
which CI caught at `c4f19a8ab` refused); the status bar counts moves; the drag's preview is an arrow and an
outline (the help said a ghost barrel). Played in Chrome: a key's push, a
drag's preview and its push walked round to, a tap's walk, Undo, the hint's
refusal outlining a barrel pushed into a corner, and `play-smoke` to the
finish in both schemes.

## Judged (task 4.1, 2026-12-10)

By `docs/descriptions.md` § "Judging a family moved onto its description",
measured at `c4f19a8ab` against the change's baseline `ced8a240e`.

1. **Lines: missed, as the owner chose.** `src/games/` lost 5,464 lines of
   TypeScript (Inertia 2,435, Sokoban 3,029); `src/engine/` and
   `src/describe/` gained 4,964 and lost 132, 4,832 net (tests, JSON and
   fixtures excluded): 1.13 times, under twice. The planners moved, not
   removed, are 2,365 of it (`pushes` 1,276, `tours` 672, `unplay` 244,
   `sprinkle` 106, `planners` 67); the rest, 2,467, is under half the lines
   removed. § "Read in 3.4" estimated 1.3 times; `pushes` came to 1,276
   where the search was 853, since it holds the narration's facts too. The
   additions are for the push and slide games to come: a variant with ice
   or with pieces of two colors takes `pushes`, `unplay` and the run; any
   game of a token that slides until stopped takes `tours` and the aim.
2. **Every capability is a concept.** `draw.cells` (a painter for each value
   of a layer, layers in order) and `draw.mover` (a once layer's token);
   a token's travel, along a ray or by a route of its step move; `id`'s `at`
   in the stream and `id.table` (a letter for each tuple of layers); the
   aim gesture (key, octant, drag) and the run (a drag that plays a move `n`
   times); a key with `otherwise` from the token; the `tours` and `pushes`
   planners; `deal.sprinkle` and `deal.unplay`; `play.left` counting the
   squares drawn as a gem; `hint.undo`, a dead end's words; `keepTrack`
   across a move of the token alone; and keys an aim takes declaring no
   target verbs. None names a game, and each reads layers and moves the
   description names.
3. **Met by what was built:** Inertia 9 of 17 needs, Sokoban 6 of 13 by its
   list and 9 of 13 when its turn came (the cells, the mover and the
   travel were Inertia's). The share rose.
4. **Cost** (`compare-cost`, five rounds of four boards; the baseline is
   `ced8a240e` with this tree's `package.json` and lock, since the only
   dependency change between them was build tooling). Inertia: the walk
   0.44 against 1.33 G instructions, the deal 0.08 against 0.25 G, three
   times: the tour reads the compiled moves where the hand-written walked
   its own grid, and the sprinkle's `round` view is the compiled least fixed
   point (§ "Built in 2.6" measured it); on 12 seeds a deal's median is at
   most 12 ms (16 by 20) and its slowest 43. Sokoban: the walk 12.30
   against 13.27 G (+8%, its cycles inside the spread), the deal 2.62
   against 3.07 G (+17%): a deal redraws until the search finishes a level,
   so four boards move by luck; timed, the medians are 6 against 6 ms at
   10 by 12, 22 against 20 at 12 by 16 and, on 100 seeds, 86 against 88 at
   16 by 20, where 45 and 44 deals of 100 go over 100 ms. The baseline's
   did too, so the bar does not bind this change; the 16 by 20 deal is the
   search's cost, owned by `pushes` now.
5. **Steps:** Inertia 108 against 108, Sokoban 100 against 100 (its `run`
   said as `runFirst`, `runNext` and `runLast`).
6. No game was born new: § "The gap lists" found none cheap.

`npm run test:hint-sweeps` found that the games whose hint may refuse a
search past its reach (`SEARCH_REACH_GAMES`) are derived for a born game from
the planners named as searching, and `pushes` and `tours` were not among them:
Sokoban had left the searching checks with its code. Both are named now, and
Inertia's hint, which the hand-written never let refuse so, has its ledger
line in `hint-resume.test.ts`.

**Verdict:** the family is moved, both games born from their descriptions;
(1) is missed at 1.13 times, recorded as the owner's choice of § "Read in
3.4", and (2) to (5) hold.

### What the cost will be, and the risk

Removed if both flip: about 4,800 lines. The engine will gain, by the tables
above, 15 capabilities. For the family to pass `docs/descriptions.md`
§ "Judging a family moved onto its description" (1), those 15 must average
under 160 lines each; the two planners are the risk, since Sokoban's search
and Inertia's tour are 853 and about 400 lines of their own and a move of
them into `engine/` is no deletion. Hence § 4.1 judges each planner before
the game that needs it is flipped: where a planner's lines would be moved and
not removed, the game keeps it as a hand-written planner named by the
description (one `hint.planner: { custom: ... }` is a decision for § 3 to
raise with the owner, not one made here), and the figure says so.
