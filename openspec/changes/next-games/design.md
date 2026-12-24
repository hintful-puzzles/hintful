## Context

This change is the list and its order. Each game is a change of its own
(`docs/work-management.md`).

## Each game's own engine work

Found by the review of 2026-12-19 (read from code; re-check first). Work
more than one game pays for is done (the route
`ready-the-engine-for-next-games`, archived 2026-12-19); this is
what goes in the game's own change, as engine capabilities another game could
adopt.

- **Rikudo-like.** A grid's `edges` is `true` or `king`, and on a sheared hex
  `king` adds a non-neighbor: the board needs edges between hex neighbors. The
  sequence renderer draws no edge clues, and the sequence hint's premises
  (`fill/sequence/premises.ts`, `runs.ts`) know numbers, walls and arrows but
  no given link, so a link technique would strike what its words do not name.
  `outline: hexagonal` is drawn as hexagons only by the sequence renderer
  (`fill/render/setup.ts` tests for `sheared`): refuse it elsewhere, or draw it.
- **Sheep and Wolves.** No built-in says which side of the loop a face is on
  (`grid-core.ts` keeps the exterior face as `null`; `generate/loopgen.ts`
  colors faces and drops it). It needs that built-in, the deductions on it
  (faces across a line differ, across a non-line match), and a mark the player
  can shade a face with, since a hint uses only marks the player can make;
  Loopy's notes are corners and pairs only. `describe/fill/reasoning.ts`
  refuses `play.reasoning` without `autoRuleOut.counts`, which a board of
  animals and no numbers lacks. Face two-coloring is a standard Slitherlink
  technique: Loopy's hints could use it too.
- **The Net variant with loops.** `fill/deal/turned.ts` always grows a
  spanning tree. Prototype whether a loops-allowed deal gives unique boards
  before anything else: the game may not be viable. The lighting and win flash
  spread from the one source (`fill/turning/draw.ts`), so a board of several
  pieces lights one; the Source key is offered unconditionally. A
  `turns.network` switch would gate the source, lighting, flash and the
  connectivity words.

## Plugs, the prototype

Built 2026-12-24 in `research/plugs/`: a page on Knots' rope board, drawing and
glides, none of them changed. `node research/plugs/build.ts <out.html>` writes
it, and `npm run scratch -- research/plugs/measure.ts` measures its deals. It
goes when task 1.2 is answered.

- **The rules it tries.** Each rope has two sockets, and either plug fits
  either. No rope comes off. Done is every plug in a socket of its rope and no
  two ropes crossing.
- **Prior art.** Phone games of the kind ask for each plug in a matching socket
  once its rope is untangled ("Untie Tangled Wires Puzzle", "Plug Em All", by
  their store pages). None found states its rule for a tangle, or has a solver.
- **Matching without color.** Each rope has a symbol, on its plugs, in its
  sockets' holes and in a corner of each socket's plate, where a plug in the
  hole leaves it to be seen. A rope lying across can still hide the corner.
- **The tangle matters.** Ten deals a size, each played 20 times by carrying
  plugs to free sockets of their own in any order: at most 4% finished. The rest
  ended with a plug that had no way home, or with every plug home and the ropes
  tangled.

| Board | Moves in the hint's line, median (most) | Of those, not to an own socket | Deal, median ms | Every plug home, still tangled |
| --- | --- | --- | ---: | ---: |
| 4×4, 3 ropes | 7 (10) | 2 | 19 | 71% |
| 4×4, 4 ropes | 11 (12) | 3 | 12 | 63% |
| 4×5, 5 ropes | 15 (16) | 5 | 64 | 22% |
| 5×6, 6 ropes | 15 (17) | 3 | 64 | 31% |
| 6×6, 7 ropes | 19 (21) | 5 | 145 | 24% |
| 6×8, 8 ropes | 21 (24) | 6 | 156 | 13% |

- **Lines are long**, two to three times Knots' on boards of a size, as nearly
  every plug starts away from home and must be carried there. Deals with some
  plugs home already would shorten them.
- **As a game or as a mode.** The board, the carry, the drawing and the glides
  are shared either way. The finish, the deal, the hint's guess and its words
  are not, and a free rope means nothing here. A mode would put two sets of
  rules on one help page and one menu.

## Open Questions

- **Is Plugs different enough from Knots, and is it a game or a mode?** The
  owner's, from the prototype (task 1.2).

- **One engine-plugin slot instead of one-game description keys?** A selector
  such as `untangles`, `pushes` or `tubes` would give way to one generic slot,
  for example `planner: { use: untangle, … }`, whose module declares its own
  parameter type and documentation. The owner agreed to wait (2026-12-19):
  judge it after these games, by how many selectors they gave a second user.
