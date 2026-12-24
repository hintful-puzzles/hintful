## Context

Code read on 2026-12-24; re-check a claim about it before leaning on it.

**Prior art**, from "Rikudo is NP-complete" (Nguyen and Perrot,
<https://arxiv.org/abs/2101.09332>): the path is Hamiltonian on a hexagonal grid,
and "some adjacencies are given so that the path must follow them". By its model
a pair with none is unconstrained. Its examples have 61 and 85 cells, and it says
"real" Rikudo games miss the center cell. It names no solving technique, no
generator, no count of links on a published board, and does not discuss
uniqueness. The puzzle is by two French authors and is played at rikudo.fr.

## Decisions

**The blocked center is left out.** The modifier is the links alone. A wall is
already a clue of Ascent's, so a holed Hexagon could be a board shape later.

## To settle

- **Where a link sits.** Ascent's space declares no edges. `next-games` said
  `edges: king` cannot do, as on a sheared hex board it holds a diagonal pair
  that are no neighbors. That may not matter: a link means its two cells hold
  consecutive numbers, the path never steps over that pair, so none is ever
  dealt there, and the ID can refuse one. Try it before building an edge space
  of hex neighbors.
- **What the player sees.** The player already draws lines between cells whose
  numbers are unknown (`joinSlot`). A given link must look given, must not be
  taken away, and must feed the same line-end offers and the same filling in of
  numbers a line forces (`settleLines`).
- **The deal.** Numbers and links are both hidden while the board stays at its
  tier. Measure how many of each are left: a board with many links and few
  numbers is what sets this apart from plain Hexagon.
- **The techniques.** `premises.ts` and `runs.ts` know numbers, walls and arrows.
  At least: a placed number's linked cell holds the number before or after it; a
  cell with two links is closed to its other neighbors, which bears on dead ends
  and routes; a chain of links is a stretch of the path as long as it is, so it
  fits only a run with room for it. A sentence must name the link it rests on,
  so no reading may strike by a link the words do not show.
- **Links with Edge clues, and with symmetrical clues**: offered or held off.
