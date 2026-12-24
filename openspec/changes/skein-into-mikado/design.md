# Design

## Decided (2026-12-24)

- **What a ruleset chooses is a value by the ruleset's name**
  (`src/engine/position/of-ruleset.ts`): how many points a piece runs through,
  the drawing's density, the deal's lengths, the status bar's word. Each was one
  value of a game, and is now one, or one a choice of the ruleset. `deal.starts`
  already chose a start so and reads it through the same function. Knots' rulesets
  choose only what its deal and its goal ask, through a size, so they needed none
  of it.
- **One set of layers, the unused ones 0.** The `sticks` segment keeps the layers
  of the longest piece, and `through` says how many points each ruleset writes.
  The other way, two segments each `on` a ruleset, states the layers and the
  relations twice.
- **Both rulesets read what covers a piece from `meets`.** Mikado's own formula of
  two straight sticks crossing is gone: a pile the segment accepts has no two
  pieces that touch without crossing, so the two agree.
- **Sticks is `""` in the params and Ropes `R`** (`20R`), so every ID, link, save
  and preference of today's Mikado reads and is written as it was.
- **The words say "piece" where they are the game's, and "stick" or "rope" where
  they are about a board**: the status bar and each hint step. A step's noun is a
  marked sort, so each ruleset has its own steps.
- **At most 100 ropes**, as Skein had, by a choice's `bounds.numbers`.

## Found on the way

- A true mark could show its knot and no arrow, where the knot lay too near the
  piece it waits for: 81 of 4,824 covering pairs of sticks, on 41 of 60 dealt
  boards, and 3 of 2,452 of ropes. Such an arrow now runs to the nearest point of
  that piece that leaves room for one.
- The Gate on 5241bb1a1 failed on cost alone: 79.2 minutes over four shards of 15.
  The suite was at 60 to 68 minutes on the green runs before it. A fifth shard,
  and the count is read from the workflow.
