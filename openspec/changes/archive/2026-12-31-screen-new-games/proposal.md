## Why

The owner's direction (2026-12-31): add many more games, exploring the space of
single-player, turn-based puzzle games without randomness. A new game can be
built in a session, but whether an idea deals boards worth solving was learned
each time from a throwaway prototype (Yajilin's, LITS', in git history under
`research/shade-and-loop` and `research/four-in-each`). That is the cost that
keeps the space from being explored.

## What Changes

**A screen**: from a description that states a game's rules and no techniques,
a report on

- how many small boards have one answer, with every clue shown;
- how many of those finish without a guess, by the techniques it inherits;
- which techniques of its family carry over, and which rules none reads
  (`research/technique-check/inherit.ts` answers this already);
- what the engine lacks for it: what the compiler refuses.

It is calibrated on games whose answers are known, then used on two candidates
of the archived `next-games`: **Nurikabe** and **Kakuro**. What holds up is
filed as a game of its own.

It says that an idea is broken or shallow. It cannot say that one is fun: the
owner's play is what decides that, so few candidates at a time reach them.

## Capabilities

### New Capabilities

None: a research tool, run by hand.

### Modified Capabilities

None.

## Impact

`research/technique-check/`. Nothing a player sees.
