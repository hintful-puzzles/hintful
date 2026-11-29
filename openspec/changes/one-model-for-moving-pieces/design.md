# Design

A draft (no `tasks.md`), re-planned 2026-11-29, and ready to start:
`a-position-game-from-its-description` is archived. It built the planning
games' engine board (`engine/position/`) and moved Flip and Fifteen onto
it; this one adds pieces of several cells and their move rules to that
board, as a pieces layer and gestures, with Slide as the first game.
Writing `tasks.md` from this plan is how a session takes it up.

Read at `672bb8556`, for that session:

- Slide's `shift` moves a block one square, and a player's move is a line
  of shifts of one block (`slides` in `moves.ts`). The one-axis rule
  restricts `shift`, so the reach, the drag and the keyboard follow from it.
- Slide's search keeps its own copy of the move, 20× as fast as the
  compiled one (`docs/descriptions.md` § "A planning game's position and
  moves"). It has to learn the one-axis rule too, held to the compiled
  shift as it is now.
- Slide's generator merges neighbors in any direction, so its blocks take
  any shape. A block as long as it is wide has no length to move along, so
  where a block's axis comes from has to be settled before the ruleset's
  deal, and the desc may have to carry it.

## Context

The arrow game's analysis, recorded at filing (2026-11-21):

- With the leave-at-the-edge rule, moving an arrow out only empties cells.
  An arrow whose path is clear is always safe to move, and moving it never
  makes another harder. So the board is solvable when the "waits on"
  relation is acyclic, and any order consistent with it wins: a topological
  sort.
- The difficulty is finding a clear arrow on a crowded board, which is why
  the game is meant for large boards and needs `zoom-and-pan-the-board`.
- A tap on a blocked arrow is a loss, undone as in Mines and Inertia. That
  is the cost that keeps tapping at random from winning (owner, 2026-11-21).
- The player's mark records the reasoning: arrow A waits on B when B lies on
  A's path to the edge. The hint's sentence is in those terms: "Nothing
  lies on A's path, so A can leave" or "B lies on A's path, so A waits on
  B", with the dependency drawn as the mark the player would make.

## Goals / Non-Goals

**Goals:**

- One model for pieces as sets of cells on a grid, with move rules a
  description picks, written in the engine's vocabulary.
- Slide's one-axis ruleset as the model's first new user, then the arrow
  game; Slide itself moved onto the model.
- A hint for each, in terms of marks the player can make.

**Non-Goals:**

- Moving the other movement games (Sixteen, Fifteen, Netslide, Inertia,
  Sokoban, Ballsort, Twiddle) onto the model: later changes, once two games
  have shaped it.
- Zoom and pan, which are `zoom-and-pan-the-board`'s.

## Decisions

- **The one-axis rule is a Slide ruleset, not a game** (owner, 2026-11-21):
  a parameter with its own presets. Its generator must deal boards that need
  the constraint, not Slide boards that happen to obey it; the tier gate
  says which.
- **Slide is moved first, and the one-axis ruleset written on the model**,
  so the model meets a game that exists before a new one.
- **The arrow game's generator guarantees an acyclic "waits on" relation**
  and grades difficulty by what the hint's ladder needs; size is the main
  difficulty parameter.
- **The dependency mark is the game's note**: drawn between two arrows,
  toggled by the player, and shared with the hint.

## Open, for the session that takes this up

- What § "Prior art" leaves to decide: whether an arrow's own body blocks
  it, and what "needs the one-axis rule" means for a dealt board.
- How a dependency mark is made with touch, mouse and keyboard, and drawn
  on a large board without clutter: player-visible, so the session brings
  options to the owner where it is unsure.
- The arrow game's name, which must not be an existing app's.

## Prior art

Searched 2026-11-29 by a subagent. *Read* means it read the source or the
paper's text. *Seen* means it had only a page's summary or a search
extract, to be read before anything rests on it. It played no apps. What is
taken is credited in the code, `CREDITS.md` and About.

**Licenses.** Only ideas may come from
[snek](https://defnull.de/snek/snek.js) (AGPL-3.0-or-later),
[ArrowEscape](https://github.com/sidhant947/ArrowEscape) (GPL-3.0) and
[Ludii](https://github.com/Ludeme/Ludii) (CC BY-NC-ND): their code is
neither copied nor ported. [goarrows](https://github.com/sergev/goarrows),
[Fogleman's `rush`](https://github.com/fogleman/rush) and PuzzleScript are
MIT. No license was found for Fogleman's database, so it is not used.

**Arrows.**
- Read: goarrows' solver notes that a clear ray stays clear, so any greedy
  order works, and runs on a work-list; its generator refuses a board with
  over half its heads clear at the start. snek places arrows in the order
  they will leave, and ArrowEscape in the reverse order.
- Read: they disagree on self-blocking. snek and goarrows count an arrow's
  own body as a blocker; ArrowEscape's solver does not (its play code was
  not checked). All three keep the main tail growth off the arrow's own ray.
- Reasoned, not found: an arrow's own body could block only where it still
  lies when the head arrives. Any of these rules depends on that arrow
  alone, so any order still works, but one that can never leave makes the
  board unsolvable, however acyclic "waits on" is. Dealing none whose ray
  meets its own body makes the rules agree on dealt boards; a desc typed by
  hand may still hold one, so the rule is stated all the same.
- Nothing was found on complexity (one search), or on how commercial apps
  behave.
- **Names** (from store results, not a trademark search): avoid Snek,
  goarrows, and "Arrow" or "Arrows" with Out, Escape, Exit, Go, Flow, Jam,
  Maze, Tap, Puzzle, Logic or Game. A chosen name is searched again.

**One axis.**
- Seen: [Fogleman](https://www.michaelfogleman.com/rush/) keeps one board
  for each set of mutually reachable positions, the furthest from a goal,
  where taking any piece away changes the solution. The largest set
  (541,934 positions) needs only 15 moves, so size is not difficulty.
- Read: his generator anneals, then searches for the hardest reachable
  position.
- Seen: Rush Hour is PSPACE-complete, even with cars of size 2
  ([Tromp and Cilibrasi](https://ar5iv.labs.arxiv.org/html/cs/0502068)).
- No one was found who tells boards that need the rule from boards that do
  not (one targeted search, so not proof). Reasoned: on one board, with one
  goal and one way of counting moves, freeing the blocks only adds moves, so
  the free shortest line is never longer. A test is to solve the board both
  ways and ask that the free one be strictly shorter. Equal lengths do not
  show that the solutions are the same.

**Engines.**
- Seen: PuzzleScript moves each object apart, so a body of several cells
  can split, and its own documentation calls code that uses the `rigid` fix
  "messy/hacky". Read: Ludii makes a large piece an anchor, a walk and an
  orientation. No vocabulary was found for a piece leaving the board
  gradually.
- Taken from this: a move is of the whole piece or not at all, and leaving
  is the outcome of the whole move, so the animation cannot change what is
  legal. An arrow keeps its cells in order, since following changes its
  shape.

## Risks / Trade-offs

- A model generalized from Slide alone guesses its generality; the arrow
  game is the second user that reshapes it (`docs/doctrine.md`).
- Snake movement and paths as pieces stretch the drawing layer; the
  open question about the engine drawing a game's art
  (`docs/doctrine.md`) is met here first.
