## Why

The owner's idea, and their word to build it as a new ruleset (2026-12-26): "start with a
board drawn regularly, with repetitions, and then remove all duplicates, such that you leave
a connected area with just a single occurrence at most of each shape, but leaving it as a
jagged shape rather than rectangular, so that the board itself becomes a clue."

## What Changes

A new ruleset of Pentominoes, beside the plain game and its modifier Each shape once: the
board is a jagged area, joined, in which each shape is at most once. Its outline is the
first clue, and few letters are shown.

Today's boards, IDs and saves stay as they are.

## Capabilities

### Modified Capabilities

- `pentominoes`: the ruleset, its ID, its deal, its hint and its look.
- `described-fill-game`: a board of borders whose squares off the outline are dealt.

## Impact

`src/games/pentominoes/`, `src/engine/fill/` (the deal, the ID, the walls and the outline's
drawing), a fixture, the help page.
