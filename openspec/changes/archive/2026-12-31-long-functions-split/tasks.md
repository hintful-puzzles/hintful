## Next

Nothing. No open questions.

## 1. The splits

- [x] 1.1 List them, longest first, by Biome's measure: lint a copy of the tree
      under a config with a lower `maxLines`, as `new-complexity.ts` does.
      Over 60 on 2026-12-31: 162 in the whole tree, 124 of them production.
- [x] 1.2 Split those with a part that has a name, a directory to a commit:
      the compiler, the planning engine, the shared engine, the fill engine,
      the tools. 82 are left over 60, 56 of them production.
- [x] 1.3 The cap lowered from 80 to 70, and none is above it. Those left
      between 60 and 70 were read: each is a painter's or an input's one pass
      over the board, a flat list of cases, or a factory whose parts are
      already functions, with no part that has a name.

## 2. Close

- [x] 2.1 Compiled modules and dealt boards unchanged, and the cost of a deal.
      The modules are byte for byte what they were. Random play on every game,
      its deals, hints and frames set beside the old tree's, differed in none;
      seven defects planted in the old tree were each seen. Six games' hint and
      deal costs rose by 2.1% at most, on one quick round.
- [x] 2.2 A game of each kind touched played with `npm run play-smoke`: Group,
      Bridges, Keen, Loopy, Star Battle, Sixteen, Ascent, Untangle, Rome, Pearl
      and Sokoban, each solved by its hints with no error.
- [x] 2.3 The hints the replay found failing, in the old tree as in the new,
      mended with a test each: Bridges, Rome, Ascent, Untangle, and two in
      Group. `src/guards/hint-after-play.test.ts` plays every game so.
- [x] 2.4 Ticked in the route's `tasks.md`, and archived
