# Proposal

## Why

The owner's direction (2026-12-31) is many more games. Kakuro is among the best
known number puzzles, and came through the screen (`research/technique-check`):
small boards have one answer once their digits are mended, and no technique of
its family reads a sum of a run, so its ladder is its own.

## What Changes

**Kakuro**: fill the white squares with digits 1 to 9. Each run across or down adds
up to the number at its head, and holds no digit twice.

- Boards of one answer, at tiers by the reasoning they take.
- Notes, and a hint that explains each step by the sums that are possible.
- Check & Save and a help page, as every game has.

## Capabilities

### New Capabilities

- `kakuro`: the game's rules, deal, input, look and hint.

### Modified Capabilities

- `described-fill-game`: a deal lays the walls of crossing runs, and redraws an
  answer a value at a time until its board is of the tier.

## Impact

`src/games/kakuro/`, its help page and icons, and `src/engine/fill/deal/`.
