## Context

`next-games` task 2.1. Code read on 2026-12-24; re-check a claim about it before
leaning on it.

Prior art: the rules are those of GMPuzzles' "Slitherlink (Sheep and Wolves)"
(<https://www.gmpuzzles.com/blog/?p=3614>): sheep inside, wolves outside,
numbers as usual. One search found no published solver or generator for it.
Marking a cell by pressing its middle beside edges pressed near their line is, to
my knowledge, what puzz.link's Slitherlink does; check it before crediting it.

## Decisions

**A game of its own, not a ruleset of Loopy.** The owner listed it as a game.
Its ladder reads cells where Loopy's reads corners and pairs, and a board of
Loopy's has nothing to say which side a cell is on.

**The name is Sheepfold**, since the genre's title is a publisher's. "Sheep and
Wolves" is an alias, so a search finds it.

**Inside is a parity.** Each face has a fixed way out: the edges crossed on a
shortest walk from it to the outside. A face is inside exactly when an odd
number of them are lines. This holds wherever every dot has an even number of
lines, which the rules already ask, whichever way out is taken. So the formula
language gains one piece of plain geometry, `way_out(f)`, a set of edges, and
the ladder, the answer check and the soundness checker need no walk over the
faces. The alternative, a set of faces that some edges cut off from the outside,
is a search in each of the three.

**A side is a mark on the faces**, `side(f)`, a set of 1 inside and 2 outside,
the third sort a narrowing mark may sit on in place of the answer's elements
(edges, angles, cells today).

**It is a note of the tiling's, and not `play.squares` on faces.** Tracks' mark
on a square must hold before its board is solved. A stale mark on a cell would
then keep a finished fence from winning, with nothing on the board to say why, so
a face's mark is kept with Loopy's corner and pair notes (`tiling/notes.ts`) and
judged as they are. The hint is still the ladder's own, which asks for a mark
beside the edges the same way for squares and faces (`fill/hint.ts`), so Loopy's
planner (`play.reasoning`) is not needed.

**Pressing.** Near the middle of a cell addresses the cell, anywhere else the
nearest edge. Left marks inside and right outside. No notes mode, since a player
marks cells all the time. From the keyboard, `S` and `W`, the animals' initials,
mark the cell clockwise of the cursor's edge, or its other cell at the rim, and
the cell is outlined while the cursor shows.

**An animal is read as a side.** The techniques read a cell's side from its
animal or from its mark, so no step asks the player to mark a cell that already
shows an animal. Its cell wears its side from the start and takes no mark
(`play.faces`' `given`): seen in play, the finished inside had a hole at every
sheep.

**One clue a cell.** The deal derives a number and an animal at every face and
keeps one at random before the hide, by a new way for `deal.oneKind` to pick.

**The ladder.** Each technique is proved on every tiling the checker builds, with
its plant caught. Twelve deals each of 5x5, 7x7 and 10x10 Squares and one size of
each other tiling were dealt at every tier tried and graded at it (2026-12-24).
The slowest was 3 s, a Kites Tricky; the slowest 10x10 Squares Tricky, 2 s.

| Tier | Techniques |
| --- | --- |
| Easy | Loopy's Easy ones that read no corner or pair; the edge between two cells of known sides, and at the rim; the side of a cell across a settled edge |
| Normal | a number whose neighbors' sides settle its own side; a number whose own side settles its edges |
| Tricky | a cell that must join two parts of the inside, or let the outside out |

**Tilings: Squares, Honeycomb, Cairo and Kites**, chosen by looking. Penrose
(rhombs) was tried and left out: its thin rhombs have little room for an animal
and hold it off center. A tiling can be added later and never taken away.

**A ring is only ever on what the step asks for.** The review of the hint's words
found a sentence that names an edge by a term ringing three others: on a tiling
an element's point was read as a square's. A ring naming a term now looks it up
among the step's own targets and throws where it is none
(`StatedContext.ringAt`), which Loopy's rings of the same kind now go through
too, so one round an edge to be ruled out is drawn broken as its legend says.

## What stands in for an upstream

Every generated board has one answer and is solved at exactly its tier, held by
the `tiers` cases, and every technique has a soundness verdict and a plant.

## Risks

- **Marks may make Loopy's hint better too** (two-coloring is a standard
  Slitherlink technique). Not in this change.
- **An early red mark.** The parity reads the edges of one way out, so a broken
  animal shows once those are settled, or once the loop closes. Look at whether
  that reads as arbitrary in play.
