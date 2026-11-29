## Why

Sixteen, Netslide and Twiddle are the hand-written games whose every move
permutes the board's cells. Their rules, dead-end claims and hint words are
described and compiled already, and the rest of each is its own code,
against `docs/doctrine.md` § "Where the engine is heading: a game is its
description". `describe-the-whole-catalog` takes them next, since the
position board has the tiles, the list and the arranged deal that Fifteen
brought, and these are the games that can use them.

## What Changes

- **Sixteen, Netslide and Twiddle become their descriptions alone**, in that
  order, each in its own commit. Their directories keep no TypeScript.
- **The position board gains what they need, each as a concept**: a line
  slid from an arrow at its end, by a drag or by keys; a start made by a
  number of random moves, and that number as the status bar's target; the
  slide planner and the staged planner, each by name; a board's variations,
  from its settings; a block as a press's target; and the drawing of wires,
  and of pieces that go round an edge or turn.
- **Solve may place the finished board**, as it does in all three today,
  where a line of moves to it is long, slow to plan or not found.
- **BREAKING**: saves of the three games break, as the owner allows for a
  game moved onto its description. Game IDs still load as the same boards.
  The controls stay as they are.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: what a Solve may do, and the gesture that slides a
  line. A flip that changes what a game's own spec says adds that game's
  delta with it.
- `sixteen`: its slide's form, its settings, Solve, and which slides keep a
  hint's step.

## Impact

`src/engine/position/`, `src/engine/hint/slide-planner.ts`,
`src/engine/solve/permutation-planner.ts`, `src/engine/mechanics/wires.ts`
(shared with Net), `src/describe/` and its schema, the three games'
directories, specs and help, and the guides for what each flip adds.
