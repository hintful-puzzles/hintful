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

## Open Questions

- **One engine-plugin slot instead of one-game description keys?** A selector
  such as `untangles`, `pushes` or `tubes` would give way to one generic slot,
  for example `planner: { use: untangle, … }`, whose module declares its own
  parameter type and documentation. The owner agreed to wait (2026-12-19):
  judge it after these games, by how many selectors they gave a second user.
