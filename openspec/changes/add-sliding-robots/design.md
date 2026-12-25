## Context

Nothing is prototyped. What is said of the code was read or inferred on 2026-12-25:
re-check it. The board game's name and art are its publisher's, and neither is used.

## What it can share

- **Inertia's slide**: a move along a ray to where it `halts`, stated in formulas, with
  the arrow keys, a tap's way and a drag (`play.gestures.slide.aim`).
- **The planning games' hint**: a plan of moves with its reason a step.

## What the engine lacks

- Walls between squares on a board of moves, drawn and written in the ID.
- Several pieces to move, one of them picked first. `docs/input.md` § "A target that
  takes one of several values" has the player select before acting.
- A planner that finds the shortest line for several pieces. Inertia's only collects.
  A solver written for speed did 12 moves in 79 ms
  (<https://kevincox.ca/2023/09/02/ricochet-robots-solver/>).

## Questions for the prototype

- **Can a hint say why?** "Robot B stops against A here, so A goes there first" is a
  reason, worked back from the target: the stop needed, and which robot can be it. If
  most steps can only be read off a search, this is not worth building.
- **What makes a board good?** The length of its shortest line, how many robots it needs,
  and that the marked one cannot get there alone.
- **How is a player told how near the shortest they were**, if at all? No best times or
  scores (`docs/doctrine.md`).

## Risks

- A hint that gives the move and no reason.
- Boards too long to hold in the head: the menu is by length, short ones first.
