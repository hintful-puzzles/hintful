## Why

The owner, 2026-12-27, on a Fourfold hint: "a difficult to comprehend example ... is there
something we can take from this at a systemic level, to somehow evaluate and improve all
hints?" The sentence was "This region's piece can't touch its own shape at the outlined
squares, so it must take in this square": true, within the limit, past every guard, and it
left the player to find out what the piece would be without the square.

No check asks whether a player can follow a sentence, and most readings of the hints see one
wording of each rung: of 939 wordings, 356 are not the one its rung's pin holds (counted
2026-12-27). The sentence above was one of those.

## What Changes

- Every wording, not every rung, has a board that speaks it, found by a scan, or is listed as
  not reached.
- A cold reader sees what the player sees: the board with its marks, the sentence and the
  help page, and not the technique. It says what would go wrong if the move were not made,
  and where. Its answer is held against the technique; where it differs, or it had to guess,
  the wording is said again.
- The routine is a skill of this repo, so a later session reads a new or reworded hint the
  same way (the owner, 2026-12-27: "creating any tooling (and perhaps a skill?)").
- Where the engine can make a hint of the bad kind impossible to state, it does, and the
  reading is for what is left (the owner: "if there's a way to improve the engine itself to
  make bad hints unexpressable, that's best").
- Every hinting game is read once this way, and a new or reworded sentence is read before it
  ships.

## Capabilities

### Modified Capabilities

- `engine-hints`: each wording is read cold

## Impact

The words a description may state and the compiler that joins them, a script that draws a
step for a reader, a skill, `docs/hints.md`, and the words of the games whose
hints a reader cannot follow. No save or ID changes.
