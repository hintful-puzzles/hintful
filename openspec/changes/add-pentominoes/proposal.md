## Why

The owner asked for it by name (2026-12-25): "Pentominos, with a lot of variants,
including perhaps taking inspiration from The Artisan of Glimmith, which has a great
focus on deduction".

That game divides a grid into regions under more than twenty combinable rules, each
level made by hand. Its hints point at mistakes and not at the next step. What this
collection can add is what it lacks: boards without end, and a hint that says why.

## What Changes

A new game: divide the board into pentominoes, pieces of five squares. Its rulesets,
first to last:

1. **Like shapes apart**: no two pieces of one shape, turned or mirrored, share a side.
   A square with a letter is in a piece of that shape. (The genre is Pentominous, Grant
   Fikes, 2013.)
2. **Each once**: no two pieces are alike.
3. **One of each symbol**: every piece holds each symbol once.

And settings that go with any of them, added after the first version is played: a mark on
a border whose two sides are, or are not, alike in shape; the walls round a square,
counted; only some of the twelve shapes; walls given.

**The first version is ruleset 1 with letters**, 5x5 to 10x10, two tiers.

It is a game of its own and not a ruleset of Palisade, though it is played on Palisade's
walls: the shapes are what the player thinks about, and the owner asked for a game of
many variants.

## Capabilities

### New Capabilities

- `pentominoes`: the game.

### Modified Capabilities

- `described-fill-game` and `description-formulas`, for what design.md § "What the
  engine lacks" names.

## Impact

`src/games/`, `src/engine/fill/`, `src/engine/generate/`, `src/describe/`, a fixture, the
help page and icons. Palisade, Separate and Rectangles do not change.
