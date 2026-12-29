# Proposal

## Why

The owner wants a puzzle that carries the idea behind SAT solvers. The first
form of it, Suppose, limited a player's guesses and won only by proof. Played,
it punished guessing, taught one strategy and took control of the board from the
player, which no other game here does (owner, 2026-12-29). The idea worth
keeping is that two clues together can prove a third.

## What Changes

**Lamps** takes the place of Suppose, whose saves and links go with it.

- **The board** is a row of switches and a list of lamps, each wired to one side
  of one to three switches. Any one live wire lights a lamp.
- **Every lamp lit wins**, however the player got there. Switches are set and
  let go of freely, and Check & save compares them with the one answer.
- **Two lamps that want one switch opposite ways combine** into a note of their
  other wires: this game's pencil marks. A note is always true, so no board
  needs backtracking.
- **A lamp that a shorter one covers is hidden**, so notes take little room.
- **Boards are graded by the notes they take**, from none at Easy.

## Capabilities

### New Capabilities

- `lamps`: the game's rules, deal, input, look and hint.

### Modified Capabilities

- `described-fill-game`: a board of lamps, and a mode that grades and answers
  for its boards itself.

## Impact

`src/games/lamps/`, `src/engine/fill/lamps/` in place of `fill/cards/`, their
keys in `src/describe/`, the `lighting` fixture, the help page and icons.
