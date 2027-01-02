# Proposal

## Why

The owner found Kakuro and Calcudoku play almost alike, and the map showed them
sharing nothing (2027-01-02). It compared only how games are drawn, dealt and
controlled, never what their rules ask of a player. Of the 79 puzzles, seven
shared nothing on it and sixteen shared one thing.

The owner also asked that pressing a puzzle light up what it shares, and
pressing one of those light up the puzzles that share it, so that a player finds
new puzzles by what they like in one they know.

## What Changes

- The map also shows what games' rules have in common: numbers that add up, no
  repeats, pencil marks, everything joined and others, read off each description.
- Pressing a puzzle on the map chooses it and lights what it shares. Pressing it
  again opens it, and its cell turns into a Play button to say so. One press used
  to open it.
- What is pressed is named above the map, each name a button for the next step.
- A puzzle is placed near what it shares in other families too.
- "Pencil notes" goes: it named a hint setting, not the games with pencil marks.
- Kakuro and Calcudoku keep their families: a Kakuro row may repeat a digit, so
  it is no Latin square.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: a puzzle on the map is chosen before it is opened, and the map
  shows what rules have in common.

## Impact

`src/components/catalog-map.ts`, `src/describe/catalog/`, `help/features.md`.
