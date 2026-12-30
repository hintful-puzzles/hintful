## Context

Each of the three could differ because each game wrote it. A sweep would have
made them agree for a day.

## Decisions

- **The status bar takes a list.** `statusParts` returns strings and
  `midend/status-line.ts` joins them, so a separator is not a game's to choose.
  The moves come first since every game has them where it has a target.
- **The help paragraph needs no placeholder.** The renderer reads the
  description's `tiers`, so a new game with the level has it by having the level.
  A page that names the level in its own words is refused, or the copies return.
- **What a level's name promises is checked on dealt boards.** Lamps passed a
  `deduced` to `dealUnreasonable` that left its hint out, so no declaration
  would have caught it. The guard plays the hint.
- **`finishes` and `answers` judge a board without a search.** Lamps' boards are
  all settled by notes, so `load-check.ts` asks them directly.

## Risks

- Two boards a game are dealt. A level whose hint finishes most of its boards,
  and not all, could pass. Lamps' finished every one tried.
