# Design

Taken up on 2026-11-29. `a-position-game-from-its-description` built the
planning games' engine board (`engine/position/`) and moved Flip and Fifteen
onto it. This adds pieces of several cells to that board, with their move
rules and gestures, and Slide is its first game.

Read at `8d0ccc2a5`:

- Slide's `shift` moves a block one square, and a player's move is a line
  of shifts of one block (`slides` in `moves.ts`). The one-axis rule
  restricts `shift`, so the reach, the drag and the keyboard follow from it.
- Slide's search keeps its own copy of the move, 20× as fast as the
  compiled one (`docs/descriptions.md` § "A planning game's position and
  moves"). It has to learn the one-axis rule too, held to the compiled
  shift as it is now.
- Slide's deal puts the key block's first square at (1, 1) and its goal at
  (w - 2, h - 3) (`generator.ts`, stage 2). On a board over 4 tall that
  takes both axes, so the one-axis ruleset needs a layout of its own.

## Context

The arrow game's analysis, recorded at filing (2026-11-21):

- With the leave-at-the-edge rule, moving an arrow out only empties cells.
  An arrow whose path is clear is always safe to move, and moving it never
  makes another harder. So the board is solvable when the "waits on"
  relation is acyclic, and any order consistent with it wins: a topological
  sort.
- The difficulty is finding a clear arrow on a crowded board, which is why
  the game is meant for large boards and needs `zoom-and-pan-the-board`.
- A tap on a blocked arrow is a loss, undone as in Mines and Inertia. That
  is the cost that keeps tapping at random from winning (owner, 2026-11-21).
- The player's mark records the reasoning: arrow A waits on B when B lies on
  A's path to the edge. The hint's sentence is in those terms: "Nothing
  lies on A's path, so A can leave" or "B lies on A's path, so A waits on
  B", with the dependency drawn as the mark the player would make.

## Goals / Non-Goals

**Goals:**

- One model for pieces as sets of cells on a grid, with move rules a
  description picks, written in the engine's vocabulary.
- Slide's one-axis ruleset as the model's first new user, then the arrow
  game; Slide itself moved onto the model.
- A hint for each, in terms of marks the player can make.

**Non-Goals:**

- Moving the other movement games (Sixteen, Fifteen, Netslide, Inertia,
  Sokoban, Ballsort, Twiddle) onto the model: later changes, once two games
  have shaped it.
- Zoom and pan, which are `zoom-and-pan-the-board`'s.

## Decisions

1. **Slide is moved first, and the one-axis ruleset written on the model**,
   so the model meets a game that exists before a new one. Old saves may
   break, as the owner allows for a game moved onto its description (owner,
   2026-11-01 and 2026-11-22). Game IDs still load.
2. **The one-axis rule is a Slide ruleset, not a game** (owner, 2026-11-21):
   a parameter with its own presets. Every params string read today reads
   the same.
3. **A block's axis is its shape's**: the longer side of the rectangle that
   bounds it. A player can see it, and the desc carries nothing new. A block
   whose sides are equal does not move. None is dealt, and one typed by hand
   still loads, so the rule covers it.
4. **A one-axis board needs the rule when its shortest solution is strictly
   shorter with the blocks free.** Freeing blocks only adds moves, so the
   free line is never longer. Such boards are common enough to find by
   dealing again (§ "Measured").
5. **The ruleset's deal has its own layout.** The key block is a bar in the
   exit's row, and no other bar lies along that row, since it could never
   clear it. Of the positions a random layout reaches, the deal starts from
   one furthest from the finish. That idea is Fogleman's (§ "Prior art"),
   credited with the code in 3.2; none of his code or boards is used. Slide
   keeps its own walls, gate, shapes and look. 3.2 chooses the sizes, the
   fill and the shapes, and holds the deal's search to a budget.
6. **The arrow game's generator guarantees an acyclic "waits on" relation.**
   Size is the one difficulty parameter: the hint has no ladder to grade by,
   as each of its steps is the same look along one ray. It deals no arrow
   whose ray meets its own body, so the rules § "Prior art" found agree on
   every dealt board, and a desc typed by hand that holds one is refused.
7. **The dependency mark is the arrow game's note**: drawn between two
   arrows, toggled by the player, and shared with the hint.

## Measured

A throwaway script, 2026-11-29, apart from the game's code. It is a probe of
whether the rule can be dealt for, not a check of the deal: 3.2 measures that
with the game's own search.

- It put bars of two or three squares at random on an open interior with no
  walls, under the layout of decision 5, until the fill given or 400 tries.
  It found every position reachable under the rule (at most 60,000) and took
  one furthest from a finish. It then searched that board with the blocks
  free, keeping at most 150,000 positions. A slide of any length was one
  move, round corners included where the blocks were free. One seed, 7.
- *Needs* counts boards whose free line was strictly shorter, *same* those
  where it was as long. The rest could not be solved, took fewer than three
  moves under the rule, or met a cap. Moves are under the rule, over every
  board of three or more whose reachable positions were under the cap.

| Interior, fill | Deals | Cannot be solved | Under 3 moves | Needs | Same | Capped | Moves: median, 90th, most |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5×6, 0.65 | 600 | 304 | 26 | 128 | 142 | 0 | 6, 10, 18 |
| 6×5, 0.70 | 600 | 497 | 7 | 55 | 41 | 0 | 6, 9, 23 |
| 6×6, 0.65 | 300 | 146 | 5 | 99 | 39 | 11 | 8, 12, 23 |
| 6×6, 0.75 | 300 | 210 | 2 | 52 | 33 | 3 | 8, 16, 22 |

Every run ended within 90 seconds. Wall clock on this machine is no measure
of cost, so 3.2 counts it.

## Slide's draft (task 1.1)

Written at `34f683632`, every module of `src/games/slide/` read whole.
The YAML is what 2.4 and 2.5 built, with `limit`'s form in gap 9. Only what
is new is shown: `help`, `space`,
`position`, `define`, `moves`, `finish` and `steps` stay as they are, the
catalog is `catalog.ts`'s, and each key's schema description becomes its
record once it is built.

```yaml
settings:
  limit:
    kind: number         # with no `gives`, read by the deal alone
id:
  - { pieces: block, main: 1, wall: ground, gate: field }
  - { at: goal, before: "," }
  - { number: par, before: ",", optional: true }
play:
  gestures:
    shift: { hold: a, toward: n }
  draw:
    - { pieces: block, main: 1, wall: ground, gate: field, goal: goal }
deal:
  carve:
    main: "set(c over c in cells where x(c) >= 1 and x(c) <= 2 and y(c) >= 1 and y(c) <= 2)"
    singles: the open interior
    layers: { ground: the wall, field: the gate's two cells, goal: "{cell(w - 2, h - 3)}" }
    limit: limit
hint:
  planner: { journeys: shift, budget: 600000 }
  say:
    - { step: keyOut, when: "block(a) = 1 and left = 0", ring: "piece(a)", marks: { stripes: { block: "lands" } } }
    - { step: keyBlock, when: "block(a) = 1", ring: "piece(a)", terms: { left: left }, marks: { stripes: { block: "lands" } } }
    - { step: movesOn, when: "onward", ring: "piece(a)", marks: { stripes: { block: "lands" } } }
    - { step: makesRoomForKey, when: "block(waits) = 1", ring: "piece(a)", marks: { stripes: { block: "lands" } } }
    - { step: makesRoom, ring: "piece(a)", marks: { outline: { block: "piece(waits)" }, stripes: { block: "lands" } } }
```

`piece(c)` is a definition, the cells whose `block` is `c`'s. The planner's
facts are `left`, the journeys still to make after this one; `lands`, the
cells the piece then covers; `onward`, whether the same piece moves again
before any other needs the room; and `waits`, the first cell, on the board
the step is shown on, of the piece that needs it. `waits` is the moved
piece's own first cell where nothing else needs the room. `say` binds the
hold's cell (`a`) and not `n`, since a journey has no one direction. The first entry whose `when`
holds is said, so their order is `hint.ts`'s.

### The gaps, by concept

Each is a capability another game could adopt.

1. **A journey is a move: `{ hold, to }`**, the piece's first cell and where
   that cell lands. It is legal where a line of the compiled moves of that
   piece alone gets there, and it is played along the first such line a
   breadth-first search finds. A drag and the keyboard give equal moves
   because the route is not in the move. Solve's line is a line of journeys.
   `board.ts` plays only the compiled move today, so it and `sameMove`
   (`hint.ts`) learn this one.
2. **`hold` is a gesture beside `tap`**: press, drag to the nearest place in
   reach and let go, or pick up, walk a cell at a time and put down. The
   hold is in the `Ui`, and a change of state drops it. This is `index.ts`'s
   input and `nearestReachable`. The compiler refuses a `hold` whose other
   binder is not a neighbor of the held cell. Built in 2.2 (`hold.ts`), with
   two differences. It takes no `does`, since nothing reads one: Slide's
   controls are its own words. And a drag always goes to the nearest place,
   where `nearestReachable` gives up once the pointer is far enough past the
   top left of the board.
3. **A piece's journeys in a row count once**, and one that takes it back
   where it began takes that off. `weighs` adds a number a move and cannot
   say this. The state holds where the piece is and where it began. Built in
   2.5 (`board.ts`, `carried`), and with no key, where the draft had
   `counts: journeys`: nothing else moves between them, so such journeys
   could always be made as one, and the planner and the par count them so. A
   game that counted each would show a count its own minimum is not measured
   in.
4. **`pieces`, `at` and `number` are segments.** `pieces` (built in 2.2)
   reads and writes upstream's run-length squares as they are today, so
   today's IDs load.
   `at` is the cell of a `once` layer, as `x,y`. `number: par` is the fewest
   moves the deal found, which the status bar shows beside the count, so no
   other key names it. Built in 2.4: nine dealt boards' IDs, with and
   without the number, started the same positions as Slide's own reader did,
   and the full ones were written back the same.
5. **`pieces` is a way to draw**, third beside the pair and `tiles`:
   `render.ts`'s bevels, joined walls, gate, goal tint, whole-piece flash,
   ring, stripes and outline, with its `textFormat`. `marks` of sort `block`
   take a whole piece. The held piece is drawn where it would land. Built
   in 2.3 (`position/pieces.ts`, its painters in `render/blocks.ts` and its
   colors in `color/materials.ts`). On 2026-11-29 it painted 9 dealt boards (three sizes of
   board, three tile sizes) op for op as Slide's own renderer does, but
   for the border, and wrote the same text. That was at rest, with no
   hint, hold, cursor or flash. The hold was also played in Chrome on
   Slide's boards, on a stand-in not kept: by mouse, by keyboard and by
   touch on a phone 320 pixels wide, in the light scheme. In the dark one
   a piece held in place and a hint's marks were looked at. The flash was
   not seen in the browser. Four things differ from the line above or
   from Slide:
   - The border is the position board's half a tile, where Slide has none,
     and the preferred tile is 48, not 32. A board with no wall has
     nothing else to frame it.
   - `drawRings` centers a ring and keeps it in its cells, which Slide's
     own ring code did not ask for (§ "What the flip was compared with").
   - A mark's sort is the name of the pieces' layer, whatever it is, and
     the mark is a set of cells, since stripes go on the floor.
   - The goal is a cell for the main piece's first cell, so the tint is
     that piece's shape moved there. The compiler asks that it be `once`.
6. **`journeys` is a planner**: a breadth-first search over positions, a
   journey a step, within a budget of positions. Pieces of one shape are
   interchangeable in it, except `main`. A position past the budget is
   refused as it is today, and Solve starts over from the deal, which a line
   cannot say: its move carries `restart`, as today's does. The line last
   found is kept, so a player on it is given the rest of it (`lineFrom`).
   Built in 2.4 (`journey-search.ts`, `journey-plan.ts`). The pieces' layer
   is the hold's and the main piece the `pieces` segment's, so the planner
   names neither. Its `budget` is the game's. The state holds the position
   it was dealt in, which `restart` plays from.
7. **The search takes its steps from the compiled rules.** For each piece,
   alone on the board, the engine asks `legal` for each place it could stand
   and each neighbor, and keeps the answers as a table, one for each shape
   and for `main`. The search then checks only that no other piece is on a
   cell the piece would cover. So no rule is written twice: the gate, the
   one-axis rule and the blocks it holds still all come from the description.
   - This is right only where other pieces do nothing but block, and where
     the main piece alone finishes the board: `finished` is asked of it alone
     too. `engine/testing/journey-rules.ts` compares the search with the
     rules on whole positions: the fewest journeys, and how many positions
     they reach, which a step too many or too few changes. A planted rule
     that reads another piece fails there. It holds on the fixture, and on
     four small boards of every game whose planner is `journeys`
     (`journey-search-games.test.ts`, which failed on such a rule planted in
     Slide's description).
   - The table is kept by shape through a deal, which asks for each step
     once. On 2026-11-29 a whole deal cost less than today's, counted in
     instructions retired, less a run that only loads (a rolldown bundle,
     Node with `--predictable`, one run each, so no spread is known):

     | Board, limit | Deals | Today's | The table's | Ratio |
     | --- | --- | --- | --- | --- |
     | 5×5, none | 20 | 0.175 G | 0.149 G | 0.85 |
     | 6×7, 25 | 4 | 7.68 G | 6.91 G | 0.90 |
     | 6×8, none | 2 | 28.3 G | 21.4 G | 0.76 |
     | 8×6, none | 2 | 45.7 G | 33.4 G | 0.73 |

     The peak memory of the 8×6 run fell from 522 MB to 249 MB. The first
     row's difference is small beside the 0.43 G that loading costs, so only
     the last three rows say much. Slide needs no fast move of its own.
8. **`carve` is a deal**: `generator.ts`'s singles taken away and neighbors
   merged, each kept only while the planner still finishes the board within
   the limit. Where the key block and the exit go is the part that is
   Slide's today. The description states it, as sets of cells read off the
   grid, as 3.2's layout is another choice of it. Built in 2.4
   (`carve.ts`), with the planner's search and budget. On 25 seeds over six
   combinations of size and limit (5×4 to 6×7), it dealt the board Slide's
   generator does, with the same fewest moves, and the search kept as many
   positions from that board. That comparison gave `carved` its cells in
   code, not from a description, and was not kept. 2.5 repeated it on the
   flipped game (§ "What the flip was compared with").
9. **A setting may be read by the deal alone** (`limit`). A number with no
   `gives` is one already, and 2.4 lets a planning game have it where its
   carve reads it. Slide's form of it was built in 2.5 (`settings/number.ts`,
   `position/params.ts`):
   - `none: { letter, words }` lets a number be none, typed as any negative
     number. Such a number needs no `max`, as Slide's limit has none.
   - `brief: true` has a brief ID write it. Slide's IDs always carry their
     limit, and one that did not would open as a board of limit 40.
   - Each side has the range of its own size, and `play.bounds`, a fill
     game's key, takes `area: { max }`. It is the Custom dialog's own area
     bound, so its sentence and the help's stay as they are. Slide's `sizes`
     become its dialog's bounds: 5 to 251, and 4 up.

   Two things the flip changes, as the engine does them for every game:
   - A board's name leaves out a setting at its default, so a limit of 40 is
     no longer named.
   - The default is one of the menu's boards, so it is `6x7m25`, where today
     it is `6x7m40`, which the menu does not offer. A string with no limit
     still reads as 40.

### Where each module goes

| Module | Becomes |
| --- | --- |
| `catalog.ts` | `catalog:` |
| `state.ts` | params: gap 9; desc: gap 4; text format: gap 5; the hold and cursor: gap 2; the status bar: gaps 3 and 4 |
| `moves.ts` | reach and journeys: gap 1; `nearestReachable`: gap 2; the count: gap 3 |
| `index.ts` | input and `gesture`: gap 2; Solve: gap 6; the params form: gap 9; the rest is `positionGame`'s, with `noMistakes` and `hintMarks` from its words here |
| `render.ts` | gap 5 |
| `solver.ts` | gaps 6 and 7 |
| `generator.ts` | gap 8 |
| `hint.ts` | the plan and its facts: gap 6; which step is said: `say` |

`notApplicable.transposeParams` has no key: a drawing with a `gate` is one
whose board cannot be turned, and `positionParts` reads that (`GATED`).

### What the flip was compared with (task 2.5)

On 2026-11-29 a throwaway probe ran the born game beside the hand-written
one on 26 boards: five seeds each of `5x4u`, `5x5u`, `6x5m10` and `6x6m25`,
and three each of `6x7m25` and `6x7u`.

- Every board dealt had the same ID, text and status bar, and the same text
  and status after following the hint and after Solve.
- All 407 hint steps had the same rung, words, move, ring, outline and
  stripes.
- All 390 frames had the same ops in the same order, less the border: at
  rest, the first hint step, held, with the cursor, and one made-up phase of
  the flash, at 24, 32 and 48 pixels. So `drawRings` changes no ring in them.
- The palette, the dark swaps, the menu and how 11 params strings are
  written back were the same. The one difference found was gap 9's name at
  a limit of 40. The default board, the border, the preferred tile size and
  the help's sentence on turning the board were not compared. They differ,
  as gaps 5 and 9 and `GATED` say.

`compare-cost --quick` (three boards, one round, so no spread is known)
counted a hint walk of 154 steps at 1.216 G instructions before and 0.899 G
after (-26%), and the deal at 42.48 G and 34.57 G (-19%).

The comparison missed two defects, which other checks found:

- **The win flash threw in the app.** `pieces.ts` passed `flash.win` on
  without its `flash`, and the probe's made-up flash does not read `this`.
  `play-smoke` found it, as did the `win-flash` and `warm-repaint` guards;
  `pieces.test.ts` now runs the engine's own flash.
- **`hasNoSolution` was always there, and here always false**, so Slide
  seemed to prove what it cannot. A planner now leaves `canFinish` out where
  it only searches, and a game with no such planner and no dead-end claim has
  no `hasNoSolution`.

Played in Chrome: to a win by mouse and by touch on a phone 320 pixels wide,
with a drag round a corner, one put back by mouse, and a touch drag begun
after a long press. By keyboard, a block was held, canceled, and put down.
The whole hint was followed to a win, and the flash was seen in the light
scheme. In the dark scheme, a hint on the phone and the finished board were
looked at, not the cursor or a held block. The Custom dialog and the help
page were looked at. The half-tile border is kept, as every position game
has it.

Slide's directory lost 2,170 lines of TypeScript, tests not counted.

## The Lengthwise ruleset (tasks 3.1 and 3.2)

- **The rule** is a guard on `shift` that reads the size `mode`, which a
  choice gives as Seismic's ruleset is given. It needed nothing new in the
  engine, and the search has it from the compiled move. The two rulesets
  are named "Any direction" and "Lengthwise", as "one way" reads as one
  direction. Every board's name now begins with its ruleset's, as every
  game's with rulesets does.
- **The deal** is `scatter` (`scatter.ts`), with `deal.starts` giving each
  ruleset its own. `journeySearch` gained `furthest`, from the same walk as
  `fewest`.
- **The shapes are Slide's, and not bars alone.** Bars of two and three on
  a 6×6 interior, with the exit in its third row, are a well-known
  commercial game's own layout. So the deal has bent blocks and slabs, the
  exit is two rows from the bottom as Slide's is, and 8×8, whose interior
  is 6×6, is past the bound.

On 2026-11-29 a throwaway probe put pieces down with the deal's own code, 400
times for each size, from one seed, with `###/#..`, `###/##.` and `###/.#.`
beside bars of two and three. *Needs* took at least three moves, and fewer
in any direction. No free search reached its budget of 200,000 positions.

| Board, fill | Needs | Moves: median, 90th, most | Most positions, freed |
| --- | --- | --- | --- |
| 7×7, 0.50 | 22 | 5, 6, 8 | 8,039 |
| 7×7, 0.65 | 5 | 6, 7, 8 | 5,110 |
| 8×7, 0.65 | 7 | 10, 12, 12 | 18,540 |
| 9×7, 0.65 | 10 | 9, 13, 13 | 72,379 |

The fuller boards are harder and rarer, and cheap enough to look for, so the
fill is 0.65. A second probe ran the game's own deal, 12 boards at each of
the 13 sizes that deal, of 42 to 63 squares, sides 6 to 10. For all 156, a
search from the start found the par, and one in any direction found fewer.
The fewest was 5, the deal's least, and the most 19. The slowest deal took
0.6 seconds on a busy machine. 6×6 dealt none in 10,000 tries, so the bound
starts at 42. At 7×7 a limit of 1 or 2 deals none either, and the deal gives
up as any does; a limit of 3 and one of 6 each dealt a board.

**The cost, counted.** On `compare-cost`'s own bundle, 24 seeds a board, the
median of three runs (which differed by 0.1% at most), net of start-up, a
deal retired, in billions of instructions: 7×7 Lengthwise 0.81, 7×8 0.66,
7×9 0.48, 8×7 0.86 and 9×7 1.75 (the menu has the first three, as a menu's
boards are no wider than tall), against 2.51 for `6x7m25`, 1.33 for `6x7u` and 15.66 for `6x8u`.
So each Lengthwise board in the menu costs less than the board the game
opens on. `compare-cost --quick` against f54836f51, on the three boards both
trees have, read the deals 0.4% down and the hint walks 1.6% up, in the same
154 steps: one round, which settles no difference that small. The eight
fingerprinted boards' hint walks are unchanged but for their names.

## The arrow game is Thrums (task 4.1)

Thrums are the ends of thread left on a loom. A piece is a thread stitched
into cloth, with a needle at its head, and pulling it draws it out over the
edge. The genre gives the mechanic alone. The theme, the look, the boards and
the marks are this game's own: no thin arrows on a plain ground, no
picture-shaped boards, no hearts and no levels.

**The name**, searched on 2026-11-29, on the web and not for trademarks. Two
searches for Thrums (one extended, over the stores by name) found no game or
app. Turned down: Selvage (a game on itch.io has the name), Drawnwork (a
puzzle game there is "Drawn Work"), Unweave ("Unweave Puzzle" on the App
Store), Unpick (none found, but among many apps about pulling threads) and
Hemstitch (none found, but near "stitch.").

### What was decided, and why

1. **A false mark is allowed.** Refusing one would tell the player whether a
   thread is on another's way out, which is the whole of the puzzle. Check &
   Save says so when asked, as it does for any game's marks.
2. **A mark is made by a drag, or by two presses of the right button.** A
   drag is the quick way, and cannot reach a thread off the screen of a
   zoomed board, since two fingers cancel it. The thread picked by a right
   press stays picked while the board is panned. So a pull is made on the
   release, as a press may begin a drag.
3. **Every waiting thread has a knot, and lines are drawn for one thread at
   a time.** Lines for every mark would cross the whole of a large board.
   The knot says which threads need no second look, which is what a player
   scans for.
4. **A thread on its own way out is refused in a typed desc**, and so is a
   circle of threads. This settles decision 6's open rule: no board that
   loads holds a thread its own body could block, so no rule for it is
   needed. A circle can never be emptied, and checking for one is a pass over
   the threads, as cheap as reading them.
5. **A snag is a position, so Undo takes it back, and the count of snags is
   the `Ui`'s**, as Mines and Inertia keep their deaths.
6. **The hint goes on from the player's marks.** A clear thread is always
   there to pull, so a hint that only pulled one would never show what a mark
   is for.

### Its draft

Only the rules are drafted, and nothing here has been compiled. The
keys for the gaps are named in the task that builds each.

```yaml
game: thrums
produces: position
sizes: { w: { min: 5 }, h: { min: 5 } }   # 4.3 measures the bounds
space: { grid: { w: "w", h: "h" }, units: [] }
position:
  thread: { domain: "range(0, w * h)" }   # its number, 0 where there is none
  way: { domain: "{0, 1, 2, 3, 4}" }      # 1 up, 2 down, 3 left, 4 right, as `step` has them
  needle: { domain: "{0, 1}" }            # 1 on a thread's last square
  snag: { domain: "{0, 1}" }              # 1 on the needle of the thread snagged
freedom: { kind: transition }
define:
  # c is on the way out of the thread whose needle is on a.
  out(a, c): >-
    (way(a) = 1 and x(c) = x(a) and y(c) < y(a))
    or (way(a) = 2 and x(c) = x(a) and y(c) > y(a))
    or (way(a) = 3 and y(c) = y(a) and x(c) < x(a))
    or (way(a) = 4 and y(c) = y(a) and x(c) > x(a))
  clear(a): "forall c in cells where out(a, c): thread(c) = 0"
moves:
  pull:
    for: "a in cells where needle(a) = 1"
    when: "clear(a)"
    set:
      - { for: "c in cells where thread(c) = thread(a)", thread: "0", way: "0", needle: "0" }
  catch:
    for: "a in cells where needle(a) = 1"
    when: "not clear(a)"
    set:
      - { for: "c = a", snag: "1" }
finish: ["forall c in cells: thread(c) = 0"]
lose: ["exists c in cells: snag(c) = 1"]
```

`out` is stated by coordinates because `ray(c, n)` needs a neighbor, and a
needle at the edge that points off the cloth has none. `way` follows a
thread's squares to its needle, so `needle` is a layer: a needle may point at
another thread's square, and `way` alone would join the two.

### The gaps, by concept

1. **Paths** (4.2): a segment that reads and writes `way` and `needle`,
   numbers the threads, and refuses what is no path. A path's cells are kept
   in order by `way`, which is what drawing it leave needs. Built in 4.2
   (`paths.ts`), as `{ paths, way, head }`, on the `departing` fixture. A
   path on its own way out, and a circle of them, are refused since 4.3
   (§ "The deal of paths").
2. **One gesture for two moves** (4.2): a press anywhere on a thread gives
   its needle, and the move made is whichever is legal, `pull` or `catch`.
   Built in 4.2 as a tap's `otherwise`. That a press anywhere on a path
   gives its head has no key: the compiler reads it from the binder, which
   each of the moves must bind to a head. A press acts at once, as every tap
   does. Acting on the release, for 4.4's drag, is gap 5's.
3. **A piece that leaves**: the move ends with the whole piece gone, and its
   drawing follows its cells out, over the edge. The first half was built in
   4.2: on a board of paths every move is checked as it is played
   (`leavesWhole`), so a move that breaks this throws. The drawing was built
   in 4.2a (`path-draw.ts`) and is a `draw` of `paths`, whose way and head
   are the ID's, so `draw` names the one layer. A path is on its way where
   only one of the two positions holds its number, so an undo, and every
   path of a Solve, need no case of their own. `paintPath` is the one
   painter, at rest and on the way, and is what 4.4 dresses. The fixture's
   frames were looked at in Chrome at 48 and 14 pixels a cell, in the light
   scheme alone; a turn in a head's cell hid half the head, so a head now
   starts past it. A snag is not
   drawn yet: nothing on the board shows which path lost it, which is 4.4's.
4. **A count of losses kept in the `Ui`** (4.2), and saved with it. Built in
   4.2 (`loss-count.ts`), and named by `play.losses`, which a game with a
   `lose` must have. It counts where the move is made, for a tap and a hold
   alike. Mines takes its codec, with the same bytes in its saves. Inertia
   keeps its count out of its saves, so it would change what a save holds,
   and its slide's animation reads the same fields.
5. **Marks between two pieces** (4.4): kept in the state beside the position
   and changed by moves of their own, which are not counted, with the drag,
   the two presses, and the mistakes. The relation a mark claims is the
   definition that `deal.lay` names as `out`, compiled as a view, which Check
   and the hint read too. The refusal of a circle does not (§ "The deal of
   paths"). Read in the code on 2026-11-29, before any of it was built:
   - `registerGame` refuses a game with both `findMistakes` and
     `hasNoSolution`, so that there is one way to say a board has no
     solution. A game with marks has the first, so it leaves the second out
     and answers through `solve`, which is `leavingLine` (gap 6) and at load
     is asked of the start. A game of paths with no marks keeps
     `hasNoSolution`.
   - Through `solve`, `answerVerdict` refuses such a board with
     `DESC_CONTRADICTORY`, whose words are about clues. A board of paths has
     none, and `moving-pieces` has it refused as a puzzle with no solution.
     So the words for it are 4.4b's to settle. Settled: a game with no
     tiers is refused with `DESC_NO_SOLUTION`. It changes no shipped game's
     words: on 2026-11-29 the only untiered game whose own source named
     `NO_SOLUTION` was Untangle, which has no mistake check.
   - `clearMistakes` is required with `findMistakes`, and takes the false
     marks off. The midend itself refuses a hint while there is a mistake.
   - Built in 4.4b: `play.waits`, with no name for the relation, since
     the compiler emits `deal.lay`'s as `wayOut` for the deal and Check both.
     A mark is a pair of path numbers, which a path keeps while it is on the
     board, and is itself the move that toggles it, so `clearMistakes` gives
     the mistakes back. A lost board refuses it.
   - The right button gains a meaning, so a game with marks leaves
     `ignoresSecondaryButton` out, and a touch hold is a right press.
   - The path a right press picks is kept in the `Ui` until the second press,
     and any change to the board clears it (`docs/input.md` § "A move picked
     in parts"). The drag is an arm of the engine's own, and a release on the
     path it began on is the click (§ "A drag game declares its click half").
   - Built in 4.4b2 (`wait-input.ts`). `play.waits` is now the word for a
     path, as the engine writes the marks' part of the controls. A drag that
     left its path and came back is no click, which the line above does not
     say: a player who thinks better of a mark would pull, and may lose the
     board. A right drag marks too, as a touch held before it moves is one.
     The `Ui` holds `picked` and `pressed`, the paths 4.4b3 draws lines for.
     It holds no path under the pointer, which the spec draws nothing for.
     No refusal of `arrows` is needed: they need a layer that gives a cell,
     and beside laid paths every layer is blank. It was not played in a
     browser, as no game has marks yet; 4.4 plays it.
   - Built in 4.4b3 (`path-draw.ts`). A line is the engine's `drawMoveArrow`,
     from the waiting path's head to the nearest cell of the other. It is not
     drawn by the way out, which would show whether the mark is so (decision
     1). Each tile's key names the lines across it, as Pegs' does. A hint's
     line is an outline of the kind `WAIT` (`waits.ts`), which 4.4d's words
     name, so the app colors it as it does any reference. A path picked or
     dragged from is drawn in `HELD`, as with no marks yet a right press
     showed nothing. Frames of the fixture were looked at as SVG, at 48 and
     14 pixels a cell in the light scheme: knots, also where a path turns in
     its head's cell, and the lines of a picked path, the cursor, a mistake
     and a hint. The dark scheme and the app's canvas are 4.4's.
6. **A planner that follows a relation to a piece with none** (4.4). The deal
   of paths on which that relation has no circle was built in 4.3. Solve's
   line is `leavingLine`, built in 4.4c in `positionParts`, so it is there
   with no planner and wins over one. The midend never asks for it on a lost
   board. The planner is built in 4.4d (`wait-plan.ts`), as `{ follows: M }`:
   - It starts from the first mark's second path. Every mark it makes is a
     link of the chain it is on, so whichever mark is first when it is asked
     again, it goes on along the same one. Where a player's mark is not of
     the nearest path, the chain still goes by the nearest.
   - `say` binds nothing of the move, as a mark has no binders. The facts
     `head` and `on` say what both kinds of move are of.
   - A step outlines its mark as the sort `wait`, given as cells. The engine
     makes the pair, as the formulas have no sort of pairs.
   - A hint's mark is played as a drag, which is right whatever path is
     picked, where two clicks would not be. So such a hint has a `gesture`
     and no `targets`.
   - A lost board is refused with `GAME_OVER`, which says to undo. Thrums
     needs no words of its own for it.
   - It was tested by its own gestures, and no hint was looked at in a
     browser, as no game has this planner yet; 4.4 plays it.
7. **A status bar that counts the pieces left** (4.4a), in place of the
   moves. Built as `play.left`, the paths' name, which is refused where the
   ID writes no paths. The count is of heads, as `leavingLine`'s is
   (`pathsLeft`).

### The deal of paths (task 4.3)

- **The refusal asks the rules, and no relation.** `leavingLine`
  (`paths.ts`) makes every legal move that takes a path off until the board
  is finished or none is left. That covers a path on its own way out and a
  circle alike, and cannot differ from the moves. It is the game's
  `hasNoSolution`, so such an ID is refused as a puzzle with no solution,
  not as a malformed one. It is asked of the board as dealt. It is right only where a path that has left
  never blocks another, which the compiler cannot tell.
- **The deal reads the relation**, since it asks about every place a path
  could go. `deal.lay` (`path-deal.ts`) names the definition of the way out
  that the moves' guards use, so nothing is stated twice. It reads each way
  out once, from a board with that head alone, and throws where
  `leavingLine` cannot empty what it laid.
- **How it lays them.** Heads are tried in a random order, each pointing the
  ways in a random order. A path may not cover its own way out, nor the way
  out of any path it waits on, at however many removes: either would close a
  circle. It grows from its head at random, to a random length up to
  `longest`. At the end each path takes what empty cells it can at its tail.
  No path is laid in the order it will leave, so one may wait on paths laid
  before it and after it. No code was taken from the games in § "Prior art".
- **A layer no desc writes is `{ blank: crash }`** in the `id`, as Thrums'
  desc does not write `snag`. The fixture's descs lost their bitmap.

**Measured** on 2026-11-29 by a throwaway test of `layPaths` alone, with the
way out written by hand: 40 boards a row, 10 from 20×26 up, from one set of
seeds, at a `longest` of 9. Lengths of 4, 6 and 14 were run too. *Rounds* is
how many times every clear path is taken off at once before the board is
empty. All but the least covered are medians.

| Board | Covered: least, median | Clear at the start | Paths | Rounds |
| --- | --- | --- | --- | --- |
| 5×5 | 0.88, 0.96 | 0.40 | 6 | 3 |
| 6×8 | 0.92, 0.98 | 0.27 | 11 | 6 |
| 8×10 | 0.94, 0.97 | 0.21 | 19 | 10 |
| 12×16 | 0.95, 0.97 | 0.17 | 44 | 18 |
| 20×26 | 0.97, 0.98 | 0.11 | 119 | 47 |
| 30×40 | 0.96, 0.97 | 0.09 | 274 | 103 |

No board of any length was stuck. At every length, the rules too emptied each
of the three boards a row they were asked about. Paths averaged 3 to 5 cells. So there is no least
cover and no most clear, and nothing is dealt again. Of the boards of 6×8
and up, the most clear at the start was 0.71 of one 6×8's paths, at a length
of 14; at 9 it was 0.60. goarrows' bound of a half would refuse some of the
small boards. If one plays as too easy in 4.4, a bound goes here. The
slowest row took 75 ms a board on a busy machine, the test's own checks
included. 4.4 counts the cost of the game's own deal and load, and chooses
`longest`, the sizes and their bounds. The fixture's deal was tested up to
12×10, and no laid board has been looked at yet.

### The game (task 4.4)

- **The look is `stitched` and `lost`, two keys of a `draw` of paths.** Both
  arts are in `path-art.ts`, and `path-draw.ts` draws where each path is and
  what is marked on it. A thread is stitched at rest and whole on its way,
  since a pulled thread is no longer in the cloth. Its color is by its number
  from `REGION_LINES`, a quiet set with no red, so it means nothing and takes
  no mark's color. The weave is left out below 36 pixels a cell: at 19 it was
  noise between the needles.
- **A hint says what is forced.** A thread with a clear way out *cannot* snag,
  and a blocked one *must* wait. So Thrums needs no exemption from the rule
  that a hint says a necessity.
- **`longest` is 9**, as measured in 4.3, and there is no bound on how many
  threads are clear at the start. Nobody has judged how hard a board plays.
- **Boards have at most 1,200 squares.** On 2026-11-29, on a busy machine,
  five boards a size took at most: 20×26, 23 ms to deal, and 6 ms to load and
  solve; 30×40, 159 and 53 ms. A hint's plan took at most 3 ms.
- **Played in Chrome**, with a mouse: a mark by drag and by two right presses,
  a pull, a snag and its undo (the count stays), a false mark found by Check,
  and on a zoomed 20×26, a mark with a pan between its two presses. With the
  keyboard: a mark, in the dark scheme, and a pull. A chained hint was
  followed to its pull. By touch, in a phone's window: a mark by two holds and
  by a drag, a pull, and a pinch, which zooms and makes no move. A 30×40 was
  looked at in the dark scheme, and a 20×26 in the light.

## Prior art

Searched 2026-11-29 by a subagent. *Read* means it read the source or the
paper's text. *Seen* means it had only a page's summary or a search
extract, to be read before anything rests on it. It played no apps. What is
taken is credited in the code, `CREDITS.md` and About.

**Licenses.** Only ideas may come from
[snek](https://defnull.de/snek/snek.js) (AGPL-3.0-or-later),
[ArrowEscape](https://github.com/sidhant947/ArrowEscape) (GPL-3.0) and
[Ludii](https://github.com/Ludeme/Ludii) (CC BY-NC-ND): their code is
neither copied nor ported. [goarrows](https://github.com/sergev/goarrows),
[Fogleman's `rush`](https://github.com/fogleman/rush) and PuzzleScript are
MIT. No license was found for Fogleman's database, so it is not used.

**Arrows.**
- Read: goarrows' solver notes that a clear ray stays clear, so any greedy
  order works, and runs on a work-list; its generator refuses a board with
  over half its heads clear at the start. snek places arrows in the order
  they will leave, and ArrowEscape in the reverse order.
- Read: they disagree on self-blocking. snek and goarrows count an arrow's
  own body as a blocker; ArrowEscape's solver does not (its play code was
  not checked). All three keep the main tail growth off the arrow's own ray.
- Reasoned, not found: an arrow's own body could block only where it still
  lies when the head arrives. Any of these rules depends on that arrow
  alone, so any order still works, but one that can never leave makes the
  board unsolvable, however acyclic "waits on" is. Dealing none whose ray
  meets its own body makes the rules agree on dealt boards; a desc typed by
  hand may still hold one, so the rule is stated all the same.
- Nothing was found on complexity (one search), or on how commercial apps
  behave.
- **Names** (from store results, not a trademark search): avoid Snek,
  goarrows, and "Arrow" or "Arrows" with Out, Escape, Exit, Go, Flow, Jam,
  Maze, Tap, Puzzle, Logic or Game. A chosen name is searched again.

**One axis.**
- Seen: [Fogleman](https://www.michaelfogleman.com/rush/) keeps one board
  for each set of mutually reachable positions, the furthest from a goal,
  where taking any piece away changes the solution. The largest set
  (541,934 positions) needs only 15 moves, so size is not difficulty.
- Read: his generator anneals, then searches for the hardest reachable
  position.
- Seen: Rush Hour is PSPACE-complete, even with cars of size 2
  ([Tromp and Cilibrasi](https://ar5iv.labs.arxiv.org/html/cs/0502068)).
- No one was found who tells boards that need the rule from boards that do
  not (one targeted search, so not proof). Reasoned: on one board, with one
  goal and one way of counting moves, freeing the blocks only adds moves, so
  the free shortest line is never longer. A test is to solve the board both
  ways and ask that the free one be strictly shorter. Equal lengths do not
  show that the solutions are the same.

**Engines.**
- Seen: PuzzleScript moves each object apart, so a body of several cells
  can split, and its own documentation calls code that uses the `rigid` fix
  "messy/hacky". Read: Ludii makes a large piece an anchor, a walk and an
  orientation. No vocabulary was found for a piece leaving the board
  gradually.
- Taken from this: a move is of the whole piece or not at all, and leaving
  is the outcome of the whole move, so the animation cannot change what is
  legal. An arrow keeps its cells in order, since following changes its
  shape.

## Risks / Trade-offs

- A model generalized from Slide alone guesses its generality; the arrow
  game is the second user that reshapes it (`docs/doctrine.md`).
- Snake movement and paths as pieces stretch the drawing layer; the
  open question about the engine drawing a game's art
  (`docs/doctrine.md`) is met here first.
