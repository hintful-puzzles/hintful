# Design

## Context

Split from `one-model-for-moving-pieces` on 2026-11-29, as
`describe-the-whole-catalog/gaps.md` § "Moving pieces" planned. Read at
`672bb8556`: `compile-position.ts` gives a game `PositionRules` (`moves`,
`legal`, `play`, `finished`, `lost`, `deadEnd`, `witnesses`, `callouts`),
and `bornFiles` (`describe/sources.ts`) writes a `fillGame` module for any
description with `catalog:`, so it has to choose by kind.

## The gap lists

**Flip.** Met: the press and the finish, the callout, the words of its
steps, `target-verb` on a square grid, the pair of pieces
(`render/piece.ts`), the win wave. New, by concept:

- a board dealt with a relation, and the relation's two sources (a formula
  of the grid, Crosses; a grown random pattern, Random), by ruleset;
- a deal that plays random moves from the finished board, dealt again
  until it is not finished;
- a planner for moves that commute and undo themselves (GF(2)), which also
  says whether a board has an answer;
- a step chosen by a planner's facts, with the cells its words mark;
- a hex bitmap segment, for a relation and for a layer;
- a painter of a relation's diagram on a piece, and a piece that changes
  by shrinking and growing;
- a text format that shows a relation.

**Fifteen.** Met: the slide and the finish, the dead-end claim (which is
`hasNoSolution`), the callout, the words of its steps, the numbered tile
(`render/numbered-tile.ts`). New, by concept:

- a press on a cell that gives a move's free binder, its other binder
  found by the rules (the gap);
- arrow keys that move the piece next to a `once` cell, with `keysActAt`
  there;
- a random arrangement, two pieces swapped where a claim calls it a dead
  end;
- a separated list of a layer's values, each used once, as a segment;
- animation that follows each piece, by an `arranged` layer's values;
- a hint mark on a piece rather than a cell, filling its face;
- a move count weighed by a formula (the tiles a slide moves);
- a planner that brings pieces home one at a time. Its move depends on the
  position, so `permutation-planner` cannot plan it.

## Goals / Non-Goals

**Goals:** Flip and Fifteen as descriptions alone, no worse to play, and
each capability usable by a later planning game without a change to its
name or vocabulary.

**Non-Goals:** pieces of several cells, a mover, and Slide, which are
`one-model-for-moving-pieces`'s; the other planning games; merging this
board with the fill board. A planning game has a path through positions,
and no answer, ladder or notes.

## Decisions

1. **A state is the compiled `Position`, what the board deals, its size,
   its variations and its count.** A layer is never copied into another
   shape. A layer no move assigns is shared between states, as `play`
   already shares it.
2. **A move is the compiled move, or a line of them for Solve.** A saved
   move is checked by `legal` before it is played, so a bad save is
   refused with one message for every game. A line is played a move at a
   time by the same code, so Solve cannot reach a position the rules do
   not. This changes Fifteen's Solve, which jumps to the finished board and
   counts one move: it would play its planner's line. Its flip says what
   its count then shows, and checks that line's cost on the largest menu
   board.
3. **Gestures are declared for a move, and refused where they do not fit
   its binders.** The compiler checks that a gesture gives every free
   binder, so a move no input can make does not compile. A gesture names
   which binder the pressed cell gives, and the position gives the rest
   (decision 9).
4. **Planners are named and read only `PositionRules` and the description's
   layers and relations.** The GF(2) planner reads a layer of two values and
   a relation, and a test holds its presses to the compiled move. The
   planner gives facts; the description picks the step from them
   (decision 8), and its `steps:` give the words.
5. **The fill board lends its params settings; its ID segments and its
   renderer stay its own.** This is task 1.1's answer, and it is less than
   `gaps.md` expected ("What the fill engine lends"). Nothing is copied.
   Read at `d1bb89727`, by each module's imports within `engine/fill/`,
   followed through and with type-only ones told apart, and by its readers:
   - **`params/` moves to `engine/game-id/settings/`.** None of its modules
     reaches the board or the answer at run time. Each reaches them by type
     alone, through `FillParams` and `FillDeal` in `game-id.ts`.
     `FillParams` (158 references in 33 files, none in a game) splits into
     what any born game's params hold, which moves with the settings, and
     the fill board's own. Outside `params/`, its readers are the fill
     engine, the compiler's `fill/settings.ts` and `fill/under.ts`, and
     `testing/every-answer.ts`.
   - **What moves and what stays of it**, each module read whole at
     `700353d39`, nothing yet typechecked. `flag`, `number`, `choice`,
     `setting`, `bounds`, `tiers` and `under` move. `set` (clue kinds),
     `tally` (a clue at the board) and `blocks` (a partition) stay, since
     only a fill deal can use them. `settings.ts` imports all six kinds, so
     it splits: the kinds that move keep a registry, a refusal and
     `settingOf` of their own, and the fill board's adds its three. Each
     refusal is still called by its name, since the refusal scan reads its
     sentences there. `symmetricOf` (the one reader of `deal.symmetric`)
     and `offKinds` (clue kinds) stay. Of the deal, what moves reads
     `settings` and `square`, and `tiers` takes the types of `tierAliases`
     and `tierFlag`. `tally` is the one field of the params that is the
     fill board's own: `diff` moves, since three of the kinds hold a tier's
     bounds. `sizeWords` (`choice.ts`) and `settingOf` narrow by `kind`
     over the closed union, which a list open to a board's own kinds does
     not allow, so each needs a type guard. Built so in 2.1, with one more
     field that stays: a preset's `tally` (`TallyPreset`). A board's own
     params fields are optional, so a kind needs no type parameter for them.
   - **`segments/` stays.** Most of its modules also reach the board by
     type alone, but the contract itself (`segment.ts`) encodes and decodes
     a board's clues (`Clues`, `clueMax`, the deal's universes). A
     position's segments write layers and relations, on
     `game-id/desc-reader.ts`, which both share already.
   - **The frame, the palette, the tile, `setup.ts` and nearly every layer
     and site stay.** They run the board's or the answer's code, and
     `setup.ts` is built from the clues. `parts-geometry.ts` and
     `parts-bands.ts` reach neither, but draw a board of parts, which no
     planning game has. The position board draws with what is already
     outside `engine/fill/`: `render/pieces/`, `render/piece.ts`,
     `numbered-tile.ts`, `tile-cache.ts`, `hint-mark.ts` and `win-wave.ts`.

   The fill games' tests and snapshots are unchanged by the move.
6. **Two games, in this order.** Flip has no moving piece, so the board is
   built before animation. Fifteen then adds to it. Slide is not used as
   the pilot: its search, its held block and its drawing would shape the
   board before a plain game had tested it.

7. **The finished board is read off `finish`, and stated nowhere else.**
   Where `finish` sets every layer a move assigns, each by one formula
   `forall c in cells: layer(c) = t` whose `t` reads no layer, the module
   exports the finished position. A deal played from it and a planner that
   brings pieces home read it there. The compiler refuses either on a
   description whose `finish` has another shape. Built so in 2.4, as
   `finishedLayers(sp, cl)`: only the layers a move assigns, since a layer
   none assigns (Pegs' holes) is the board's, and the same before and
   after. A formula that sets any other layer, or that a variation adds, is
   another shape. `toggles` reads it too, as the board its presses reach.
8. **A planner gives facts, and the description picks the step.** This is
   task 1.2's answer to decision 4. Each planner declares its facts, by
   name and sort. `hint.say` is a list, and the first entry whose `when`
   holds gives the step. Its formulas read the position the step is shown
   on, the move's binders and the facts, and nothing else. They compile as
   a callout's do. Each entry gives its step's ring, marks and terms, and
   the compiler holds these to what `steps:` declares. The last entry has
   no `when`, so every move has a sentence. The step's name is its rung.
   Built so in 2.4: `say` gives what `step-voice.ts` is told, so the
   typecheck holds it to `StepsById` as well. Only the last entry may lack
   a `when`, as none after one without would be said. A ring or mark must
   be a set of its step's sort, so a ring of sort `tile` (Fifteen's) is
   refused until 4.2 (decision 19). A fact named as the move's
   binder is refused.
   Considered: the planner naming the step, which puts one game's
   sentences in the planner's code.
9. **A binder the position gives is one its own `where` fixes to a single
   cell**: `g in cells where L(g) = v`, where `L` is `arranged: "1"` or
   `v` is `L`'s `once`. The compiler decides this from the description, so
   decision 3's refusal never depends on a board. Built in 3.1, a press
   finds its move in `moves(p)`: the one whose tapped binder is the pressed
   cell. Since the tap and the position give every free binder, there is at
   most one. This replaces a search for the position's cell written apart
   from the rules: it needs no compiled code, is legal by construction, and
   gives a `let` binder its value too. A second move in `gestures` is
   refused, since a tap could not tell the two apart (decision 3).
10. **A side with no bound has no `max`.** Both descriptions give 99 to
    stand for none, and a born game's params would refuse a larger board
    that loads today. The schema already lets `max` be left out, and
    `dead-end-check.ts`'s `worlds` goes to `min + 3` at most with or
    without it. So each flip drops its 99s. Sizes are in a claim's fingerprint
    (`soundness.ts`), so Fifteen's `parity` is checked again with them.
11. **The end-of-line corner is searched, not tabled.** `homing` finds the
    moves that place a line's last two pieces by a breadth-first search of
    where those two and the hole stand, in the 2×3 window they share.
    That states the idea, where upstream's 120-entry table only holds its
    answers. Where two lines are as short, the first in a fixed order of
    directions is taken, so the plan stays the same when asked again. Task
    4.2 compares its steps with the table's on the same boards.

12. **`play:` and `id:` stay one schema block each, for both kinds of
    game.** `boards`, `default` and `hintMarks` mean the same in both, so
    each is stated once. `dependentSchemas` on `position` and `answer` says
    which keys each kind takes. A `oneOf` of two blocks would report the
    wrong block's error. An `id:` writes every layer, relation and table
    once, or the compiler refuses it, so no board starts from a value
    nothing states. Its reader refuses a board where a `once` layer holds
    its value on any number of cells but one, since decision 9 rests on it;
    `list` refuses a repeated value for `arranged`.

13. **A menu's board names its ruleset by its code**, `5x6r`, as a fill
    game's does, so `boards` has one grammar and no form of its own for
    planning games. A relation's sources by ruleset are under `from`, apart
    from `by`, so no choice's name can be read as a key.
14. **A planning game's setting gives a size or a ruleset**, or the
    compiler refuses it, since nothing there reads another. A relation's
    source reads the grid's geometry alone. A size reaches the rules with
    what the board deals.
15. **A planner's move is checked by its shape, and its plan by playing
    it.** `toggles` solves a system and never plays the move, so the compiler
    refuses a move of another shape, and a test finishes dealt boards with
    the compiled moves and compares each plan's length with trying every set
    of presses. The presses are the moves the rules allow, so a cell whose
    set is empty is none, and it does not make an answer one of several.
16. **`positionParts` is `positionGame` without its deal, hint and Solve**,
    so `positionGame` takes only a whole game's module, and a fixture with
    neither is still played.
17. **Acting arrows are the target-verb model's, not this board's.**
    `TargetVerbs.arrows` gives each arrow a target, so the hint still clicks
    its `targets` and the Controls paragraph is still generated. The `Ui`
    then holds no cursor, since one never shown fails
    `cursor-vocabulary.test.ts`. The draft's `arrows: g` has no words for
    that paragraph, so the key is `arrows: { beside: g, does: … }`.
    Fifteen's `controls` becomes `{{controls}}` and what it adds.
    `target-verb.test.ts` walks a cursor, so 4.3, which registers the first
    game with acting arrows, has it compare each arrow with a press at its
    target instead, and adds that to the `engine-input` delta.
18. **What a move adds to the count is `weighs`.** The draft's `counts` is
    already a fill game's key in the same `play:` block (decision 12), for
    another thing.
19. **A board of tiles is drawn by `tiles` alone, and marks nothing but
    tiles.** `look.ts` picks between it and the pair, so neither painter
    asks about the other. A callout's cell is the value that stands there,
    the hole's included, whose outline is drawn in the well. A tile has no
    stripes, so a callout that has them is refused. `hint.say` still takes
    marks of sort `cell` alone: only a planner of an arranged layer can give
    a tile, so 4.2 admits `tiles`' sort there, its ring and outline, with
    `homing`. `list` came forward from 4.2, as no board of tiles loads
    without it. Built so in 4.2: `say`'s formulas still give cells, and the
    engine turns each into the tile that stands there.
20. **`homing` plays each move it plans**, unlike `toggles` (decision 15).
    It takes each move from the rules' own list and throws where the move is
    missing, or does anything but exchange the hole and the piece beside it.
    So no shape of the move's formulas is refused, and the compiler checks
    the layer and the binders. It does not need the hole to finish in a
    corner: each side it finishes is one the hole does not finish on, which
    a test holds for every cell of seven sizes of board. `shunting`'s hole
    finishes first, where Fifteen's is last.

    Compared with the table on 2026-11-29, before it replaced any code:
    the same line, move for move, on 100 boards of each menu size (the
    longest 392 moves, on 5x6) and on 282 boards of eight other sizes from
    2x2 to 7x4, all finished. With the search's directions tried in the
    reverse order, 218 of the 500 menu boards' lines differed, so the
    comparison can fail. The order kept is the table's.
21. **A module exports one `start`**, a scramble or an arrangement, so a
    game with neither does not typecheck. `arrange` shuffles the whole layer
    and then mends it, so each order that can finish is as likely as any
    other. A claim that missed a board nothing finishes would let it be
    dealt. The checker finds Fifteen's and `shunting`'s claims miss none, at
    the sizes it searches. `shunting` is the first fixture with a claim, and
    the checker read the games' descriptions alone: `GAMES=shunting` matched
    nothing and passed. It now reads every description, and fails on a name
    it does not match.

## The drafts

Written at `bac869152`. Only what is new or changed is shown: `help`,
`space`, `position`, `moves`, `finish`, `deadEnds` and `steps` stay as they
are, except that each `sizes` side loses its `max`. The catalog is each
game's `catalog.ts`. The names are the drafts', and the schema's
descriptions will be the record once task 2.3 writes them.

### Flip

```yaml
settings:
  ruleset:
    kind: choice
    gives: ruleset
    choices:
      - name: Crosses
        code: c
        rule: Pressing a square flips it and the squares above, below and to either side.
      - name: Random
        code: r
        rule: >-
          Pressing a square flips it and some of the eight around it, as the
          diagram in the square shows.
id:
  - { bits: flips }
  - { bits: grid, before: "," }
define:
  # The unlit squares no square after c in reading order flips.
  owed(c): >-
    {d in flips(c) where grid(d) = 1 and not (exists e in cells
    where index(e, cells) > index(c, cells): d in flips(e))}
play:
  gestures:
    press: { tap: c, does: flip it and some of its neighbors }
  draw:
    - { pair: grid, first: 1, glyphs: { 0: ".", 1: "#" } }
    - { diagram: flips }
  boards: [3x3, 4x4, 5x5, 3x4r, 4x5r, 5x6r]
  default: 5x5
  noMistakes: >-
    Pressing a square twice undoes it, and the order of presses never
    matters, so no press can be wrong, only unneeded.
  hintMarks:
    ring: the square to press.
    outline: >-
      the unlit squares the press is for: the ones only it can still light,
      no square further on flipping them, or on the last press every unlit
      square left.
    stripes: the other squares that press flips, unlit or lit.
deal:
  start: >-
    a random set of presses applied to the lit board, dealt again until some
    square is unlit
  relations:
    flips:
      by: ruleset
      from:
        Crosses: "{c} + adj4(c)"
        Random:
          grow: "{c}"
          beside: "adj4(d)"
          within: "adj8(c)"
          add: "sum(c in cells of |adj4(c)|)"
          distinct: true
  scramble: { press: 0.5 }
hint:
  planner: { toggles: press, layer: grid, relation: flips }
  say:
    - step: lastPress
      when: "left = 1"
      ring: "{c}"
      marks: { outline: { cell: "{d in cells where grid(d) = 1 and d != c}" } }
    - step: lastChance
      when: "|owed(c)| > 0"
      ring: "{c}"
      marks:
        outline: { cell: "owed(c)" }
        stripes: { cell: "flips(c) - owed(c) - {c}" }
    - step: fromTheAnswer
      ring: "{c}"
      terms: { left: left, only: only }
      relation: oneOf
```

### Fifteen

```yaml
id:
  - { list: value }
play:
  gestures:
    slide:
      tap: t
      does: slide it towards the hole
      arrows:
        beside: g
        does: slide the tile next to the hole in the direction of the arrow
  weighs: { slide: "dist(g, t)" }
  draw:
    - { tiles: value, hole: 0, sort: tile }
  boards: [3x3, 4x4, 4x5, 5x5, 5x6]
  default: 4x4
  noMistakes: >-
    Every arrangement of the tiles is a step on the way to the answer, so no
    move can be wrong, only longer.
  hintMarks:
    ring: >-
      what the step decides: the tile to slide, filled in the hint's color.
deal:
  start: a random arrangement the slides can finish
  arrange: { layer: value, mend: parity, swap: "value(c) != 0" }
hint:
  planner: { homing: slide, layer: value, hole: g, to: t }
  say:
    - step: goalHome
      when: "value(t) = goal and g = home"
      ring: "{t}"
      terms: { goal: goal }
    - step: goalCloser
      when: "value(t) = goal and dist(g, home) < dist(t, home)"
      ring: "{t}"
      terms: { goal: goal }
    - step: goalReposition
      when: "value(t) = goal"
      ring: "{t}"
      terms: { goal: goal }
    - step: tileHome
      when: "value(t) = index(g, cells) + 1 and stays"
      ring: "{t}"
      terms: { goal: goal, tile: "value(t)" }
    - step: outOfWay
      ring: "{t}"
      terms: { goal: goal, tile: "value(t)" }
```

### What each new key means

- **`gives: ruleset`**: each choice is a ruleset that only the deal reads,
  since the desc carries what it dealt. A full ID always writes its code,
  the default's too, and an absent code reads as the default. Today a
  choice the deal alone reads is never written at its default, and only
  one that gives a size may be a ruleset.
- **`bits: X`**: a bitmap in lowercase hex, the first bit highest and the
  last digit's unused bits clear. A layer of two values is a bit a cell,
  set where it is 1. A relation is a bit for each pair of cells, set where
  the second is in the first's set. `before` means what it does in a fill
  segment.
- **`list: L`**: an arranged layer's values in reading order, with commas
  between them. One given twice is refused as repeated.
- **`gestures`, by move**: `tap` names the binder that the pressed cell
  gives, and `does` is the verb's words. With `tap` alone, the keyboard is
  the cursor and the select keys. `arrows` names, as `beside`, a binder the
  position gives, and has its own `does`. There is then no cursor: an arrow makes the move of a press on
  the cell beside that binder's, on the side the arrow points away from,
  so the piece there moves the way the arrow points. `keysActAt` is that
  binder's cell. The controls' words, a hint's gesture and target,
  `keepTrack` (the same move completes the step, any other drops the plan)
  and the ignored secondary button all come from the gestures.
- **`weighs`, by move**: what a move adds to the count, a formula of the
  position before it and its binders; 1 where absent. Each move of a Solve
  adds its own.
- **`pair`**: a layer of two values drawn as the two-state pair, on a
  quiet surface with the cursor and marks at the square's edge. `first` is
  the value its first piece shows, so the second's is the other. A cell
  that changes shrinks its old piece, then grows its new one.
- **`diagram`**: a relation drawn small on each cell's piece, and absent
  while the piece changes. The text format then draws a cell three squares
  by three, with its glyph at each member within a step of it. Without a
  `diagram`, a layer's text is one value a cell.
- **`tiles`**: an arranged layer drawn as raised numbered tiles in a
  recessed well. `hole` is the value that is no piece: it is never
  animated and never lights in the win wave. Each other value is a piece,
  followed from its cell before a move to its cell after it. `sort` names
  the pieces as marks do. A formula gives the cell, and the mark is on the
  piece that stands there and moves with it. A callout's cell is drawn the
  same way.
- **`boards`**: the menu's boards, each with its ruleset's code where that
  is not the default (decision 13).
- **`noMistakes`**: why no move can be a mistake, the game's reason for
  having no `findMistakes` (`notApplicable`), without which it is a draft.
- **`relations`, by relation**: how the deal makes it. One formula of `c`
  gives its set. `by` a setting, `from` gives each choice its own source. `grow`
  starts each cell's set at that formula. It then adds a member `add`
  times, or until none can be added, each a cell `beside` a member `d` of
  the set and `within` its bound. Each time it adds to the pair whose new
  member is in the fewest sets, then to the smallest set, at random among
  equals, so the sets stay even. `distinct` deals again while two cells
  have the same set.
- **`scramble`, by move**: from the finished board (decision 7), each of
  the move's legal moves there, in the order `moves` lists them, is played
  with these odds. This repeats until the board is not finished. Where
  moves commute and undo themselves, even odds make each board they reach
  as likely as any other.
- **`arrange`**: a random arrangement of the layer, dealt again while
  finished. Where claim `mend` holds, two random cells `swap` holds of are
  exchanged. The deal throws if the claim still holds, so a swap that does
  not mend it fails a test and deals no bad board.
- **`toggles: M`**: the GF(2) planner, for a move that flips a layer of
  two values on `relation`'s cells. It takes the fewest presses, in
  reading order. Its facts are `left`, how many presses the position still
  takes, and `only`, whether no other set finishes it. It decides whether
  a board can finish, so it is the game's `hasNoSolution`, and Solve's
  line is its answer. A later game whose press flips a set of cells uses
  it, whatever that set is.
- **`homing: M`**: for an arranged layer on a grid and a move that takes
  the hole at `hole` to the cell `to`. It brings pieces to their places on
  the finished board one at a time, along whichever is shorter of the top
  row and the left column still unfinished, by moves of one cell. Its
  facts are `goal`, the piece being brought home, held until it is home
  while others move aside for it; `home`, its place; and `stays`, whether
  no later move of the plan moves this piece. Solve plays its line.

`hasNoSolution` holds where a dead-end claim does, or where a planner that
decides it says so without a search, since it is asked of every pasted ID.
A game with neither has none, as the contract allows.

### Where each gap goes

| Flip | Key |
| --- | --- |
| a dealt relation and its two sources | `gives: ruleset`, `deal.relations` |
| random moves from the finished board | `deal.scramble`, decision 7 |
| the GF(2) planner, and whether a board has an answer | `toggles` |
| a step chosen by facts, with its marks | `hint.say`, decision 8 |
| a hex bitmap segment | `bits` |
| the diagram, and the piece that changes | `diagram`, `pair` |
| a text format that shows a relation | `diagram` |

| Fifteen | Key |
| --- | --- |
| a press giving one binder, the other found | `tap`, decision 9 |
| arrows at the `once` cell | `arrows`, decision 9 |
| an arrangement mended by a swap | `arrange` |
| a separated list of values | `list` |
| animation by piece | `tiles` |
| a mark on a piece, filling its face | `tiles`' `sort` |
| a weighed count | `weighs` |
| the planner that brings pieces home | `homing`, decision 11 |

The gap lists missed three needs, which have keys above: a ruleset only
the deal reads, the menu by ruleset, and the reason there are no mistakes.
Every formula in the drafts
parses (`describe/expr.ts`'s `parse`, 2026-11-29, a malformed one refused
beside them); none has been compiled.

## What each flip showed

### Flip (2026-11-29, against `02f3c941e`)

- **Lines**: `game-lines` falls by 1,101. The engine's share landed in 2.1
  to 3.2, so 5.1 counts it.
- **The same hint**: the hand-written and the born game gave the same
  squares, rungs, words and marks on 124 boards (863 steps): the 30
  upstream IDs, 15 deals by the old generator on each of six menu boards,
  and four typed by hand, two of which both refuse. Solve, 17 params
  strings, the menu and the Custom fields were the same too. A planted
  wrong stripe failed it. No board in it shows decision 15's change to
  `only`. Dealt boards differ, so the hint-walk snapshots moved.
- **The params corpus has two new rows.** Their encodings are not new: it
  adds one to each number in the params, and a born game's hold `diff`,
  always 0 without tiers and never written.
- **Cost**, `compare-cost --quick --times 12`, one round with no spread: the
  walk's instructions +1.6% and its cycles −4.9%, 44 steps on each side;
  the deal's instructions +12.6%. The slowest deal was 3 ms and is 4 ms.
- **Played**, light and dark between the two rulesets: a tap, a long press,
  the keys, a hint, Solve and undo. On one upstream Crosses board, in light
  and beside the old game, the frames after 50 taps were the same, and those
  after 3 and 12 presses of Hint differed by one pixel. One undo after Solve
  gave back the board before it, pixel for pixel, in both. `play-smoke`
  finished a board in each ruleset by hints. At one device pixel to a CSS
  pixel, a frame caught while pieces change shows faint gray specks on
  discs in both games. They go once it settles, and an unmarked disc had
  none with the GPU off, so they are put down to Chrome's drawing.

### Fifteen (2026-11-29, against `71823108a`)

- **Lines**: `game-lines` falls by 1,037. `permParity` goes too, as no game
  calls it: the parity is the description's claim.
- **The same hint**: the hand-written and the born game gave the same tiles,
  rungs, words and marks on 159 boards (18,177 steps): 15 deals by the old
  generator on each of ten sizes (some small boards repeat) and 16 IDs typed
  by hand, refused ones among them. Text, callouts, nine params strings, the
  menu, the colors and six frames were the same too, a slide of three tiles
  part-way both ways among them (a frame's ops compared as a set). `tileHome` without its `stays` made
  116 boards differ. Dealt boards differ, so the hint-walk snapshots moved.
  The params corpus gains `bump:diff`, as Flip's did.
- **Solve's count** (decision 2) is its line's: on 100 deals of each menu
  board, least, median and most, 11, 35 and 54 on 3x3; 49, 105 and 133 on
  4x4; 107, 163 and 204 on 4x5; 178, 241 and 302 on 5x5; and 255, 325 and
  390 on 5x6. Planning and playing the line took at most 3.3 ms of CPU time
  on 5x6 and 6.8 ms on any board, under vitest. One undo takes it back.
- **The claim** is sound again without the 99s, misses none, and its planted
  defect is unsound.
- **Cost**, `compare-cost --quick --times 12`, one round with no spread,
  taken before the fix to the drawing below: the walk's instructions +49.6% and its cycles +38.7%, 830 steps on each side;
  the deal's instructions +8.1%, and every deal rounds to 0 ms. By reading
  the code, not by a profile, the walk's rise is `homing` listing the legal
  moves and playing each by the compiled rules (decision 20), and searching
  the corner (decision 11). All five boards' walks together take 0.152 G
  cycles, so none is near 100 ms.
- **Played**: the pointer, a touch, each arrow, Enter and Space (which do
  nothing), undo, a hint and Solve, in light or dark. Chrome's own frames of
  a slide of three tiles show them move together and settle. `play-smoke`
  finished a 3x3 by hints.
- **Found by playing**: after Solve, a tile already in its place kept pieces
  of the tiles that had passed over it. The old renderer repainted only the
  cells that change too, so the comparison could not show it. `tiles.ts` now
  paints each tile at rest that a moving one may cross, under it and again
  once settled. Its test failed first, and the board that showed it is clean.
- **Also put right**: the help said the hinted tile is filled, and it is
  ringed. `BORN_GAMES` took a planning game by `produces: position`, which
  Fifteen, Sixteen and Twiddle do not say; it goes by `position:`.

### The two together (5.1)

Against `docs/descriptions.md` § "Judging a family moved onto its
description", from `672bb8556`:

1. **Lines: not met by these two.** They remove 2,177 lines, and
   `src/engine/` and `src/describe/` gain 3,137 net (tests, test support and
   JSON excluded), 1,919 of them in `engine/position/` before the drawing
   fix's last lines. A board's first two games pay for all of it. The other
   thirteen planning games are what it is for. The family's two to one is
   judged when they are done, and is not assumed.
2. **Capabilities, each a concept**: `tap` and `arrows` (a press gives one
   binder, the position the rest), `weighs`, `pair`, `diagram`, `tiles`,
   `bits`, `list`, `gives: ruleset`, a dealt relation's sources, `scramble`,
   `arrange`, `toggles`, `homing`, and `say`. None names a game. `homing`
   and `diagram` have the fewest games in sight that could take them.
3. **What was already built**: Fifteen used the board, the params, the tap,
   `say`, the finished board and Solve as a line, all built for Flip. What
   it added is `arrows`, `weighs`, `list`, `tiles`, `arrange` and `homing`.
4. **Cost**: each is above. No deal or walk of either is over 100 ms.
5. **The hint's steps** are the same on the same boards, in both.
6. **A game born new**: none yet.

## Risks / Trade-offs

- [Two games add more engine than they remove] → each flip records its
  lines as `docs/descriptions.md` § "Judging a family moved onto its
  description" asks, and names the later games each addition is for.
- [Flip's random pattern or Fifteen's corner table is one game's code under
  an engine name] → each is stated without naming its game, in the guide,
  before it is written. One that cannot be is designed again.
- [A general planner is slower than the game's own] → `compare-cost`
  against the commit before each flip. A fast copy of a move is kept only
  as `described-position` allows, measured and held to the compiled move.
- [Game IDs change] → the descs each game's tests hold, and descs dealt
  by the hand-written code before its flip, are read and written back
  unchanged. Dealt boards themselves may change.
