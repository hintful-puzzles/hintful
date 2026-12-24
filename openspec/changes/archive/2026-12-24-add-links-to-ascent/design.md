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

**A link is a clue at an edge of a king's space**, on a hexagonal board too. The
space's sheared diagonal joins two squares that are no neighbors, but the answer's
rule says a link's squares hold a number and the next, so none is dealt there, and
an ID holding one has no answer and is refused at load. A wall holds one more than
the last number, so the rule also says neither square is a wall.

**A link fills in no number.** A line the player draws from a numbered square fills
in what it forces, and goes. A link stays, so a number it filled in could never be
cleared: the square would fill again at once. It feeds the offers at its open end
instead, and those now leave out a number already placed, for a line's end too.

**An empty square held offers no number.** Pressing the far end of a line used to
select the number after the one the line comes from, which the next press then put
beside the end, a wrong place. Links made that common.

**Numbers and links are hidden in one random order.** Measured 2026-12-24 on 20
boards of 7x7 Hexagon at Normal (37 squares): 9.7 numbers and 6.5 links, against
13.6 numbers without Links. Numbers hidden first left the 2 ends and 24 links, a
drawn answer. A deal takes some 10 ms, and at Hard 13.

**Symmetrical clues go with Links.** The setting speaks of the given numbers, so the
first hidden kind alone is symmetric. **Edge clues do not**: their numbers sit in
arrows, and a board that hides none has nothing for a link to replace.

**The ladder's five techniques, and what the hint says of them**: `linkNext` and
`linked` (Easy), `linkPair` and `linkMiddle` (Normal), `linkFull` (Hard). The hint
gives a fact on the board where there is one (`links.ts`: why the other number is
ruled out, or the squares whose link leads the wrong way), and otherwise says what a
run can still use with as few links as make the step. On 180 boards the general
sentence was 73 of 220 such steps, the rest the plain one. An independent reading of
24 positions against their boards found every conclusion sound and changed four
wordings, `route`'s among them.

**Found on the way and fixed**: two hexagons side by side drew their shared edge a
pixel apart, and one repainted alone lost the end of an arrow.
