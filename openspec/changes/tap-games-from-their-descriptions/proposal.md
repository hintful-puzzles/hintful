## Why

Flood and Same Game are the last hand-written games of the moving pieces'
*a tap changes cells* kind, whose first game, Flip, is its description
alone. Their rules, dead-end claims and hint words are described and
compiled already, and the rest of each is its own code, against
`docs/doctrine.md` § "Where the engine is heading: a game is its
description". `describe-the-whole-catalog` takes them next: the position
board has the tap, settings in any order and menu boards by name, and these
are the games that can use them.

## What Changes

- **Flood and Same Game become their descriptions alone**, Flood first, each
  in its own commit. Their directories keep no TypeScript.
- **The position board gains what they need, each as a concept**: a layer of
  colors drawn as flat squares, joined or bounded where neighbors match; a
  count kept on the board (fills made, a score) and said in the status bar,
  with a limit the desc carries; a press that first shows the cells its move
  would take, and makes it on the second; a deal of random values made good
  by the planner's own count, and a deal built backward from the empty
  board; and two planners by name, a look-ahead that scores each move by a
  named measure, and a search for a line that finishes the board whose step
  says what it settled about the other moves.
- **A Flood board that has run out of moves is lost, and takes no more
  fills**, as every other position game that can be lost (Inertia). Today a
  player may fill on past the limit and the board stays lost.
- **BREAKING**: saves of the two games break, as the owner allows for a game
  moved onto its description. Game IDs still load as the same boards.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: what the board counts and its status bar says, a
  press that shows its move first, and the planners a description may name.
- `flood`: a lost board takes no fill. A flip that changes what a game's own
  spec says adds that game's delta with it.

## Impact

`src/engine/position/`, `src/engine/hint/finish-search.ts` and
`rival-judging.ts`, `src/describe/` and its schema, the two games'
directories, specs and help, and the guides for what each flip adds.
