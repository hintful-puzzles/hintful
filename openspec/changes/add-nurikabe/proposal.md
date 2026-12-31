# Proposal

## Why

The owner's direction (2026-12-31) is many more games. Nurikabe came through the
screen (`research/technique-check`): small boards drawn from its rules often have
one answer, and no technique of its family finishes one, so it needs ideas no
game here teaches. It is a well-known puzzle that players look for by name.

## What Changes

**Nurikabe**: shade the sea and leave the islands. Each number is on an island of
its own, of that many squares. The sea is one group and covers no 2×2 block.

- Boards of one answer, at tiers by the reasoning they take.
- A hint that explains each forced square.
- Check & Save, marks, and a help page, as every game has.

## Capabilities

### New Capabilities

- `nurikabe`: the game's rules, deal, input, look and hint.

### Modified Capabilities

- `described-fill-game`: a sample of clumps in a joined ground, mended.

## Impact

`src/games/nurikabe/`, its help page and icons, and the engine's deal, which gains
the sample.
