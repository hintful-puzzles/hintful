## Why

Rikudo was on the owner's list as a game (`next-games` 2.2). It is a path of
numbers through hexagons with some numbers and some links given, and Ascent
already deals that path on that board (`7x7mH`). Only the links are new, a clue
added to Ascent's rules, so the owner chose a modifier of Ascent over a game
(2026-12-24).

## What Changes

- Ascent gains a modifier, **Links**: some pairs of neighboring cells are dealt
  joined, and the path steps between them. A pair with no link says nothing.
- It goes with the Orthogonal, Hex and Classic rulesets, and one line of the menu
  is a Hexagon board with it on. "Rikudo" becomes a search alias of Ascent.
- A hint explains a step that rests on a link.
- A board, ID, save and link of today's Ascent stay as they are.

## Capabilities

### Modified Capabilities

- `ascent`: the modifier, its clue in the ID, its deal, its hint and its look.
- `described-fill-game`: given links on a board numbered along one path.

## Impact

`src/games/ascent/`, `src/engine/fill/sequence/`, `src/describe/fill/`, a
fixture, the help page.
