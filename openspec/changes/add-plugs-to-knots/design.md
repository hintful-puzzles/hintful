# Design

## Context

The prototype is `research/plugs/`: `plugs.ts` has its rules, deal and search,
`play.ts` its look and words, and `node research/plugs/build.ts <out.html>`
writes the page. What it measured, and what fixed ends do to a line, is in
`openspec/changes/next-games/design.md` § "Plugs, the prototype" and § "Fixed
ends". Its code is a sketch: port what it does, not how.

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

## To settle while building

- **Long lines in Plugs.** The hint took 11 moves on 4×4 with 4 ropes and 21 on
  6×8 with 8, as nearly every plug starts away from home. Try deals with some
  plugs home from the start, and choose the menu by the lengths measured.
- **A rope can hide a socket's corner symbol.** Seen on 6×8. Try the corner no
  rope covers, or the rope's plugs' symbol alone, on a phone-sized board.
- **Whether a setting of three values is a modifier to the engine**
  (`src/engine/game-id/modifier.ts`'s `modifierItem`), or the engine's modifier is to
  stretch. A planning game's ruleset is a size a choice gives (Slide's `mode`,
  `docs/descriptions.md`), and its modifiers may have no exemplar.
- **Where the sockets live.** They are fixed for a board, so a dealt relation
  and not a layer of the position, if the segment can write one.
- **One search or two.** `clearing` heads for an empty board and the prototype's
  `finishing` for the sockets. They share the queue, the closed set, the cost of
  a covered hole and the ranking by hooks and crossings, and differ in the
  finish, the guess and the taking out of free ropes: one search told its goal
  is the likely shape.
- **The hint's word "unhooks" in Plugs.** The engine counts two ropes hooked
  where one bends against the other, which can look like a plain crossing. Look
  at such steps on the board before keeping the word.

## Risks

- **The budget.** With every end fixed, 3 of 12 Plugs boards at 6×8, tangled at
  random, were past 1,500 positions. The deal throws such boards out; boards
  played on from a deal need the measure Knots' hint had.
