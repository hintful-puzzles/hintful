## Why

The owner asked (2026-12-31) whether the capabilities could replace the home
screen's categories, "Placing objects" among them.

They can. `freedom` and `produces`, which every description states, put 62 of
the 77 cards where their hand-given `family` does (measured 2026-12-31;
`node research/capability-map/map.ts <file.html>` draws both and lists every
game that moves). All seven games of "Placing objects" move: the family names
how a piece looks, and its games are solved as shading or number puzzles are.

## What Changes

**Waiting on the owner's choice (design.md § "The choice").** Then:

- A card's family is computed by the compiler from its description, and
  `catalog.family` goes.
- `produces` becomes a checked list of words. It is free text today, and in
  places loose: Net's says "regions".
- The chips, the search and the quick-switch read the computed family.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: every puzzle belongs to exactly one family, and the home screen
  narrows by it.

## Impact

What a player sees on the home screen: the chips' names, and which chip some
games are under. No save, link or preference names a family, to be checked
again first. `src/engine/contract/catalog.ts`, `src/describe/`,
`src/puzzle/main/`.
