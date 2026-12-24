# Design

## Context

The prototype was `research/plugs/`, in the git log. What it measured, and what fixed ends do to a line, is in
`openspec/changes/next-games/design.md` § "Plugs, the prototype" and § "Fixed
ends".

## Decided

- **Plugs is a ruleset, fixed ends a modifier** (the owner, 2026-12-24). A
  ruleset changes the goal. A fixed end changes which ends move and leaves the
  goal, so it goes with both.
- **Fixed ends are none, some or all, none by default.** "Some" is half the
  ropes, rounded.
- **In Plugs a fixed end is in a socket of its own**: elsewhere the board could
  never be solved.
- **A fixed end does not keep a free rope on the board**, in the ruleset that
  takes ropes out: a tap takes the rope out as any other.
- **Told by shape, never by color alone.** Each rope of Plugs has a symbol, on
  its plugs, in its sockets' holes and in a corner of each socket's plate, where
  a plug in the hole leaves it to be seen. A fixed end is a square, bolted peg.
- **The deal fixes ends before it tangles**, and keeps a board only where the
  search finishes it. Fixed at random after the deal, 2 of 12 boards at 6×6
  with 6 ropes were past the search.
- **What a player has keeps working.** An ID with neither setting is today's
  Knots, with no letter more, and the `ropes` segment of such a board is written
  as it is now.

## Settled while building (2026-12-24)

- **Long lines in Plugs.** The deal steers to about half of the movable ends away
  from home, drawing every other step from the moves that bring one home while
  too many are out. Lines, median (most) of 12 deals: 5 (8) on 4×4 with 3 ropes,
  10 (13) on 6×6 with 6, 13 (16) on 6×8 with 8, 18 (21) on 8×8 with 10, so the
  menu stops at 6×8. The slowest of those deals took 0.9 s.
- **A rope can hide a socket's corner symbol.** It is in two opposite corners,
  which a rope seldom covers both of, and which do not move as ropes do.
- **A setting of three values is a modifier**: a choice may state its `rule` and
  `words`, as a flag that gives a variation does. Only the deal reads it.
- **The sockets are a layer** (`home`), as the fixed ends are (`fixed`): what
  never changes is a layer too, and formulas read both.
- **One search, told its task** (`task.ts`).
- **The hint's word "unhooks" stays.** On the boards looked at, two ropes it was
  said of bent round each other in plain sight.
- **No two ropes crossing is the rope board's to hold**, not `finish`'s: no
  formula reads the tangle. With every rope out it holds of itself.
- **Knots had ten colors for twelve ropes**: the last two took the hint's. Fixed
  first, in its own commit.

## Risks

- **The budget.** With ends fixed, 8 of 160 small boards played on at random took
  the search past 400 positions, all of them within 1,100, so a small board's
  budget is counted in moves laid. Of 288 boards of the menu's sizes and 8×8
  played 8 and 16 moves at random, 11 were past 400, none of them lost.
- **A take-out deal with ends fixed** takes as long as one without, a second or
  two and up to seven on 6×8.
