## Context

The prototype said a clear yes (below), and the game is built: **Backstop**, whose robots
are pucks. What is said of
the code was read or inferred on 2026-12-25: re-check it. The board game's name and art are its publisher's, and neither is used.

## What it can share

Read 2026-12-26. Paths are under `src/engine/position/`.

- **Inertia's slide**: a move along a ray to where it `halts`, stated in formulas, and
  its `aim` gesture (`aim-input.ts`): the arrow keys, a press beside the token, a drag.
- **The squares a move crosses, and its timing**, drawn by `cells-draw.ts` (`lineOf`).
- **`Moves: 3 (min 6)`** in the status bar, printed by `game.ts` where the deal gives a
  `par`. Slide has it, written in its ID.
- **`journeys`' facts** (`planners/journeys.ts`): a shortest line, and what each move is for
  read back off it. Its search is not to share: it holds only where other pieces do
  nothing but block. `mends` plays the compiled move and is the better model of a search.

## What the engine lacks

- **Walls between squares.** The rules can read them now, from a cell layer of 0 to 3 (a
  wall to its right, one below it), which an ID segment can write. Nothing draws them: a
  painter of `cells` fills a square, and Netslide's barriers belong to its network.
- **A piece picked, then sent a way.** `aim` takes the one token the position gives, and
  `carry` must be told the landing square and drops what it held after each move.
- **Several movers, colored and told apart without color.** `mover` is one 0/1 layer drawn
  as one ball.
- **A planner of several pieces that stop each other**, with a move's purpose as its facts:
  the target, a stop, clearing the way, or on its way.
- **A deal** that lays walls, places the pieces, and picks the target from one search.
  `scatter.ts` is the nearest, tied to `journeys`; `numgame`'s `aim.fewest` picks a target.

The commit to imitate is 64fd9e38b (Beadwork): a planner, drawing and input for one game,
with a fixture.

## The prototype, what it says

2026-12-26, in a prototype since removed (`git show 0fc3610b6:research/sliding-robots/`), 50 boards a row, each with a line of the length
asked, one way to do it (order aside), a marked robot that cannot get there alone, and no
robot that walks more than 3 slides to one purpose.

| Board, robots, moves | Deal in ms, median, 95th | Steps at their purpose, 1 slide from it, 2 | Blind play done in 50 moves |
| --- | --- | --- | --- |
| 6x6, 2, 4 | 0, 0 | 100, 66, 34 | 9.5% |
| 8x8, 3, 5 | 1, 6 | 107, 96, 47 | 2.5% |
| 8x8, 3, 6 | 5, 22 | 126, 103, 71 | 0.5% |
| 8x8, 4, 7 | 73, 412 | 170, 118, 62 | 0.2% |
| 10x10, 4, 8 | 488, 2660 | 192, 136, 72 | 0.2% |

- **A hint can say why at every step.** A move is made to reach the target, to stand where
  a later robot stops, to clear the way, or to go on to a square one of those needs. Of
  1,500 steps none was without one, nor of 1,750 on boards dealt with no limit on the walk.
- **The weak reason is "on its way to"**, over half the steps. With walks unlimited they
  run to 7 slides, a maze to trace. So a walk is held to 3, and the hint says what its end
  is for.
- **Hula, Adamczyk and Janota found the same** ("Fast Heuristic for Ricochet Robots", ICAART
  2023): on 94% of a million 16x16 boards the help robots give each other is a tree.
- **A player who wanders is seldom lost, but can be**: after 10 blind moves, 17 of 1,000
  positions had no line within 14 moves and the positions searched. Whether they had one
  at all was not proved. The search there took 1.1 s at worst at 8x8 with 4 robots, and
  3.2 s at 10x10: the hint needs a quicker one, or those boards stay off the menu.
- **One search deals**: it gives the fewest moves to every square, and the target is picked
  from the squares at the length wanted.

## Decisions

- **The robots are one layer**, 0 for none and 1 for the marked one, so a move is a robot's
  square and a neighbor, as Inertia's is, and not one move a robot.
- **What is searched is squares and walls, not the compiled move**, which would be too
  slow: `brings` plays each slide it plans as the compiled move and throws where one
  stops elsewhere. The search is A* by the slides the marked one would need if it could
  stop anywhere. From positions 10 blind moves in, the worst took 24 ms at 8x8 with 3
  pucks, 55 ms with 4, and 300 ms at 10x10 with 4, so every board stays on the menu.
- **A line's slides are put in the order that changes puck least**, so a hint follows one
  puck as far as it can.
- **A sentence says where a puck is bound and no count of slides**, which the hint's step
  counter shows. Where other pucks move first it says "later".
- **The target is a square frame**, whose corners show when a puck stands on it: a ring
  was all but hidden.
- **`aim` gains the picking**, not a new gesture beside it: a press on a robot picks it, and
  it stays picked after it moves, since a robot often goes on. A press elsewhere, an arrow
  or a drag sends the picked one. Enter picks the next robot, so no cursor is needed. The
  marked one is picked at first.
- **Any line that gets there wins**, and the shortest is told as a fact of the board, not a
  score. Nothing is kept of how a player did.
- **The menu is by length**, short first, since size alone says little.
- **Walls are right-angled pairs, no two touching, and stubs on the edge**, about one pair
  to 14 squares, as on the board game's boards.

## For the owner

Built as proposed, with these choices of ours:

- **The name, Backstop**, and pucks for robots. Sliding Robots finds it
  in the catalog's search.
- **A tap on the board sends the picked puck** toward the tap, as Inertia's ball goes. Is
  that handy, or does a missed tap on a puck send another one by surprise?
- **Where a puck would stop is shown only while it is dragged.** Should the picked puck
  always show its four stops, as faint dots? It would spare tracing and give some away.
- **The fewest moves are shown from the start**, `Moves: 0 (min 5)`. The menu names them.
- **The menu** goes from 6x6 with 2 pucks and 3 moves to 10x10 with 4 pucks and 8.

## Risks

- A line from a position the player wandered into was not held to a walk of 3, so its
  hint may trace a longer one.
- Boards too long to hold in the head: the menu is by length, short ones first.
