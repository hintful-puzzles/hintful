# described-fill-game Specification

## Purpose
A fill game, whose player sets each cell toward one hidden answer, born from
its description: the engine's board, input, render, deal, game ID and hint
built from the compiled module, so the game writes no TypeScript.

## Requirements

### Requirement: A fill game is born from its description

A game whose player fills a grid toward one hidden answer MAY be born from its
description: `fillGame` of its compiled module SHALL be the whole game, its
catalog entry, boards and hint legend read from `catalog:` and `play:`, and its
directory SHALL hold no TypeScript but its tests.

#### Scenario: Tents is its description

- **WHEN** the catalog and the registry are read
- **THEN** Tents, Kakurasu, Unruly, Mosaic and Norinori are in all of them, and no one
  of their directories holds a TypeScript file that is not a test

#### Scenario: The plain-cell family is its descriptions

- **WHEN** the catalog and the registry are read
- **THEN** Range, Star Battle, Clusters, Light Up, Sticks, Bricks, Pattern,
  Singles and Boats are in all of them, and no one of their directories
  holds a TypeScript file that is not a test

#### Scenario: The candidate-note family is its descriptions

- **WHEN** the catalog and the registry are read
- **THEN** Unequal and Adjacent are in all of them, and neither directory
  holds a TypeScript file

### Requirement: A born game deals a sampled answer at its tier

A born game SHALL deal by sampling an answer as `deal.sample` states, deriving
the clues from it, and keeping it only where its board is finished at the tier
asked for and not at the tier below. Where `noBareLine` is stated, an answer
with a line holding only the rest value SHALL be drawn again.

#### Scenario: A Tents answer with a column of grass alone

- **WHEN** a Tents answer is sampled with a column holding neither a tent nor
  a tree
- **THEN** it is drawn again, and no board is dealt from it

### Requirement: A born game's hint begins at the tier its board needs

A born game's hint SHALL walk its ladder from the player's own values and
marks, beginning at the lowest tier that finishes the board as dealt and going
up a tier only where that one finds nothing, and each step SHALL be worded by
its technique's `says`.

#### Scenario: An Easy board's hint uses no Normal technique while an Easy one fires

- **WHEN** the hint is followed on an Easy Tents board from nothing placed
- **THEN** no step is a Normal technique's while an Easy technique has a
  firing

### Requirement: A born game's step may ask for a mark

A firing's `MARK` facts SHALL be a step's targets beside its `PLACE` facts.
Where the game's mark is a link, the step SHALL ring it, and play it by the
link's drag after its clicks, the clicks on squares the secondary value rules
out first.

#### Scenario: A tree's one open square is placed joined

- **WHEN** a Tents step places a tree's tent on its one open square
- **THEN** the step sets the tent and marks the link, and playing it leaves
  them joined

### Requirement: Links read at a glance are not asked for

Where a description states `play.glance`, the walk SHALL read those
techniques once on the drawn marks before each firing, and SHALL ask for a
mark beyond them only where `play.askBefore` offers one after which a stalled
technique fires, or where nothing else is left.

#### Scenario: A link is asked for only when a step needs it

- **WHEN** a Tents step only draws a link and the next step places a square
- **THEN** that next firing could not have fired before the link

### Requirement: What a placement rules out is the description's techniques

A description's `rulesOut` SHALL name techniques, or one arm of a technique as
`<id>.<arm>`, and a placement SHALL bring the conclusions of those firings
whose premise holds a square it placed, never on a square the move itself
changed, and nothing on a board the techniques find contradictory.

#### Scenario: A tent on a small board

- **WHEN** the rule-out preference is on and a tent is placed at the fourth
  row's second square of the 4×4 Tents board `cdcc,1,1,1,0,1,1,0,1`
- **THEN** the squares round it and the open squares of the lines it completes
  become grass in the same move

### Requirement: Painters naming one color share its slot

A born game's renderer SHALL give each named color one palette slot, however
many of its painters draw in it.

#### Scenario: Tents' ground is one slot

- **WHEN** Tents' palette is built
- **THEN** the ground under a tent, under a tree and under grass is one slot

### Requirement: A born game may build its answer and hide its clues

Where `deal.sample` is `build`, the answer SHALL be built a random value on a
random undecided cell at a time, each followed by what the ladder then
decides, from its lowest tier and a tier higher after each build that meets
a dead end or breaks a rule. Where `deal.hide` names a clue kind, its clues
SHALL be taken away at the lowest tier, then at the asked one, while the
board finishes; a draw the lowest does not finish is drawn again, short of
a long run of them.

#### Scenario: An Unruly board keeps only the givens it needs

- **WHEN** an Unruly board is dealt and any one of its givens is taken away
- **THEN** the board no longer finishes at its tier

#### Scenario: A Mosaic board the lowest tier does not finish is drawn again

- **WHEN** a Mosaic 12x15 board is drawn at Normal whose every number Easy
  does not finish and Normal does, after draws Easy finished
- **THEN** it is thrown away and another drawn, since hiding its numbers at
  Normal costs more than drawing again

#### Scenario: A narrow Mosaic board still deals

- **WHEN** a Mosaic 3x50 board is asked at Normal, whose draws Easy seldom
  finishes with every number
- **THEN** a board is dealt at Normal, hidden from at Normal once a run of
  draws Easy did not finish has passed

### Requirement: A born game's deal setting is a param by its letter

A `flag` setting with `written: off` SHALL be written as its letter and
`0` only where it is off and read as on where it is absent, so an upstream
ID reads as upstream reads it. A menu board SHALL have it on where it is
narrower than the setting's `onBelow`. `deal.thorough` MAY name such a flag.

#### Scenario: Mosaic's largest board is dealt quickly

- **WHEN** Mosaic's menu boards are encoded in full
- **THEN** the 50×50 board carries `h0` and no other board an `h`

### Requirement: A born game's last tier may be the answer search's

Where the last tier is named Unreasonable, a board SHALL be of it where the
ladder does not finish it and a search, assuming each value in an open cell
of the number with fewest open cells, proves it one answer. Its deal SHALL
strip a board hidden at the lowest tier below the search's that finishes
it, or on one try in eight every clue, while the search, assuming the dealt
value last, meets the dealt answer first; and Solve and Check SHALL read
the searched answer.

#### Scenario: An Unreasonable Mosaic board

- **WHEN** an 8×10 Mosaic board is dealt at Unreasonable and its hint is
  followed
- **THEN** the hint stops short of the answer, and Solve finishes it

### Requirement: A born game draws its numbers on their cells

A cell clue kind the player does not fill and the deal does not place SHALL
be drawn as a number on its cell, light on a dark piece, faint once every
cell its meaning ranges over is decided, and a badge where broken. A step's outlined number SHALL have those
cells outlined as one block and the number circled. The status bar SHALL
count the numbers not yet faint. The `digits` ID segment SHALL write the
kind as upstream does, a digit a number and a letter a run without one.

#### Scenario: Mosaic's numbers

- **WHEN** the 3×3 Mosaic board `d7a2a4` is opened, and its hint followed
- **THEN** the status bar reads "Clues left: 3", each step circles the number
  it names and outlines its block, and the status bar is empty at the end

### Requirement: A born game's dealt cells and modifiers are its description's

A clue kind `play.dealt` names, meaning `value(at) = v`, SHALL be dealt as
fixed values in its cells, which no button changes. A `flag` setting with
`gives: variation` SHALL put the variation of its name in the params by its
letter, and the params SHALL refuse a board its `most` or `bounds` bound or
one off `sizes.step`.

#### Scenario: Unruly's unique boards are bounded

- **WHEN** the params of a 6×16 Unruly board with unique rows and columns are
  checked
- **THEN** they are refused, and the same board without the rule, and a 6×14
  one with it, are not

### Requirement: A born game draws a broken rule by the shape of its cells

A live violation SHALL be drawn by the shape of the cells it names, never by
the rule's name: three or more in a row along part of a line as a bar along
them, two or more whole parallel lines as a bar across each, and any other
cells as their pieces in error. A rule over a dealt partition's parts SHALL
be drawn as its cells' pieces in error however they lie.

#### Scenario: A run of three and two lines alike

- **WHEN** an Unruly row holds three blocks side by side, and on a unique
  board two full rows are alike
- **THEN** a bar is drawn along the three, and one across each of the two
  rows, and no piece of them carries a badge for it

### Requirement: A born game's growing piece animates its placement

Where the painter of a value placed or taken away on a single cell draws it
growing, the move SHALL animate it growing from, or shrinking to, the
middle of its cell. A move that changes more than one cell, or one whose
pieces are drawn whole, SHALL be instant.

#### Scenario: A disc placed grows, and a tent appears whole

- **WHEN** a disc is placed on an Unruly cell, and a tent on a Tents one
- **THEN** the disc's move animates and the tent's is instant

### Requirement: A born game may deal a partition

A region `space.regions` names `dealt` SHALL be a partition of the board.
The `walls` ID segment SHALL write it as upstream's wall runs, refusing a
part smaller than `deal.grow.holds`. The board SHALL draw it as heavy walls
and a fill a part, and the text format as walls between parts. The search
SHALL assume in the part or number with fewest open cells.

#### Scenario: A part of one square

- **WHEN** a Norinori ID walls off one square alone
- **THEN** it is refused

### Requirement: A born game's partition may be grown round its answer

Where `deal.grow` names the partition, the deal SHALL grow it round the
answer: the answer's pieces of its value sized `holds`, some closed as
parts of their own by `closed.oneIn` a tier, each other grown from and
joined while a part holds at most `holds` of them, no other part under
`smallest`, and mended until the ladder alone finishes the board at its
tier.

#### Scenario: A Norinori board's regions

- **WHEN** a Norinori board is dealt and its ID read back
- **THEN** the regions are those dealt, each connected, and the board's
  hint finishes it

### Requirement: A born game's right button rules out unless it places a pair piece

The secondary button SHALL be a ruling out, its value a mark of what the
answer leaves out, unless that value's painter draws one of a pair of alike
pieces, which is a placement.

#### Scenario: Mosaic's and Unruly's right buttons

- **WHEN** the target verbs of Mosaic and Unruly are read
- **THEN** Mosaic's right button rules out and Unruly's does not

### Requirement: A born game's size bounds are its description's

What the sizes alone cannot say of a board SHALL be the description's
`play.bounds`: bounds on the sides' sum, their product, the shorter and the
longer, and further bounds on a board of a tier. A board outside the first
SHALL be refused with a sentence naming the bound; a full ID outside a
tier's SHALL be refused as having no such tier.

#### Scenario: Range's bounds

- **WHEN** Range's params `64x65`, `2x2` and `1x5du` are checked
- **THEN** the first is refused for its width plus height, the second for
  its sides, and the third as no 1x5 puzzle being Unreasonable

### Requirement: A born game's number may be plain

A number on a cell whose meaning reads no block of cells SHALL be named
`play.plain`: it SHALL have no block to outline or search in, SHALL never
turn faint, and SHALL not be counted in the status bar. Outlined by a step,
it SHALL be one of the area's squares and SHALL not be circled.

#### Scenario: Range's numbers

- **WHEN** a Range hint outlines a square holding a number
- **THEN** the number is not circled, and the status bar counts no number

### Requirement: A born game's hidden clues may keep a symmetry

Where `deal.symmetric` is `halfTurn`, the clues of the first hidden kind, which
SHALL be at cells, SHALL be dealt symmetric under a half turn: a clue whose partner
square has none SHALL go before any is hidden, and each other SHALL be hidden, and
kept, with its partner, at every tier and by the search tier's strip. A clue of any
other hidden kind SHALL be hidden by itself.

#### Scenario: Range's deal

- **WHEN** a Range board is dealt at either tier
- **THEN** each numbered square's partner under a half turn holds a number

#### Scenario: Two hidden kinds

- **WHEN** a `Linked` board of the `winding` fixture is dealt with its symmetric
  flag on
- **THEN** its numbers are symmetric and its links need not be

### Requirement: A born game's scatter may try a share and keep the rest joined

`scatter.tried` SHALL make the share one of the cells tried in a random
order, each taken where it may be, so the count taken varies; and
`scatter.joinedRest` SHALL take a cell only where the cells not taken stay
one group side by side (upstream's range.c).

#### Scenario: Range's answer

- **WHEN** a Range answer is drawn
- **THEN** no two shaded squares touch, and the clear squares are one group

### Requirement: A born game's run code may write whole numbers

The `digits` segment with `apart` SHALL write each clue as a whole number,
`apart` between two with no run between them and nowhere else, and SHALL
refuse a number below the kind's least value or above its largest at the
cell.

#### Scenario: Range's upstream ID

- **WHEN** the Range desc `9a9g2c7k12_5k3c5g4a6` is read on a 9x6 board
- **THEN** its numbers are 9, 9, 2, 7, 12 and 5 in reading order, the 12 and
  the 5 side by side
- **AND** `2_c5d`, `0h` and `25g` on a 3x3 board are refused

### Requirement: A born game's params may give a size beyond the grid's

A size the rules read that the grid is not measured in SHALL be given by
the params, as a `choice` setting with `gives: size` declares it: its
letter, and a ruleset for each choice, which the Custom dialog offers as
the game mode and the help's `{{rulesets}}` lists. A choice's `least` SHALL
refuse a narrower board, naming the ruleset. A preset board SHALL give the
size after its `WxH` by its letter. Every technique and rule that reads the
size SHALL get it.

#### Scenario: Star Battle's stars

- **WHEN** Star Battle's params `10s2dn` are read, and a 7x7 grid of two
  stars is checked
- **THEN** the board is 10x10 with two stars to a row at Normal, and the
  grid is refused with "Two stars: the grid size must be at least 8."

### Requirement: A born game's grid may be square

Where the description's grid is as high as it is wide, the Custom dialog
SHALL offer one grid size, the params SHALL write it as a bare number, and
the game SHALL have no turned board.

#### Scenario: Star Battle's size

- **WHEN** a 10x10 Star Battle board is encoded
- **THEN** its params start `10`, not `10x10`

### Requirement: A born game's answer may be a count to every line

`deal.sample.lines` SHALL draw `count` cells of its value in every row and
column, none within `apart` of another, at random, `count` a number or a
size the params give; and `deal.grow`'s `holds`, `smallest` and `parts`
SHALL each be a number or a formula of the board's sizes, `closed` SHALL be
optional, and a desc with another count of parts than `parts` SHALL be
refused.

#### Scenario: Star Battle's deal

- **WHEN** a Star Battle board of two stars is dealt
- **THEN** its answer holds two stars in every row, column and region, none
  touching another, and a desc naming a region for every square is refused

### Requirement: A born game's dealt kind may say more than its value

`play.dealt` SHALL name a clue kind at a cell meaning `value(at) = v`, alone
or before an `and`. Where its meaning says more, the cell SHALL be drawn with
a dot on its piece, light on a dark piece and dark on a light one.

#### Scenario: Clusters' dots

- **WHEN** a Clusters board is drawn
- **THEN** each given piece carries a dot, and a piece the player placed none

### Requirement: A born game's sample may be mended

A scatter drawn a cell at a time (`each`) MAY `mend`: each cell a rule breaks
at, its clues derived from the sample, SHALL take the other value, the first
in reading order at a time, until none does.

#### Scenario: Clusters' sample

- **WHEN** a Clusters answer is sampled
- **THEN** no square of it is without one of its own piece beside it

### Requirement: A born game's deal may climb toward its tier

A scatter drawn a cell at a time MAY `climb`: a draw after one the deal
refused SHALL keep the cells the ladder decided on it and sample the rest,
one draw in a hundred sampling every cell, and a board the tier below
finishes SHALL have one cell turned. `deal.unpair` SHALL take off each two
clues of its kind side by side and alike, the answer then the ladder's or
the search's. A search tier with no hide SHALL keep a board the ladder stops
short of where the search proves one answer.

#### Scenario: Clusters' deal

- **WHEN** a Clusters board is dealt at any tier
- **THEN** no two dots side by side are alike, and the board finishes at its
  tier and not below, or at Unreasonable has one answer the ladder does not
  reach

### Requirement: A born game's deal may take options

A setting with no `gives` is the deal's alone: a `number` in a range, or a
`choice` of named choices, each with a default, and a choice with the size
bounds it alone binds, a tier's among them. The Custom dialog SHALL offer
each and the params SHALL write each after the size. A label SHALL name one
only where it is not a preset board's own (`7x7s4`), or the default on any
other board. A `tierFlag` letter MAY stand for a tier.

#### Scenario: Light Up's options

- **WHEN** Light Up's Custom dialog is opened
- **THEN** it offers the share of walls and the symmetry, and a 3×3 under
  2-way rotational symmetry at Unreasonable is refused, naming the symmetry

### Requirement: A born game's build may lay one value on a first one's cells

A built or scattered sample MAY lay a `first` value on a share of the
cells, as symmetric as an option asks. A build SHALL then lay one value
alone, each on a random cell that may still hold it, the ladder deciding the
rest on the first cells' clues, every hidden one hidden; a scatter SHALL
scatter on the cells left. A `ramp` SHALL raise the share by its step every
`every` draws, wrapping past its top.

#### Scenario: Light Up's walls

- **WHEN** a Light Up board is dealt at 20% walls with 2-way rotational
  symmetry
- **THEN** its walls are the same after a half turn, and its answer lights
  every open square with no bulb lighting another

#### Scenario: A hidden number leaves its bare wall

- **WHEN** a board whose walls carry numbers is dealt, and a number is hidden
- **THEN** its game ID writes that wall as a bare wall, and a wall whose
  number is shown as its number, with no word of the description's

### Requirement: A born game's values may wash a cell

`play.wash` MAY wash each open cell a formula holds of: it SHALL be drawn in
the wash under its piece, read as holding the secondary value by the rules
and the live errors, left open by Solve, and never a hint step's. Its
preference SHALL say whether a secondary piece is drawn on it. A technique
run on placing SHALL run on each value the board holds as well as on each
the ladder places.

#### Scenario: Light Up's light

- **WHEN** a bulb is placed
- **THEN** the squares it lights are washed, a cross there is drawn or not as
  the preference says, and a hint never crosses them

### Requirement: A born game's clue may be written once in a group

`deal.oneIn` MAY derive a kind's clue on one random cell of each group a
formula names: the clue SHALL be the one its meaning reads there as the only
one of its kind, so a meaning that reads other clues is written once.

#### Scenario: One number on each stick

- **WHEN** a Sticks board is dealt
- **THEN** each line of its answer carries one length number, on a random
  square of it, before any is hidden

### Requirement: A born game may hide several kinds of clue

`deal.hide` MAY name several kinds, whose clues SHALL be hidden in one random
order across them, each kept hidden while the ladder finishes the board.
`deal.hide` SHALL be one kind, a list of them, or by kind how it is hidden,
in the deal's order. A kind hidden `first` SHALL have every clue tried at
each tier before any clue of a kind without, each side in a random order.
`deal.stripFrom: everyClue` SHALL start every search-tier draw from every
clue.

#### Scenario: Sticks hides lengths and block numbers together

- **WHEN** a Sticks board is dealt at Easy
- **THEN** both its line numbers and its block numbers are among those hidden

#### Scenario: Squares go before sums

- **WHEN** a `flanking` board is dealt at Normal, its givens hidden
  first (`hide: { given: { first: true }, flank: … }`)
- **THEN** it shows fewer givens and more sums than the same deal in one
  random order

#### Scenario: Squares go first at the lowest tier too

- **WHEN** a `flanking` board is dealt at Easy hiding its sums too, its
  givens hidden first
- **THEN** it shows fewer givens than sums, where the givens alone would
  finish it

### Requirement: A born game may order a kind's hide by a formula

With a hidden kind's `by`, its clues SHALL take the places the shuffle gave
that kind in the order of the stated formula of `at`, the higher first,
those alike in a random order; the kinds stay mixed as the shuffle put them.
A `by` MAY state one formula a tier, each tier named, and the deal SHALL
then order by the formula of the tier of the board asked for.

#### Scenario: Larger givens go first

- **WHEN** `ordering` boards are dealt at Normal, its givens ranked by
  their numbers (`hide: { given: { by: "clue(given, at)" }, greater }`)
- **THEN** the givens they keep are smaller than the same deals hiding at
  random keep

#### Scenario: An order that is a tier's own

- **WHEN** `leaning` boards are dealt, its numbers ranked at Normal by
  whether they say where every line round their point goes, and all alike
  at Easy
- **THEN** a Normal board keeps fewer such numbers than the same deals
  hiding at random keep, and an Easy board is the one that hides at random

### Requirement: A born game's run code may write a clue after a letter

A run-letter stream's code MAY name a kind whose digit follows it, written
straight after the code for a clue of that kind on its cell, absent where
it has none, and the reading SHALL refuse a digit past the kind's largest.

#### Scenario: Sticks' numbered block

- **WHEN** `4x1:B2_1_3a` is read
- **THEN** the first square is a block numbered 2, and the next two hold the
  numbers 1 and 3

### Requirement: A born game's values may be lines along an axis

A value painted as a bar MAY name an axis, `row` or `column`. A drag SHALL
then set, from where it began along its row or column, the value of that
axis, or clear them if the first cell holds it; an arrow with Ctrl SHALL set
the value along the move in the two cells, with Shift the one across it, and
with both clear them, leaving out fixed cells and cells already so.

#### Scenario: Sticks' drag and arrows

- **WHEN** a drag runs along a row of empty squares, and Ctrl and Right is
  pressed with the cursor before a block
- **THEN** the drag draws a line across in each, and the block is left out

### Requirement: A born game's hint names a number by what it shows

A step's `{each}` SHALL be the number written on the square it names, of the
first kind in `numbers` with a clue there.

#### Scenario: This 3 must be horizontal

- **WHEN** a Sticks step forces a square holding the number 3 to be
  horizontal
- **THEN** it says that this 3 must be horizontal

### Requirement: A born game's grid may be a hexagon

A `sheared` `space.grid.outline` SHALL hold a w by h hexagon in a store
⌈h/2⌉ − 1 wider, each row drawn half a tile right of the one above. Where the
shape is every board's, its corners SHALL be neither drawn nor targeted, an
outline SHALL join cells along a row alone, and the board SHALL have no turned
form. Where `id` names the off kind nowhere, the ID SHALL write no corner,
and a run of letters SHALL end at one.

#### Scenario: Bricks' 4×4

- **WHEN** `4x4:2b1c0c2_2b1` is opened
- **THEN** its store is five cells wide, its four corners are holes, and a
  press a tile left of a row's first cell takes no cell

### Requirement: A born game's hexagon cursor steps to six neighbors

On a hexagon the cursor SHALL start on the board and stay on it, and SHALL
step by `shearedHexStep`: the arrows, Up and Down zigzagging down the column
it is drawn in, and the number pad's eight directions, which a digit key on
the pad never reaches as a digit.

#### Scenario: The pad's 7 and 3

- **WHEN** the pad's 3 and then its 7 are pressed on a Bricks board
- **THEN** the cursor steps to the cell below and right, and back

### Requirement: A born game's build may lay its value in order, at a share

A build MAY take its cells in `order: upward`, rows from the bottom, each
from the left, and lay its value at the chance `share` where the marks allow
it and another value otherwise. A build whose value holds fewer than `least`
of the cells no clue fixes SHALL be drawn again.

#### Scenario: Bricks' wall

- **WHEN** a Bricks board is dealt
- **THEN** at least two in five of its cells are bricks

### Requirement: A born game's run code may write another kind as a number

A run-letter stream's code MAY be a number, past the segment's own kind's
largest, that SHALL be read as a clue of another kind at its cell, and
written for one there.

#### Scenario: Bricks' 7

- **WHEN** `4x4:2b1c7c2_2b1` is read
- **THEN** the cell the 7 stands on is a hole, clear and fixed, and holds no
  number

### Requirement: A born game may read a retired tier letter

`tierAliases` MAY name a letter that SHALL be read after `d` as the tier it
names, and never written.

#### Scenario: Bricks' Tricky

- **WHEN** `7x6dt` is read
- **THEN** it is the 7×6 Unreasonable board, written `7x6dn`

### Requirement: A born game's line clue may be a list

A line kind whose meaning is `T = v` for a list `T` SHALL be a list clue:
derived whole from the answer, written by an ID's `lists` segment, a line
to a `/` and its numbers joined by `.`, and drawn in margins sized to the
longest list, a column's stacked above it and a row's beside it, red where
its line breaks it. With a list clue each fifth grid line SHALL be doubled.

#### Scenario: Pattern's 5×5

- **WHEN** `5x5:4/2.2/2/1/2/2/2/1/3.1/4` is read and written
- **THEN** the second column's list is 2 and 2, and the ID it writes is the
  one read

### Requirement: A born game's sample may be a picture

`deal.sample: picture` SHALL draw upstream's picture: random noise smoothed
over each cell's neighbors and cut at its median, and drawn again where a
line longer than two holds one value alone.

#### Scenario: A Pattern deal

- **WHEN** a 10×10 Pattern board is dealt
- **THEN** it opens at its tier and holds shaded squares

### Requirement: A born game's kind may be read and never dealt

A kind `deal.never` names whole SHALL never be dealt, and SHALL be read from
an ID that holds it; values it names of a kind at cells SHALL never be
derived, and SHALL be read from an ID. A `dots` segment with `before` SHALL
be read only after that text, and SHALL write nothing where no cell holds
its kind.

#### Scenario: Pattern's given squares

- **WHEN** `2x2:1/1/1/1,aBb` is opened
- **THEN** its first cell is fixed clear and its third fixed shaded

### Requirement: A born game's search tier may hide no clue

Where no clue is hidden, the search tier's deal SHALL draw until the ladder
stops short of the answer and the search proves the answer the only one.

#### Scenario: Pattern Unreasonable

- **WHEN** a 6×6 Unreasonable Pattern board is dealt
- **THEN** it opens as `6x6du`

### Requirement: A born game's technique may read where a run can start

`least_start(L, R, k, v)` and `greatest_start` SHALL be the first and last
place run `k` of list `R` can start on line `L`, its runs of value `v`
packed toward one end and then the other around the line's decided cells.

#### Scenario: A run with no room to slide

- **WHEN** Pattern's hint is read on a 10×10 board whose third column is 4
- **THEN** a step shades that column's top four squares, saying its run of
  4 has nowhere to slide

### Requirement: A born game's cell kind may be written a character a cell

An ID's `cells` segment SHALL write its cell kind on every cell in scan
order, one desc-alphabet character each, and SHALL refuse a desc of another
length or a number outside the kind's range.

#### Scenario: Singles' 3×3

- **WHEN** `3x3:111321331` is read and written
- **THEN** its fourth cell holds 3, and the ID it writes is the one read

### Requirement: A born game's numbers may be a Latin square's

`deal.latin` SHALL lay a Latin square's numbers on the build board, and SHALL
then number each cell holding its `under` value to repeat a number of its
row or column, one single in both where there is one.

#### Scenario: A Singles deal

- **WHEN** a Singles board is dealt and solved
- **THEN** each shaded square's number is another square's in its row or
  column

### Requirement: A born game's piece may hide its number

A value named by `play.covers` SHALL hide its cell's number, and its
preference SHALL show it smaller; a press in the half tile round the grid
SHALL flip the preference and make no move. `play.wrap` SHALL carry the
cursor over the grid's edge.

#### Scenario: A press off Singles' grid

- **WHEN** the player presses outside the grid with the preference off
- **THEN** it is on, and `interpretMove` returns `UI_UPDATE`

### Requirement: A born game's params may give a tally of pieces

A `tally` setting SHALL name a clue at the board of two fields, a length
and its count, that the params give: a size by its letter after the grid's
and the counts after a comma at the end, one of the longest and one more of
each shorter by default. Params SHALL be refused where the size is not
smaller than a side, no piece is counted, or the pieces cannot be laid.

#### Scenario: Boats' fleet

- **WHEN** `6x6f3dhS,3,2,1` is decoded and encoded without the tier
- **THEN** it is `6x6f3,3,2,1`, and `4x4f3de,9,9,9` is refused as not fitting

### Requirement: A born game's sample may be the tally's pieces

`sample: pieces` SHALL lay the tally's pieces as straight runs of a value, the
longest first, each at a random place in a random stretch of a row or column
holding no piece, none touching another even at a corner. A tally SHALL be
drawn beneath the board, a piece struck through once that many are whole,
and red where more are.

#### Scenario: A dealt fleet is whole

- **WHEN** a Boats board is dealt and solved
- **THEN** its boats of each length are as many as the fleet counts

### Requirement: A born game's hide may be the player's setting

A hidden kind's `when` SHALL name a flag setting, written after the tier by
its letter, under which alone the deal hides the kind, in one random order
with the others, and refuses a board that hides none of it.

#### Scenario: Remove numbers

- **WHEN** a Boats board is dealt with Remove numbers on
- **THEN** at least one row's or column's number is hidden, and no given
  square is a segment of unknown shape

### Requirement: A born game's ID may close and hide numbers and name values by letters

`numbers` SHALL write `hidden`'s character for a clue not shown and, where
`closed`, a comma after each. A run-letter stream SHALL write a cell kind's
values by codes, runs of empty cells `a` to `z` between them, and with
`lastRun: false` the last run dropped but for its whole runs of 26; such a
stream comes last and ends with the desc, so a character no code begins
SHALL be refused as itself wherever it stands.

#### Scenario: An upstream Boats ID

- **WHEN** `6x6f3deS,3,2,1:2,2,1,1,0,4,1,-,3,1,-,1,WaWWgTLqWaW` is opened
- **THEN** its desc is written back the same

#### Scenario: A stray character in a Palisade ID

- **WHEN** `5x5n5:a1b?` is opened
- **THEN** it is refused as having `?` where it can't have one, not as too
  long

### Requirement: A born game's piece may run as one hull

A painter that `runs` SHALL be told the sides a piece joins along its line: a
given one's from the answer, any other's from the squares round it, the
edge, a decided other value and, once the tally's pieces are all placed, an
open square shutting it; and told where its way is still open. `play.shape`
SHALL draw a cell kind as its cell's piece, never as a number.

#### Scenario: A boat between water and a segment

- **WHEN** a placed segment has water left, above and below and a segment on
  its right
- **THEN** it is drawn as its boat's left end

### Requirement: A born game deals no slower than the game it replaced

A fill game born from its description SHALL deal each board of its menu, as the app runs it, in no more than 100 ms of CPU time on average, unless the hand-written game it replaced took more on the same params; and then in no more than the hand-written game took, beyond the spread of repeated runs. A born deal slower than the hand-written one but under 100 ms is allowed, and the change that leaves it so SHALL record where its cost lies.

#### Scenario: A born deal against the hand-written one

- **WHEN** a born game's menu boards are dealt from a bundle of its tree and from one of the commit before it was born, alternately, the same number of times
- **THEN** each born board's mean is under 100 ms, or no more than the hand-written mean beyond the spread of the rounds

### Requirement: A hide takes clues away in the cheapest order first

At each tier a hide SHALL first take away the clues no firing's bindings read, then all but the shortest run of a random order of the rest that the board still finishes with, then the others one at a time in a random order. With `deal.thorough` off, none SHALL be taken at the first tier and no shortest run, and at most the board's shorter side at the asked tier.

#### Scenario: A thorough hide keeps no clue it can do without

- **WHEN** a board is dealt with `deal.thorough` on and any one of its shown clues is taken away
- **THEN** the board no longer finishes at its tier

### Requirement: A born game's drag makes what its first square became

A drag with either button SHALL give every square it passes that held what the pressed square held what the pressed square became, and SHALL leave a fixed square as it was. Where the description's `play` names the drag `straight`, the drag SHALL keep to the row or column it starts along; otherwise it SHALL follow the pointer. Where `play.sweepWith` names one button, the other's drag SHALL act where it began alone. The whole drag SHALL be one move, made on its release.

#### Scenario: A straight left drag along a row

- **WHEN** in a game whose drag is straight, the player presses the left button on an open square, which the press fills, and drags along its row over two open squares and one ruled out
- **THEN** the two open squares are filled as the first was, and the ruled-out one is kept

#### Scenario: A pointer that wanders off the line

- **WHEN** a straight drag's pointer moves one square off the row it started along
- **THEN** the drag stays on that row, at the column nearest the pointer

### Requirement: A born game's values may be drawn raised

With `play.numbers.raised`, each value SHALL be drawn as a block as tall as
it, its numeral on a top up and right of its square, repainted with the
squares and margins it reaches into, and a press on its top SHALL be its
square's. The appearance preference SHALL draw the values flat.

#### Scenario: A tower over the square above

- **WHEN** the player presses inside a square, on the top of the raised
  value below it
- **THEN** the square below is selected, and in 2D the square pressed

#### Scenario: A tower taken away

- **WHEN** a raised value is cleared
- **THEN** the squares up, right and up-right of it are drawn again, and a
  clue above the top row or a square right of it too

### Requirement: A born game may hide a kind only from a tier up

A hidden kind's `from` MAY name a tier: a board below that tier SHALL show
every clue of the kind.

#### Scenario: Every sum at Easy

- **WHEN** a `flanking` board is dealt at Easy, its sums hidden from Normal
- **THEN** it shows the sum at every slot

### Requirement: A born game may hide a kind whole on a small board below a tier

A hidden kind's `whole` MAY name a tier other than the lowest, a variation,
and size bounds in `play.bounds`' measures: a board below that tier, with
that variation on and within those bounds, each where named, SHALL show no
clue of the kind, its answer drawn again until the board finishes without
them. Elsewhere the kind SHALL be hidden as without it. The compiler SHALL
refuse a tier the game lacks or its lowest, a variation it lacks, and a
measure it does not know.

#### Scenario: Towers' small Easy boards

- **WHEN** a Towers board of 4×4 or 5×5 is dealt at Easy
- **THEN** no square holds a given
- **AND** a 6×6 Easy board may keep some

### Requirement: A born game's hint may call its values by a noun of its own

`words.value` MAY name what a value is called; the hint SHALL say it where
it says `{valueNoun}`, and the candidate walk's own sentences SHALL use it in
place of "number".

#### Scenario: A height

- **WHEN** a Towers hint places a value as the only one left in its cell
- **THEN** its sentence calls the value a height

### Requirement: A technique's id is no name the module exports

The compiler SHALL refuse a description one of whose technique ids is a name
the compiled module exports for itself, such as `bounds`, `deal` or `tiers`,
since the technique is compiled to a function of that name beside them.

#### Scenario: A technique named bounds

- **WHEN** a description whose `play` has `bounds` names a technique `bounds`
- **THEN** it is refused, saying to rename the technique

### Requirement: A slot beside the board keeps the grid's frame

A slot right of the board or below it SHALL draw its piece of the grid's
frame again after it is cleared, so the frame stays whole through every
repaint of the slot.

#### Scenario: A clue right of the board

- **WHEN** a board with clues right of it and below it is drawn, and a slot
  beside it is repainted for a hint's stripes or a done mark
- **THEN** the frame's line runs unbroken along the board's right and bottom
  edges

### Requirement: A born game's default board is dealt at the first tier its menu offers it

A born game's default params SHALL be its default board at the first tier
its menu offers that board, the lowest tier where the menu does not say,
unless its description names a tier the menu offers it at
(`play.defaultTier`).

#### Scenario: A board the menu starts above Easy

- **WHEN** a born game's default board is offered from Normal up
- **THEN** its default params are that board at Normal

#### Scenario: A default tier named

- **WHEN** a born game offers its default board from Easy and names Normal
  as its default tier
- **THEN** its default params are that board at Normal

### Requirement: A born game's cells may take candidate notes

A born game whose description's `marks:` declares candidate notes SHALL
carry them on its board, beside each cell's value: the player sets and
strikes a note on a cell, marks every cell's candidates at once, and a
placement may strike its value from the notes of every cell it rules out.
The ladder that grades and solves SHALL read the values alone. A game whose
description declares no notes SHALL play as before.

#### Scenario: A note is kept beside an empty cell

- **WHEN** a player of a born game with notes notes two values on an empty
  cell and then places a value on another cell that rules out neither
- **THEN** the first cell still holds both notes and no value

#### Scenario: A game without notes is unchanged

- **WHEN** a born game whose description gives no notes is played
- **THEN** no note can be set on its cells, and its keypad and its hint are
  those it had before this change

### Requirement: A born game with notes hints through the candidate walk

A born game with notes SHALL be hinted by the shared candidate walk, built
from its compiled module: the regions a value is unique in from the rules
that hold a unit or a part distinct, each ladder technique a rung, and each
step worded by the description's wording for its firing. The game SHALL
write no hint code.

#### Scenario: A note struck by the hint is struck on the board

- **WHEN** a born game with notes is hinted on a board whose notes the
  mistake check vouches for, and the step rules out a value from a cell
- **THEN** the step strikes that value's note from the cell, and the cell
  keeps its other notes

#### Scenario: A technique that places without reading notes leads

- **WHEN** a technique of the description's own places, strikes nothing and
  reads no note, and a board with no notes supports it
- **THEN** the hint's first step is its placement, before the notes are set
  up, under either reading; and a firing placing several cells is one
  journey, its later legs saying how they add to the first

#### Scenario: A step named by the arm that held

- **WHEN** a technique's steps are split by arms named for its rungs, and
  its steps say `shown: value`
- **THEN** each step strikes one value, and is recorded under the rung its
  arm names, which Check & save names a move by

#### Scenario: A board in areas is walked in its areas

- **WHEN** a born game with notes has no units, and a rule holds each part
  of a dealt partition distinct, and a value has one place left in a part
- **THEN** the hint places it there, naming the part by the partition's name
  and striping it, and a placed value's cull, auto-pencil and Mark-all's
  clean strike it from what the description's techniques run on placing
  strike

#### Scenario: A board in areas whose walk is unworded is refused

- **WHEN** a placed value is ruled out of cells that are no region of the
  board's (a neighbor, a cell within reach), or what a cell may hold differs
  from cell to cell, and the description words not every one of the walk's
  `clean`, `note`, `cull` and `regionsFull`
- **THEN** the description does not compile, and the message says which of
  the two it is

### Requirement: A born game's values may be a number line

A born game MAY declare its values a number line, and the board SHALL then
draw each value as its numeral, going on as letters past 9, draw a blank
cell's notes in a grid within it, and offer one key a value of the domain.

#### Scenario: A value past 9 is a letter

- **WHEN** a born game's values run to 12 and a cell holds 10
- **THEN** the cell shows `a`, and the keypad offers the keys 1 to 9 and
  `a` to `c`

### Requirement: A born game's clue may sit at an edge, a slot or a part

A born game's clue kind MAY sit at an edge between two cells, at a slot at
either end of a line, at a corner where cells meet, or at a part of a
dealt partition, besides a cell and a line; the board SHALL draw it there,
its ID SHALL write it, and its hint SHALL mark it there.

#### Scenario: A sign between two cells

- **WHEN** a born game deals a clue kind at an edge
- **THEN** the board draws it in the gap between the edge's two cells, and
  a broken one is drawn as broken

#### Scenario: A clue beyond each end of a line

- **WHEN** a born game deals a clue kind at slots
- **THEN** the board keeps a margin a tile wide round the grid, draws each
  clue in the margin square beyond its line's end, at both ends of every
  line, red where it breaks and hatched where a hint step stripes its line,
  prints the clues in a rim round the text format's grid, and a hint step
  that reasons from one outlines it in its margin square

#### Scenario: Clues at slots in a game ID

- **WHEN** a born game's ID writes its slots' clues between slashes and its
  givens after a comma (upstream Towers')
- **THEN** the ID is read and written back byte for byte, and the comma and
  the givens are written only where a square is given

#### Scenario: A clue where four cells meet

- **WHEN** a born game deals a clue kind at corners
- **THEN** the board draws each clue on a disc where the corner's four cells
  meet, its number and its sign (a word a value where the sign is a list,
  the sign alone for a kind of one value), over the hint's marks on those
  cells, red where it breaks, and prints each after the wall line of the
  text format its corner lies on

#### Scenario: Clues at corners in a game ID

- **WHEN** a born game's ID writes a code a corner, a kind's code and its
  number or a code that is a kind and a value whole, between runs of corners
  without one (upstream Mathrax's)
- **THEN** the ID is read with the longest code that matches first, and
  written back byte for byte

### Requirement: A born game may deal one kind of clue an element, of the kinds switched on

`deal.oneKind` with `pick: first` SHALL keep, at each element, the clue
of the first of its kinds the answer makes there, and no other. A `set` setting SHALL give each of its members a check box
in Custom and a letter after the tier in a full ID, written only where some
member is off and read in the letters' order; a board SHALL deal no clue of
a kind switched off, a board with none on SHALL be refused, and a board's
name SHALL say the shorter of the kinds on and the kinds off.

#### Scenario: A parity where a sum holds

- **WHEN** the answer's four squares round a corner are all odd and their
  pairs are the same, and the precedence puts the same before parity
- **THEN** the corner is dealt the same, and not a parity

#### Scenario: Kinds switched off

- **WHEN** a board is read from `5dnAO`
- **THEN** it deals sums and parities alone, its name says "only sum/parity"
  where it says the kinds, and it is written back as `5dnAO`, and as `5dn`
  with every kind on

### Requirement: A born game's clue at every edge may be 0 or 1

A born game's complete clue kind valued 0 or 1 at every edge (a bar) SHALL
be dealt at every edge and never hidden, drawn where it is 1 and not where
it is 0, and written in a record a cell from both ends of each edge whose
clue is 1, an edge written from one end alone refused. Where a 0 breaks its
meaning, the board SHALL draw its outline as broken. A press SHALL mark done
only a clue that is drawn.

#### Scenario: A bar written from one of its cells alone

- **WHEN** a desc flags a bar from one of its two cells
- **THEN** the desc is refused as contradictory

#### Scenario: A missing bar breaks

- **WHEN** two neighbors no bar joins hold numbers one apart
- **THEN** the bar's outline is drawn as broken in their gap

### Requirement: A born game reads a letter older IDs write and writes none

A born game's description MAY name bare letters older game IDs write after
the size or after the tier; such a letter SHALL be read, change nothing, and
never be written. A letter after the size SHALL be read after the settings
written with the size.

#### Scenario: Upstream's Adjacent letter

- **WHEN** Adjacent's params `5adk` are read
- **THEN** they are those of `5dk`, written without the `a`

#### Scenario: Upstream's Rectangles letter after its expansion

- **WHEN** Rectangles' params `10x10e0.5adu` and `8x10e0.5a` are read
- **THEN** they are `10x10e0.5du` and `8x10e0.5de`, written without the `a`

### Requirement: A born game's givens are its description's `given:`

A born game whose description says `given: [value]` SHALL deal a clue kind
`given` at a cell, any value of the answer's domain, meaning the cell holds
it: first among its kinds, so a hide takes givens first, and dealt holding
its value, fixed. A description that states the kind or `play.dealt` itself
SHALL keep its own.

#### Scenario: A given is fixed

- **WHEN** a born game with `given: [value]` deals a board
- **THEN** each cell its ID gives holds that value and no input changes it

### Requirement: A born game's sample may be a Latin square

`deal.sample: { latin: true }` SHALL draw a Latin square on the square
board, its values 1 to the board's side, as upstream's `latin_generate`
draws one.

#### Scenario: Every line holds each value once

- **WHEN** a born game whose sample is a Latin square deals a 6×6 board
- **THEN** its answer holds each of 1 to 6 once in every row and column

### Requirement: A born game's answer may be searched under a partition dealt first

`deal.divide` with `sizes` SHALL deal a partition before the answer, one
part at a time grown to a size drawn from a list (one list a ruleset, with
`by`), and `deal.sample: { search: true }` SHALL find the answer under it
by a search over the ladder's easiest tier, a cell's values tried in a
random order, a draw whose search runs out divided again. Where a
cell's domain is its part's numbers, the keypad SHALL run to the largest
size drawn, and a cell SHALL take no number past its part's size.

#### Scenario: Areas of drawn sizes, each holding 1 to its size

- **WHEN** a born game whose areas are divided to sizes drawn from 2, 3 and
  4 deals a 6×7 board
- **THEN** no area is larger than 4, the board has one answer, and each
  area holds 1 to its size once

#### Scenario: A ruleset written as its bare letter

- **WHEN** a born game's ruleset setting names `letters: ["", T]` and a
  board of the second ruleset is written
- **THEN** its params are `6x6T`, the first ruleset's `6x6`, each read back
  to its ruleset, and the Custom dialog offers both as its game mode

#### Scenario: A number past the cell's area is not typed

- **WHEN** a player selects a cell of an area of three and types 4
- **THEN** nothing is entered, and the keypad offers 1 to 4

### Requirement: A born game's values may be typed into a selected cell

A born game whose values are a number line (`play.numbers`) SHALL be played
by selecting a cell with a press or the arrow keys, as every game whose
player types numbers is, and typing a value's key into it, Backspace
emptying it; a given SHALL not be selected. Each value SHALL be drawn as its
numeral, a given's in ink and the player's in the entry color, and the
selected cell washed.

#### Scenario: A number typed into a selected cell

- **WHEN** a player presses an open cell of such a board and types 3
- **THEN** the cell holds 3, drawn in the entry color, and a press on a
  given selects nothing

### Requirement: A born game's clue may be marked done

A born game MAY name clue kinds the player marks done. A press on such a
clue, with either button, SHALL mark it done and a second SHALL unmark it; a
drag on from it SHALL do the same to each clue it passes that looked the
same; and Shift or Ctrl with an arrow SHALL mark the clue between the
selected cell and its neighbor that way. A clue marked done SHALL be drawn
gray, and red where it breaks a rule. The mark SHALL change no value or
note.

#### Scenario: A sign grayed and restored

- **WHEN** a player presses a sign between two cells, then presses it again
- **THEN** the sign is drawn gray after the first press and in ink after the
  second, and no cell has changed

#### Scenario: A clue beyond a line's end marked from the keyboard

- **WHEN** the board's clues sit at slots, and the player presses Shift or
  Ctrl with an arrow
- **THEN** the clue at that end of the selected cell's row or column is
  marked done

### Requirement: A born game's menu may offer a board with a deal's setting on

A variant board in a born game's preset menu MAY turn on a setting of its
deal (the setting that deals some kinds alone, or the one that hides a
kind), named by its Custom field, as it may a variation of the rules; the
board SHALL then be dealt with that setting on.

#### Scenario: Keen's multiplication-only board

- **WHEN** Keen's preset menu is listed
- **THEN** after its grid it offers "6x6 Normal, multiplication only"

### Requirement: A born game's clue at a part is printed in its text format

A born game's text format SHALL print each clue at a part of a dealt
partition after the row of the part's first cell, its value and its sign,
in the order of those cells.

#### Scenario: A cage's clue as text

- **WHEN** a board whose cages each carry a clue is copied as text
- **THEN** each row of cells is followed by the clues of the cages that start
  in it

### Requirement: A clue's value is any its domain holds

A born game SHALL deal, read and judge a clue's value anywhere in the range
its description gives it, however large: `x in range(lo, hi)` compares `x`
with the range's ends.

#### Scenario: A product past 31

- **WHEN** a multiplication-only board of `caging` is dealt at 5×5
- **THEN** some cage may carry a product above 31

### Requirement: A selected cell stands apart from a region fill

On a board of typed numbers whose parts take the region fills, the selected
cell's wash SHALL stand apart from every fill and from the grid line in both
schemes, so the cursor shows in a cage of any color.

#### Scenario: The cursor in a yellow cage in the dark scheme

- **WHEN** the player selects a cell of a yellow cage in the dark scheme
- **THEN** the cell is drawn in a wash the yellow fill and the grid line
  around it can be told from

### Requirement: A concept of the fill board is one module

Each concept the fill board offers a description (a clue location, a
painter layer, an ID segment kind, a deal step) SHALL be implemented in a
module of its own that registers with the code that runs it, so that adding
a concept adds a module and does not add a branch to a shared function.

#### Scenario: A new ID segment kind

- **WHEN** a description needs an ID segment kind the engine does not have
- **THEN** it is added as one new module, its line in the engine's registry
  and the compiler's check keyed beside it, which the typecheck demands, and
  no existing segment kind's module changes

### Requirement: A setting the params give is stated one way

A description SHALL state every setting its params give (a flag, a number or a choice, with its letter, its Custom field and what it gates) through one settings concept, and the description language SHALL NOT offer a second key for a setting of the same kind.

#### Scenario: A variation and a deal option

- **WHEN** one description has a modifier that adds a rule and an option that changes only the deal
- **THEN** both are stated as settings, differing in what they gate

### Requirement: A game ID is read and written by one codec

The params and description of a born game SHALL be encoded and decoded by one codec whose segment kinds are named for what they encode, and a byte layout upstream's IDs need SHALL be a property of a segment kind, never a segment kind of its own.

#### Scenario: An upstream ID with a quirk

- **WHEN** an upstream game ID with a layout only one game uses is loaded
- **THEN** it reads through a segment kind other games also use, with the quirk stated as that kind's property

### Requirement: Two spellings of one rule compile to one analysis

The description compiler SHALL analyze a rule by its structure, so that a rule written with a named set and the same rule written inline yield the same checks, bounds and refusals.

#### Scenario: A named set and its inline form

- **WHEN** two descriptions differ only in whether a rule's set is named or written inline
- **THEN** their rule-violation checks report the same violations on every partial board

### Requirement: A rule that cannot hold is refused, never a hang

A fill deal whose rules have refused a hundred answers in a row, none having held, SHALL be refused with a message naming the rule that broke most often, and SHALL NOT draw on to its retry bound.

#### Scenario: A rule false everywhere

- **WHEN** a description states a rule no board satisfies
- **THEN** dealing it fails, once the rules have refused a hundred answers, with a message naming the rule

### Requirement: A hidden clue kind is read by a technique

The description compiler SHALL refuse a fill description whose deal hides a clue kind that no technique reads, by `clue(kind, …)` or `clues(kind)` in itself or a definition it names, and that the answer's domain does not read, unless the kind means the answer's value at its cell (a given). The deal SHALL count a clue read where a firing binds the element it sits at, an element of the kind's own sort, or names it by its index in its kind.

#### Scenario: A kind only a removed technique read

- **WHEN** a description's deal hides a kind whose only reader is a technique the description no longer states
- **THEN** the compiler refuses it, naming the kind

#### Scenario: A corner's clue read through a corner binding

- **WHEN** a firing binds a cell and a corner, and reads the clue at the corner
- **THEN** the deal counts the corner's clue read, and no clue at the corner whose index is the cell's

### Requirement: The description's shape has one source

The shape of a game's description SHALL be stated once, in `description.schema.json`, and the TypeScript the compiler reads a description as SHALL be generated from it by every command that reads it, never committed, so that code reading a field the schema lacks fails the typecheck.

#### Scenario: Code reads a field the schema lacks

- **WHEN** the compiler reads a description field that the schema does not state
- **THEN** the typecheck fails, naming the field

#### Scenario: The schema changes

- **WHEN** a field's statement in the schema changes
- **THEN** the next command that reads a description regenerates the types, with no step to remember

### Requirement: A fill board's answer lives in slots of a sort

A described fill game SHALL state the sort its answer lives in (the cells or the edges), and the board, the deal, the codec, the drawing, the input and the hint SHALL read the answer through that sort, so that a game whose answer is on the edges, or is a partition of the cells stated as walls on the edges, is described without a second engine.

#### Scenario: A game whose answer is on edges

- **WHEN** a description states an answer on edges
- **THEN** it is dealt, drawn, played and hinted by the fill engine, as a cell game is

### Requirement: The candidate-note family is played from its descriptions

Solo, Salad, Group, ABCD, Undead, Magnets, Rome, Crossing and Map SHALL each
be dealt, drawn, played and hinted from its description on the fill board,
its directory under `src/games/` holding no TypeScript but tests, unless the
gap list sends a game to a later group of the route that builds what it
needs, naming the group.

#### Scenario: A moved game is its description

- **WHEN** a game of the nine has flipped
- **THEN** its directory holds its description and its `cases.yaml`, and no
  hand-written TypeScript

### Requirement: A born game with notes is walked over every unit it has

The candidate walk of a born game with notes SHALL read a value's places in
every unit of the board's space, rows, columns, diagonals and the blocks of
the partition among its units, beside the parts of each dealt partition a
rule holds distinct. A unit a modifier adds SHALL be a unit only of a board
the modifier is on. A partition among the units stated as `blocks(a, b)`
SHALL be cut by the engine from the board's sizes; a partition stated by
any other formula SHALL be refused.

#### Scenario: A single in a block or a diagonal

- **WHEN** a value has one place left in a block, or in a diagonal of a
  board with the diagonals' modifier on, and in no unit listed before it
- **THEN** the hint places it there, naming the block by its partition's
  name or the diagonal as a diagonal, and striping it whole

#### Scenario: A placed value's reach follows the modifier

- **WHEN** a value is placed with auto-pencil on, on a board in blocks with
  areas a rule holds distinct
- **THEN** it is struck from the notes of its row, column, block and area,
  and of its diagonal only where the diagonals' modifier is on, and the
  walk names those regions

#### Scenario: A board with no unit

- **WHEN** a born board with notes has no unit and no partition a rule
  holds distinct
- **THEN** the walk strikes a placed value from the notes its placing
  techniques strike it from, finds no hidden single, and finishes a board
  the ladder finishes
- **AND** its hint lists no hidden-single rung, which no step could take

#### Scenario: A partition by another formula is refused

- **WHEN** a description states a partition by a formula other than
  `blocks(a, b)` with each side a number or a size, or states one by
  formula that is not among its units
- **THEN** the description does not compile

### Requirement: A born game is graded on each of its scales

A born game whose description names scales besides its tiers SHALL run its
ladder, for a deal, a solve, a hint and a search alike, capped at the
board's tier and at the top of each other scale. Its deal SHALL keep only a
board that needs the asked tier and, on each other scale its ladder has an
entry of, the top of that scale: the scale's tier under its top, with the
asked tier, does not finish it. A board of a search tier SHALL be held on
the tiers alone.

#### Scenario: A board needs the top of the other scale

- **WHEN** a board of a game with a second scale is dealt at any tier but
  the search's
- **THEN** its ladder finishes it at the asked tier with the other scale at
  its top, and does not with the other scale a tier under its top

#### Scenario: A hint reads the other scale

- **WHEN** a hint is asked on such a board
- **THEN** the walk may take a technique of the other scale up to its top,
  and hints the board to the end

### Requirement: A born game's blocks may be dealt in equal parts

A born game's partition among its units MAY be dealt, the board's space
then taking its blocks from the board's clues. `deal.divide` with `equal`
SHALL tile the board with connected parts of that many cells, and a desc
whose parts of that partition are not all of that size SHALL be refused.
`deal.divide` MAY list several partitions, divided in turn, and the answer
SHALL be searched under them all.

#### Scenario: Jigsaw blocks and cages

- **WHEN** a born game whose blocks are divided into parts of the board's
  width and whose cages are divided after them deals a 5×5 board
- **THEN** five connected blocks of five tile it, every row, column and
  block holds 1 to 5 once, and no cage repeats a number

#### Scenario: Blocks walled, cages inset, diagonals stroked

- **WHEN** such a board is drawn, with the diagonals' modifier on
- **THEN** its blocks are drawn as walls, its cages as dashed outlines
  inset inside the squares with each cage's sum at its first square clear
  of the dashes, and each diagonal as a line corner to corner

#### Scenario: Blocks of unequal size are refused

- **WHEN** a desc of such a game writes a 4×4 board's blocks as one of
  eight cells and two of four
- **THEN** the desc is refused as malformed

### Requirement: A born game's clues may keep a symmetry the player chooses

A born game's deal MAY hide a clue kind at cells keeping a symmetry, one
named by what it keeps or the one a deal option's choice names. A clue
SHALL be hidden with the clues of its orbit still shown, and one a square of
whose orbit holds none SHALL not be shown.

#### Scenario: Givens closed under the chosen symmetry

- **WHEN** a board is dealt with any of Solo's eight symmetries chosen
- **THEN** every square the symmetry takes a given's square to holds a
  given

### Requirement: A deal option may be written by its choices' codes

A deal option with no letter SHALL write its choice's code in a full game
ID, after the modifiers' letters, and nothing for its default; reading an
ID, the default's code or none SHALL give the default.

#### Scenario: Upstream solo.c's symmetry suffix

- **WHEN** a board with the diagonals' modifier and 4-way mirror symmetry is
  written as a full game ID
- **THEN** the ID ends `xm4` and its tier, and `r2` or no suffix reads as the
  default 2-way rotation

### Requirement: A born game may be sized by its blocks

A born game whose blocks are `blocks(a, b)` of two sizes, the grid `a * b`
on a side, MAY be sized by them (`play.blocks`). Its params SHALL give the
blocks across and down, written as upstream solo.c writes them, `{b}x{a}`,
or `{b}` and a letter where the blocks are one square wide, and a bare
number SHALL read as that many both ways. The variation that deals the
blocks SHALL be on exactly where they are one square wide; only there SHALL
the board deal them, and its desc write them.

#### Scenario: Jigsaw read as upstream writes it

- **WHEN** the params `5j` or `2x3` are read
- **THEN** the first is a 5×5 board that deals its blocks, the second a 6×6
  board of blocks 3 wide and 2 tall that deals none and writes none in its
  desc

### Requirement: The Custom dialog of a board sized by its blocks

The Custom dialog of a board sized by its blocks SHALL offer the blocks
across and down, and after them the game mode, which folds the blocks into
dealt ones and back to the squarest blocks of the order.

#### Scenario: The game mode folds the blocks

- **WHEN** the Custom dialog's game mode is set to the dealt blocks on a
  `2x3` board, and back
- **THEN** the board is a 6×6 dealing its blocks, then `2x3` again, with any
  modifier left as it was

### Requirement: A partition a modifier adds is the board's only under it

A partition a variation adds to a born game's space, and the clues at its
parts, SHALL be divided, derived, written in the desc, read from it and
drawn only on a board with the variation on. A clue kind at parts SHALL be
read at the parts of the partition it names, whichever the board deals
first. A technique the variation adds SHALL be a rung of the hint only on a
board with it on.

#### Scenario: Killer's cages

- **WHEN** a board of a game whose Killer modifier adds cages and their
  totals is dealt with Killer off, and with it on
- **THEN** the first deals, writes and draws no cage and no total, and the
  second deals both, each total its cage's sum in the answer

#### Scenario: A hint on a board without Killer

- **WHEN** a hint is asked, or the board drawn, on a Solo board with Killer
  off
- **THEN** it reads no cage technique and draws no cage, and neither fails

### Requirement: A born board's rules and text read its own space

The live errors and the answer check of a born game SHALL read the board's
own space: the units its variations have, and its blocks, cut by its sizes or
dealt. Its text format SHALL wall the partition the board draws as walls,
the blocks where it has them, and print a part's clues after the row of the
part's first cell.

#### Scenario: A repeat in a block, and one on a diagonal without X

- **WHEN** two equal numbers stand in one block of a Solo board, in neither
  one row nor one column, and on another board two stand on a long diagonal
  with X off
- **THEN** the first breaks the Latin rule and the second breaks nothing

#### Scenario: A Killer board's text

- **WHEN** a 2x2 Killer board is printed as text
- **THEN** its walls are the blocks', and each row is followed by the totals
  of the cages that start in it

### Requirement: A stated wording names a unit by the board's unit

A born game's stated wording SHALL say `{unit}` as the board's unit holding
the cells it refers to: row, column, the blocks' partition by its name, or
diagonal.

#### Scenario: A block single

- **WHEN** Solo's hint places a number with one place left in a block
- **THEN** it says "No other cell in this block can be" the number

### Requirement: A part's clue may be written as upstream Solo writes it

A born game's `digits` segment of a clue kind at parts SHALL write each
part's clue at the part's first cell in reading order, and SHALL read it at
any cell of the part, refusing a desc that gives a part none or two. A
`blocks` segment with `counts: false` SHALL write a letter's repeats out,
never as a count, and either form SHALL be read.

#### Scenario: A Killer board's sums

- **WHEN** a Killer board's desc is written and read back, and then read
  with each cage's sum at its last cell, and with a cage given two
- **THEN** the first reads back byte for byte, the second reads the same
  totals, and the third is refused

### Requirement: A modifier may hide a kind whole and bound the board

A born game's `deal.hideWhole` MAY name a variation, `with:`, under which
the deal hides every clue of the kind, drawing the answer again until the
board finishes without it. A modifier MAY state `bounds` on the board's
size, as `play.bounds` states them, which a board with it on SHALL keep. A
clue at a part with no sign in `play.signs` SHALL be drawn as its number.

#### Scenario: Killer shows no given

- **WHEN** a board is dealt with Killer on, whose `hideWhole` names it
- **THEN** it shows no given number, its cages' totals drawn as plain
  numbers, and a board past Killer's bounds is refused with Killer's name

### Requirement: A born game's size may be a number

A size beyond the grid's MAY be a number setting (`kind: number, gives:
size`), which SHALL be written in a brief ID as its letter and the number,
read as its default where absent, and refused outside its range.

#### Scenario: The number of values

- **WHEN** the `counting` fixture's params `4x5k4`, `4x5` and `4x4k5` are
  read
- **THEN** the first writes back as it was, the second has 3 values, and
  the third is refused, saying the range

### Requirement: A born game may deal a clue one a value

A born game whose deal samples an answer SHALL derive a clue kind `per:
value` at each element for each value of the answer's domain, and its
`numbers` segment SHALL write and read each element's values in turn; no
other segment writes one. An answer built by the ladder with nothing laid
first SHALL be built on no clue.

#### Scenario: A line's count of each value

- **WHEN** the `counting` fixture deals a board of `k` values, and its desc
  is read back
- **THEN** each row and column holds one clue for each value, the count of
  it the answer holds, written rows then columns, each line's values from 1
  in turn; and a desc with a clue too many or too few is refused

### Requirement: A board of numbers may play its values as letters

A born board of numbers with `play.numbers.letters` SHALL draw each value,
its notes and a hint's word for it as a letter from A, offer a key a
letter, and take a letter of either case, or a digit, as the letter at its
place. A count SHALL still be said in digits.

#### Scenario: Typing B three ways

- **WHEN** a square of a `counting` board of three letters is selected and
  `b`, `B` or `2` is pressed
- **THEN** each enters B, and `d` or `4` enters nothing

### Requirement: A line's clues one a value are drawn in a margin before it

A born board's clue kind at lines `per: value` SHALL be drawn before each
line's start, a tile a value, value 1 furthest out, headed by each value's
glyph. A clue SHALL be red where the rules break it, hatched where a step
stripes its line, and outlined where a step's term names it. The compiler
SHALL refuse such a kind beside a list or labels at lines.

#### Scenario: Reading a count from the margin

- **WHEN** a `counting` board of three letters is drawn, and the walk's
  step that a line already holds all of a letter is shown
- **THEN** each count sits in its letter's tile before its line, A, B and C
  head the tiles, and the count the step reads is outlined, its line
  hatched through the margin

### Requirement: A clue in the margin before a line is marked done and printed

A clue one a value at a line marked done (`play.done`) SHALL be drawn gray.
A press on it SHALL mark it done, and Shift or Ctrl with Left or Up the
cursor's row's or column's clue for the value its square holds. The text
format SHALL print the clues before their lines as the board draws them,
each headed by its value.

#### Scenario: Marking a count done

- **WHEN** a count in the margin is pressed, or Shift-Left is pressed with
  the cursor on a square holding B
- **THEN** the pressed count is drawn gray, and the key marks the cursor's
  row's count of B

### Requirement: A born board's modifier bounds a size and lifts a tier's bound

A number size MAY state a `least` under a variation, refused below it while
the variation is on, naming the variation. A deal flag MAY state
`offBounds`, a tier's size bounds held only while it is off, a full ID past
them refused as having no such tier. `play.cornerCrosses` SHALL draw a
small cross at each corner inside the grid while its variation is on.

#### Scenario: ABCD's bounds on the counting fixture

- **WHEN** `4x4k3D` is read, and a full `2x2k2` ID at Easy with and
  without remove-clues
- **THEN** the first is refused, values must be at least 4 with no
  diagonal touching; the 2x2 is refused as no Easy puzzle with every clue
  showing, and not with clues hidden

### Requirement: A born board's answer may hold a value more than once in a unit

Where the answer declares a value a unit repeats (`answer.value.repeat`),
the ladder's marks and the candidate walk SHALL count it as many times as
the description says a unit holds it. A Latin sample SHALL be folded to the
domain: each value past its top reads as the top. A derived clue's meaning
MAY read a size the params give.

#### Scenario: The emptying fixture

- **WHEN** a `5k3` board is sampled, and its clues derived from the answer
- **THEN** each line holds 1 to 3 once and the empty square twice, each clue
  is a number up to 3, and the ladder never proves the board impossible

### Requirement: A born board's ruleset may choose the clue kinds it is dealt

A choice of a size (a ruleset) MAY name the clue kinds dealt on its boards
alone (`deals`). Such a kind SHALL be derived, hidden, drawn and written in
the ID only on a board of a ruleset naming it; elsewhere it SHALL hold no
clue, an ID segment of such kinds alone SHALL be neither written nor read,
and a stream SHALL read no code of it. A kind no choice names SHALL be
dealt on every board. A ruleset written by a code SHALL be written at its
default too, unless the code is empty.

#### Scenario: The emptying fixture's two rulesets

- **WHEN** a `5k3B` board is dealt, a `4k3` board's params written, and a
  `4k3S` desc read whose squares hold `O`
- **THEN** the first holds balls and no clue at a line's end, and its desc
  writes no slots; the params read `4k3S`; the desc is refused

### Requirement: A born board of numbers may have an empty square

A board of numbers whose answer repeats a value in a unit MAY declare it
the empty square (`play.numbers.empty`). It SHALL be typed by `X`, `-` and
`_`, never by its glyph's key, drawn as the engine's cross, and noted as an
X. The keypad SHALL offer the other values, then `X`, `O` and clear. A
placed empty square SHALL strike itself from its unit's notes only once the
unit holds every copy of it.

#### Scenario: The emptying fixture's empty square

- **WHEN** on a `5k3B` board `X` is typed into an open square, and `4` into
  another
- **THEN** the first holds the empty square drawn as a cross, and the
  second is unchanged

#### Scenario: The empty square's reach

- **WHEN** the empty square is placed with auto-pencil in an empty row of
  five whose units hold it twice, then placed again in the same row
- **THEN** the first placement strikes nothing from the row, and the second
  strikes it from the row's other three squares

### Requirement: A ball is the empty square struck from a square's notes

On a board with an empty square, `O`, `+` and `=` SHALL strike it from an
open square's notes, from every value where the square has none, and SHALL
put it back where it is struck, a square left noted every other value then
holding no notes. A square whose notes lack it, and a square holding the
clue kind `play.numbers.empty` names, SHALL be drawn in a ball, the clue's
in ink and the player's in the entry color; a square noted every other
value SHALL show no notes inside it.

#### Scenario: A ball typed and taken back

- **WHEN** on a `5k3B` board `O` is typed twice into an open square with no
  notes
- **THEN** after the first it is noted 1 to 3 and drawn as a bare ball, and
  after the second it holds no notes and no ball

### Requirement: A born board's ruleset may draw its values as letters

A ruleset of a board of numbers MAY draw its values as letters from A
(`letters` on its choice), every other ruleset's drawing numerals. A board
SHALL draw, offer, print, say and write each value as its ruleset draws
it, its empty square as `X`; a letter key and a digit SHALL each type the
value at its place on every board of the game.

#### Scenario: The emptying fixture's two rulesets drawn

- **WHEN** a `5k3S` board and a `5k3B` board are dealt and drawn, and `A`,
  `a` and `1` typed into an open square of each
- **THEN** the first draws its clues and givens as letters and offers `A`
  to `C`, `X`, `O` and clear; the second draws numerals and offers `1` to
  `3`; each key types 1 on both

### Requirement: A clue at a slot may say a value

A clue kind at a slot whose number is one of the answer's values (`glyph`)
SHALL be drawn and printed as that value's glyph.

#### Scenario: The emptying fixture's clues drawn as letters

- **WHEN** a `5k3S` board is drawn and printed
- **THEN** its clues at the lines' ends are letters, no numeral among them

### Requirement: A born board's ID may write its values as the board draws them

An ID stream MAY write its own kind's number as the board's glyph, one
character (`glyphs`), the kind a given or a clue with `glyph`; a stream at
slots MAY write them in an order of sides of its own (`sides`), and any
stream MAY end in a mark written wherever it is written (`after`). A glyph
SHALL be read only as the board's ruleset draws it, and only up to the
largest value its sizes give.

#### Scenario: Salad's IDs

- **WHEN** an ID upstream Salad's generator writes is read by the draft of
  Salad's description, in either ruleset, from 3x3 to 9x9 and 2 to 9
  symbols
- **THEN** it holds the border clues, balls and givens the hand-written
  game reads, and is written back byte for byte

#### Scenario: The emptying fixture's slots in Salad's order

- **WHEN** the `4k3S` desc `dAk,p` is read
- **THEN** its one clue is at the left of the first row

### Requirement: A born deal's hide may be whole under a ruleset

A hidden kind's `whole` MAY name a ruleset as it names a variation: on a
board of that ruleset within the bounds, the deal SHALL hide every clue of
the kind.

#### Scenario: The emptying fixture's Sight boards below 5x5

- **WHEN** ten `4k3S` boards, ten `5k3S` boards and ten `4k3B` boards are
  dealt
- **THEN** no `4k3S` board shows a given, and some board of each of the
  others does

### Requirement: A born board's number size may be bounded by a side

A number setting MAY be less than a side of the grid (`under`): a board
whose number is not SHALL be refused, saying so.

#### Scenario: The emptying fixture's values

- **WHEN** `4k4` and `5k4` are validated
- **THEN** the first is refused with "Values must be less than the grid
  size." and the second is not

### Requirement: A born board's ruleset may bound a tier on some sizes

A ruleset's choice MAY bound the boards of a tier, as a choice of the deal's
does, on a board whose number sizes are those it names (`sizes`) alone; a
full ID's board outside them SHALL be refused as having no such tier, named
by its size, its ruleset and those sizes.

#### Scenario: The emptying fixture's Normal Balls boards of two values

- **WHEN** `4k2Bdn`, `5k2Bdn`, `4k3Bdn`, `4k2Sdn` and `4k2Bde` are
  validated as full IDs
- **THEN** only the first is refused, with "No 4x4 Balls puzzle with 2
  values is Normal."

### Requirement: A born deal may weaken a clue before it goes

A hidden kind MAY be hidden `after` another at the same places: its clue at
a place SHALL be tried straight after that kind's clue there goes, and kept
while that clue is shown.

#### Scenario: The emptying fixture's balls

- **WHEN** the hide orders a `5k3B` board's clues, and hides from it
- **THEN** every ball comes straight after the number at its square, every
  number left shown keeps its ball, and some ball is left where its number
  went

### Requirement: A born deal may refuse a board a part of its ladder finishes

The deal MAY name techniques of its ladder and a value (`refuse`): a board
on which those techniques alone, with what runs on placing, place every
square of the answer holding that value SHALL be drawn again.

#### Scenario: The emptying fixture's empty squares

- **WHEN** a `5k3B` board shows every number, or is hidden from at its tier
- **THEN** the first is refused, as its empty squares fall with no number
  placed, and a board hidden from is kept

### Requirement: The hint walks a value a unit holds more than once

On a board whose answer repeats a value in a unit, the candidate walk SHALL
count a unit as holding every value where its cells' domains, with the
repeated value's copies, are as many as its cells, so a value with one
square left in a line is a hidden single there. The repeated value SHALL
never be placed as a single, naked or hidden: the description's techniques
place it.

#### Scenario: The emptying fixture's walk

- **WHEN** six `5k3B` boards are dealt and each hint plan is followed
- **THEN** every board is solved, some step is a hidden single, and the
  empty square is placed only by the description's techniques

### Requirement: The cull of a value a unit holds more than once is said as the unit's last

A placement of a value a unit holds more than once SHALL strike it from the
unit's notes only where it is the last copy the unit needs, said in the
words of the description's `steps.last` step, which the compiler requires of
a description whose answer repeats a value. A set whose values include it
SHALL say its cells account for every copy their line still needs.

#### Scenario: The emptying fixture's last empty square

- **WHEN** a `5k3B` board's plan places a line's last empty square while
  another square of the line still notes it
- **THEN** the next step strikes it there, in the `last` step's words

### Requirement: A hint calls a value as the ruleset draws it

Where the description's `words` does not name a value, the hint SHALL call
it a letter on a board whose ruleset draws letters, and a number elsewhere.

#### Scenario: The emptying fixture's two rulesets

- **WHEN** a hint is asked on a `5k3S` board and on a `5k3B` board
- **THEN** the first's opening speaks of every candidate letter, the
  second's of every candidate number

### Requirement: A ball's notes are drawn inside its ring

A square drawn in a ball that holds notes SHALL draw them inside the ball's
ring, clear of its stroke, and a hint's ring round them SHALL go round them
where they are drawn. Squares without a ball keep their notes' size.

#### Scenario: A given ball holding notes

- **WHEN** a Number Ball board's notes are filled in
- **THEN** a square whose clue is a ball shows its notes inside the ring, and
  the other squares' notes are as large as before

### Requirement: A born board's text prints its ball and its ruleset's clues alone

The text format SHALL print an open square holding the clue kind
`play.numbers.empty` names as `O`, and SHALL print no rim for slot clue kinds
the board's ruleset does not deal.

#### Scenario: A Number Ball board

- **WHEN** `5n3Bde:d1cO32b3aXa1d2b` is printed as text
- **THEN** its ball's square reads `O`, its cross `X`, and the grid has no
  rim of border clues

### Requirement: A born game's own strikes are steps as its words speak of them

A firing of a description's own technique that strikes notes SHALL be one
step a value where its steps say `shown: value`; one step a cell where its
words name the step's cell (`{ring}`), the values it strikes (`{struck}`)
or a fact's own terms; and otherwise one step for every cell whose notes are
written, and one for each cell without, as the library's strikes are.

#### Scenario: A technique whose words name neither cell nor value

- **WHEN** a counting board is walked under the reading that pencils every
  candidate in first, and a line holding all of a letter it counts strikes
  that letter
- **THEN** one step strikes it from every open cell of the line that notes it

#### Scenario: Salad's nearest square

- **WHEN** a border clue sees B first and the square nearest it notes A, B
  and C
- **THEN** one step strikes A and C from that square, "so A and C must go"

### Requirement: A born board of numbers may select a shape by a drag

Where the description's `play.select` names a shape, a drag from the square
selected for typing SHALL select the squares of that shape from it to the
square under the pointer, each highlighted as the selected square is. A
value typed SHALL go into every square of the selection as one move, a
given holding it passed over. A press or an arrow SHALL drop the selection.
A board of buttons SHALL refuse a selection.

#### Scenario: A diagonal typed at once

- **WHEN** the player selects a square, drags along a diagonal across a
  given 3 and releases, then types 3
- **THEN** one move places 3 on every open square of the diagonal, and
  Undo takes them all off

#### Scenario: A selection refused or noted

- **WHEN** the selection crosses a given 2 and the player types 3
- **THEN** nothing is placed
- **WHEN** the player types 3 in notes mode
- **THEN** 3 is noted on each square of the selection lacking it, or struck
  from every one where all note it

### Requirement: A born square board of numbers may let the player rule dividers

Where the description's `play.dividers` is set, on a square board of numbers
with line labels, a press in the labels' margin SHALL toggle a divider at
the gap between two labels nearest it, and `|` and `-` the one after the
cursor's column or row. A divider SHALL be drawn as a wall between its two
rows and between the same two columns. It SHALL be a move a save holds,
undone as any, and a restart SHALL take every divider away. A description
setting it elsewhere SHALL be refused.

#### Scenario: A divider ruled and taken away

- **WHEN** the player presses between the labels of lines 2 and 3
- **THEN** a wall is drawn between rows 2 and 3 and between columns 2 and 3
- **WHEN** the player presses there again, or undoes
- **THEN** the wall is gone

#### Scenario: A divider keyed

- **WHEN** the cursor is in column 2 and the player types `|`
- **THEN** the divider after column 2 is toggled, and with it the one after
  row 2

### Requirement: A born square board of numbers may let the player order its lines

Where the description's `play.order` is set, on a square board of numbers
with line labels, a label dragged along its margin SHALL carry its row and
the same column to where it is let go, and Shift with an arrow SHALL move
the cursor's column or row a place. The order SHALL be a move a save holds,
which a restart undoes. A description setting it off such a board, or with
a unit beyond the lines or a clue off the cells, SHALL be refused.

#### Scenario: A line dragged by its label

- **WHEN** the player drags the label of the first column to the third
  place
- **THEN** that column and the same row are drawn third, their labels and
  values with them

#### Scenario: A line moved from the keyboard

- **WHEN** the cursor is in the second column and the player types
  Shift+Right
- **THEN** that column and the same row move to the third place, and the
  cursor is still on them

### Requirement: A born board in an order is drawn and played where its lines are shown

On a board whose lines the player orders, every value, given, note, live
error, mistake and hint mark SHALL be drawn at the place its line is shown,
a square pressed or typed into SHALL be the one drawn there, and a line
being dragged SHALL be shown as selected. Where dividers are on, a press on
the labels SHALL toggle its divider on its release, and only where it never
dragged; a divider whose two lines an order parts SHALL be taken away.

#### Scenario: A broken rule after a reorder

- **WHEN** two squares of a row hold the same number and the lines are
  reversed
- **THEN** both numerals are drawn red in the last row, at the places their
  columns are shown

#### Scenario: A press on the labels that never drags

- **WHEN** the player presses between two labels and lets go there
- **THEN** the divider there is toggled on the release

### Requirement: A born board may label a rule's breach at its squares

Where the description's `breaches` labels a rule, each binding of the
rule's leading `forall`s that a board breaks SHALL be drawn as its labels,
each written small in red above or below the square its formula names, its
numbers as the board writes those values, and its squares SHALL NOT be
drawn in error for it. A square SHALL show the first label of each place.
Where a label reads a square still open, the breach SHALL be drawn at its
squares. A label the compiler cannot place SHALL be refused.

#### Scenario: A failed product labeled

- **WHEN** a group's table holds a·b = c and b·c = a, and c·c reads c while
  a·a reads b
- **THEN** `(ab)c` is written over the c of c·c and `a(bc)` under the b of
  a·a, in red, and no letter is red

#### Scenario: A label refused

- **WHEN** a label names no statement, its formula is no square, or a term
  of its text is no number
- **THEN** the description is refused

### Requirement: A born game's clue at the board may be derived from its answer

A clue at the board whose deal samples an answer SHALL be dealt as one
record for each value of every field but the last, in their values' order,
the last field read off the answer by the meaning `E = f(k)`. A meaning of
any other shape, or a key field whose values are no range of numbers, SHALL
be refused by the compiler. While the answer is built, the clue SHALL hold
no record.

#### Scenario: The totals of a board

- **WHEN** a `totaling` board is dealt and solved
- **THEN** its clue holds a record for blocks and one for discs, each
  counting the squares of the answer holding it

### Requirement: A born game's ID may write a clue at the board

The ID's `numbers` segment of a clue at the board the deal derives SHALL
write each record's last field, in the records' order, and a desc whose
value is past the field's range SHALL be refused.

#### Scenario: The totals written first

- **WHEN** a `totaling` board is dealt
- **THEN** its ID begins with the count of blocks and of discs, and reads
  back to the same board

### Requirement: A born game's clue at the board may be drawn as a row of counts

`play.counts` SHALL draw a clue at the board the deal derives beneath the
board, each record its value's piece and its count, the count in the error
color where the rules break the record and gray where every one of its
value is placed; the row SHALL be centered within the board's width. A
press on a record SHALL place its value as the value's key does.

#### Scenario: A pressed count places its value

- **WHEN** the cursor is on an open square of a `totaling` board and the
  disc's count is pressed
- **THEN** the square holds a disc

#### Scenario: A finished count

- **WHEN** every ghost of a `portraying` board's total is placed
- **THEN** the ghost's count is gray, and not in the error color

### Requirement: A row of counts may read in the player's style

`play.countStyle` SHALL offer the player a preference, under the key it
names, for how a count reads: Total, Remaining, Placed/Total, or
Left/Total, the last by default, every style fitting the same row.

#### Scenario: A count in each style

- **WHEN** a `portraying` board whose total of ghosts is 3 holds one ghost,
  drawn in each count style
- **THEN** the ghost's count reads `3`, `−2`, `1/3` and `2/3`

### Requirement: A born game's board of numbers may be drawn as pictures

`play.numbers.pictures` SHALL draw each value the player places by the
painter it names in place of its glyph: placed, as a piece filling its
square; noted, as a small piece in a two-by-two grid filling the square;
and in a row of counts, as its record's piece. The player's preference,
named by the description and pictures by default, SHALL draw the glyphs
instead, and `A` SHALL switch it.

#### Scenario: Pictures and letters

- **WHEN** a `portraying` board is drawn, and drawn again with the
  preference switched
- **THEN** a given ghost is drawn as a ghost and no `G`, then as a `G` and
  no ghost, and the row of counts likewise

#### Scenario: Notes drawn as pictures

- **WHEN** an open square of a `portraying` board is noted a ghost, a
  vampire and a zombie
- **THEN** it draws three small monsters, the first two side by side and
  the third beneath the first

### Requirement: A board of numbers may be drawn as arrows

A painter that points SHALL note its piece small on the side of its square
it points to, where every piece of the board points. An arrow SHALL be
drawn in the player's entry color, in ink where the puzzle gave it, and as
a note in pencil. Where `play.numbers.pictures` names no preference, the
board SHALL always be drawn as pictures, offer no preference for the
glyphs, and `A` SHALL switch nothing.

#### Scenario: Arrows noted on their sides

- **WHEN** an open square of a `pointing` board is noted each arrow in turn
- **THEN** each is three pencil strokes under a third of the square across,
  above its middle for up, below it for down, left of it for left and right
  of it for right

#### Scenario: A board that is only pictures

- **WHEN** a `pointing` board's preferences are asked for, and `A` is typed
- **THEN** none chooses pictures or glyphs, and the board is still pictures

### Requirement: A board whose every piece points is dragged by its way

Where every value the player places is drawn by a painter that points, a
press on an open square SHALL commit nothing; a drag from it SHALL choose
the value pointing along its dominant axis, across on a tie, previewed,
a way the square's domain lacks being none; the release SHALL place it,
or with the right button or in notes mode toggle its note on an empty
square. A release back on the square SHALL clear it, and one that commits
nothing SHALL be a tap.

#### Scenario: A drag places an arrow

- **WHEN** a `pointing` board's open square is pressed and dragged a
  square up and a little right, and released
- **THEN** the press makes no move and selects nothing, and the release
  places the up arrow there

#### Scenario: A drag back clears

- **WHEN** a square holding an arrow is pressed and released on itself
- **THEN** its arrow is cleared

### Requirement: A board whose every piece points is keyed by its way

On such a board each value SHALL be typed by the number pad digit of its
way (8 up, 2 down, 4 left, 6 right), its key labeled by an arrow. Enter
SHALL arm the selection for an arrow key, which places the value pointing
its way, and SHALL NOT switch notes; Space SHALL arm a note on an empty
square, or clear where a value is armed. An armed selection SHALL show a
`?`, in the entry color for a value and in pencil for a note.

#### Scenario: Keys by their ways

- **WHEN** the keypad of a `pointing` board is asked for, and 8 is typed
- **THEN** its keys are labeled ↑ ↓ ← → and send 8, 2, 4 and 6, and 8
  places the up arrow

#### Scenario: Enter arms an arrow key

- **WHEN** Enter is pressed on a selected open square, and then the left
  arrow key
- **THEN** a `?` shows in the entry color, then the left arrow is placed
  there and the selection does not move

### Requirement: A born game's board may show highlights the player switches

`play.highlights` MAY list highlights, each a formula on the values of a
cell, placed or given, and each a boolean preference by its key and name,
on unless it says off. The first listed that
holds SHALL take the cell: the goal's wash or the mistake's on its surface,
or, `faded`, its piece drawn quieter, one in error keeping the error's
color. Neither the rules, the live errors nor the hint SHALL read one.

#### Scenario: Arrows leading off the board

- **WHEN** a `pointing` board has two arrows leading off its top edge, one
  of them through the other, and two side by side pointing at each other
- **THEN** the three leading off are washed in the goal's wash, and the two
  pointing at each other are washed in the mistake's wash only once the
  loop preference, off by default, is switched on

#### Scenario: Lines joined to the edge

- **WHEN** a `leaning` board has a line meeting the edge and one inside that
  joins nothing to it, and the fade preference is switched on
- **THEN** the first is drawn quieter and the second in the board's ink

### Requirement: A picture's name is how a player is told its value

Each picture SHALL have a name, which the hint says its value by, with its
article ("can only be a ghost", "the struck ghost must go"), and the keypad
labels its key with, capitalized. A digit SHALL type the value it numbers
whatever the alphabet's letters.

#### Scenario: The keypad of a board of monsters

- **WHEN** the keys of a `sighting` board are asked for, and `1` and `3`
  are typed on an open square
- **THEN** they are labeled Ghost, Vampire, Zombie and Clear, and the square
  holds a ghost, then a zombie

### Requirement: The compiler refuses pictures a board cannot draw

The compiler SHALL refuse `play.numbers.pictures` naming a painter no
description may name, painting values that are not every value from 1,
beside an alphabet of another length, or holding A where the player may
switch the pictures for the glyphs, or beside a raised
value or an empty square.

#### Scenario: An alphabet holding A

- **WHEN** a `portraying` description's alphabet is `GAZ`
- **THEN** the compiler refuses it, since `A` switches the pictures

### Requirement: A board of notes no placement narrows offers no auto-pencil preference

A born game whose board has no unit and no technique run on placing SHALL
offer no preference to remove what a placement rules out, since a placement
rules out nothing.

#### Scenario: A board of monsters

- **WHEN** the preferences of a `sighting` game are listed
- **THEN** none of them removes what a placement rules out

### Requirement: The compiler refuses a step the walk never reads

The compiler SHALL refuse a board of notes' step worded under a name the
candidate walk reads on no board and no other step's clause speaks, since
the walk says its singles and its opening in the engine's words.

#### Scenario: A worded single

- **WHEN** a `boxing` description words a step `single`
- **THEN** the compiler refuses it

### Requirement: A born game's board of numbers may hold values only the deal places

`play.given` on a board of numbers SHALL name values, running on from one
another above every value the player places, that only a clue fixing a
cell holds: each SHALL be drawn by its painter whatever the player's
preference, printed as its glyph, offered no key and taken by no note, and
the keypad SHALL end below them. The answer's domain MAY differ from cell
to cell where such a clue narrows it, and the board's givens SHALL be the
values below them.

#### Scenario: A mirror on a board of monsters

- **WHEN** a `sighting` board with a mirror is drawn as pictures and again
  as letters
- **THEN** the mirror is drawn as the same lines both times, and its
  keypad offers a ghost and a zombie alone

### Requirement: A born game's derived clue may read a kind dealt before it

A clue a sampled deal derives whose meaning reads another clue kind SHALL
be handed the clues dealt before it, and the compiler SHALL refuse one
reading a kind dealt after it. A clue at the board read a binding whose
binding or fields read a clue kind, directly or through a definition,
SHALL be handed the clues dealt before it the same way.

#### Scenario: Sightlines through mirrors

- **WHEN** the `sighting` description lists its sightline numbers after
  its mirrors, and again before them
- **THEN** the first deals the numbers through the mirrors, and the second
  is refused

#### Scenario: Runs between walls

- **WHEN** an `opening` board is dealt, its list read along the runs a
  definition finds between its walls
- **THEN** the list holds each run's digits

### Requirement: A born game's ID may write slots side by side, a side backwards

An `id:` segment of a kind at slots, `numbers` or a stream, SHALL write
the slots side by side in the order `sides` names, each side left to right
or top to bottom, or the other way where it is named `backwards`, and the
compiler SHALL refuse a side named twice. The text format SHALL print a
row of counts beneath the grid, each record its value's glyph and count.

#### Scenario: Upstream Undead's clockwise numbers

- **WHEN** a `sighting` ID writes twelve numbers round a 3x3 grid as
  top, right, bottom backwards, left backwards
- **THEN** each number is read at the slot going round the grid clockwise
  from the top left, and the board writes back the same ID

### Requirement: A born game's first cells may be laid a cell at a time, each one of several values

A sample's `first` cells SHALL be laid either by a share and a symmetry
the settings give, or each cell alone at a `chance`, the board drawn again
until the share laid is within `within`; of a list of values, each cell
laid SHALL take one at random. A build on first cells SHALL read only the
clue kinds the answer's domain reads.

#### Scenario: Undead's mirrors

- **WHEN** the `sighting` fixture deals 4x4 boards, its mirrors laid at a
  chance of one in five within a tenth and a half of the squares
- **THEN** each board holds between two and eight mirrors, and both ways
  of mirror appear among them

### Requirement: A born game's deal may refuse its first cells and its board by tier

A first cells' `keep`, one formula or one a tier, SHALL draw the first
cells again before the build or the uniform draw unless it holds of the
clues they deal and the sizes, and the compiler SHALL refuse one reading a
kind the domain does not read. A deal's `keep` SHALL draw a board again unless it holds of the
clues its answer derives, before any is hidden. The compiler SHALL refuse
a keep by tier that leaves a tier out, and one that is no truth.

#### Scenario: Upstream Undead's sightlines and kinds of monster

- **WHEN** the `sighting` fixture deals boards with a keep on its first
  cells' longest sightline and one on its counts
- **THEN** no dealt board's sightline passes more squares than the keep
  allows, and every dealt board's counts hold as the keep says

### Requirement: A born game's build may fill sightlines first, each singled out by its numbers

A sample's `sightlines` SHALL, before the build, take each sightline
through the cells of a kind, the fewest squares first, and give its
undecided cells at random a filling whose two end clues no other filling
of them derives, until no more than the tier's `open` cells are undecided.

#### Scenario: Upstream Undead's get_unique

- **WHEN** the sightlines are laid on a 4x4 with no mirror
- **THEN** the first sightline's two numbers are those of its filling
  alone

### Requirement: A born game's tier may bound how often a rung fires

A technique's `most` SHALL make a board that the ladder at the
technique's own tier finishes only by firing it more often than that a
board of the tier above. The hint and the solve SHALL run the technique as
often as it fires.

#### Scenario: Upstream Undead's Easy passes

- **WHEN** a board of ghosts is solved at Easy with its sightline rung
  allowed one firing, and allowed none
- **THEN** the first is solved at Easy, and the second only at the tier
  above

### Requirement: A born game's clue at the board may be a list read a binding

A clue at the board the deal states records for (`deal.records`) SHALL be
dealt one record for each binding of its `for`, each field read off its
formula, a list field the answer's values along the ordered cells its
formula gives, and the records SHALL be held sorted, field by field, a
list shorter first and then member by member. A field read off no formula,
or a list field off anything but an ordered set of cells, SHALL be refused
by the compiler.

#### Scenario: Every line's digits

- **WHEN** a `listing` board is dealt and solved
- **THEN** its clue holds each row's and each column's digits, sorted

### Requirement: A born game's ID may write a list read a binding whole

The ID's `numbers` segment of a clue at the board read a binding SHALL
write every record whole, a digit a member, between commas, and read
records to the desc's end, held sorted however the desc orders them. The
compiler SHALL refuse the segment anywhere but last, and a list field
whose members are not digits.

#### Scenario: The digits written whole

- **WHEN** a `listing` board is dealt
- **THEN** its ID is each record's digits between commas, and reads back
  to the same clue in any order

### Requirement: A born game's answer may be drawn a value a cell

A deal whose sample is `uniform` SHALL draw each cell a value from 1 to the
top of the answer's domain at random, each alike, after its first cells,
whose values it lays on no other cell. The top SHALL be read with the
clues the first cells deal, where the domain reads them.

#### Scenario: A board drawn with nothing to steer it

- **WHEN** a `listing` board is dealt, whose list no build can read
- **THEN** a board is dealt, and the ladder finishes it

### Requirement: A born game's first cells may be what an opening leaves

First cells `opened` SHALL be laid on every cell an opening leaves: the
cells opened one at a time in a random order, tried before each opening
and after the last, until every two by two block holds an open cell and
the open cells are joined, the opening begun again where it tries every
cell and never gets there. Each try SHALL lay any cell whose block's other
three are open, opened or not.

#### Scenario: Upstream Crossing's walls

- **WHEN** `opening` boards are dealt at 5x4, 7x7 and 9x6
- **THEN** every two by two block of each holds a wall and an open square,
  and every open square has an open neighbor

#### Scenario: A layout the keep refuses

- **WHEN** `opening` boards are dealt at 7x7, its keep refusing a run
  longer than four squares
- **THEN** no board holds one, and layouts were refused before an answer
  was drawn on them

### Requirement: A born game's opening may keep a symmetry

With first cells `opened` under a `symmetry`, on where flag `when` is on
or always with no `when`, a cell the opening opens or lays SHALL open or
lay its orbit with it.

#### Scenario: Symmetric walls on a board even in a side

- **WHEN** `opening` boards are dealt at 7x6 with the symmetric flag on,
  and with it off
- **THEN** every board with it on is the same turned half round, and some
  with it off are not

### Requirement: A born game's deal flag may name the sizes with no board

A deal flag MAY state `noBoard`, a truth of the sizes. Where it holds and
the flag is on, params to deal a board from SHALL be refused as "No WxH
puzzle has" the flag's name in lower case; the same sizes with the flag
off, and params read from a game ID, SHALL NOT be refused for it.

#### Scenario: A symmetric 4x4 on the opening fixture

- **WHEN** `4x4Sde`, `4x4de` and `4x5Sde` are validated to deal from, and
  `4x4S` as read from an ID
- **THEN** only the first is refused, "No 4x4 puzzle has symmetric
  walls."

### Requirement: The compiler refuses an opening laid any other way besides

The compiler SHALL refuse first cells `opened` with a share, a symmetry
of their own, a chance or a bound, a `when` that is no flag the settings
give, and a `when` with no symmetry.

#### Scenario: An opening at a chance

- **WHEN** the `opening` description's first cells are given a chance
  beside their opening, and then a `when` naming a size
- **THEN** each is refused

### Requirement: A born game's ID may write a marker's cells as runs

The ID's `spans` segment of a cell's one-valued marker SHALL write every
cell in a run: a run of the marker's cells a letter, `a` one to `z` 26,
letters side by side adding, and a run of the other cells its length as a
number. It SHALL refuse runs past the board or short of it. The compiler
SHALL refuse the segment of a kind that is no one-valued marker.

#### Scenario: Upstream Crossing's wall runs

- **WHEN** a 9x4 `opening` ID writes 27 walls and then 9 open squares
- **THEN** it reads `za9`, and `yb9` reads the same walls

### Requirement: A born game's clue at the board may be drawn as a list

`play.list` SHALL draw a clue at the board whose records are lists beneath
the board, each record its members' glyphs, laid out as upstream crossing.c's
`draw_numbers` lays its numbers: in columns, as many rows deep as fit the
board's width, the slack spread between them. A record SHALL be struck and
gray where its meaning holds of the board as placed, and in the error color
where the rules break it. The text format SHALL print the list beneath the
grid, a line a length.

#### Scenario: A number read once, and one read twice

- **WHEN** a `listing` board's first row reads 1123, and then its second
  row reads 1123 too
- **THEN** 1123 is struck and gray, and then in the error color and not
  struck

### Requirement: A hint marks a record of a list where the list draws it

A hint's ring and outline on a record of a clue at the board SHALL go round
it where the list draws it, and no tile SHALL draw them. The compiler SHALL
refuse a list naming no clue at the board the deal derives, or one whose
records are not one list each.

#### Scenario: A step reading a number

- **WHEN** a step of a `listing` board rings the number only one line fits
- **THEN** the ring goes round that number in the list, and none is drawn
  on the grid for it

### Requirement: A born game's typing may go along its list's sites

`play.along` SHALL make a value typed on a board of numbers move the
selection to the next square of the site it is filling, a site being the
ordered cells a binding of `deal.records` reads a record of the list off.
It SHALL NOT move for a note, a clear or with the `advance` preference off,
and after a site's last square a selection the pointer placed SHALL be put
away.

#### Scenario: A whole number after one press

- **WHEN** the first square of a `running` board's three-square row is
  pressed and its three digits typed
- **THEN** each digit fills the next square, and after the last no square
  is selected

#### Scenario: A value the square holds already

- **WHEN** a square holding 8 is selected and 8 is typed
- **THEN** no move is made and the selection moves on

### Requirement: The way typing goes along a site is the player's

On a board typed along its list's sites, the way the selection moves, a
row's or a column's, SHALL be set by the arrow last pressed, snapped to the
one site through a square that lies in one, and turned by a second press on
a square selected for typing that two sites cross; a second press elsewhere
SHALL put the selection away, as on any board of numbers.

#### Scenario: A second press turns the way

- **WHEN** a square where a row and a column cross is pressed twice and a
  digit typed
- **THEN** the selection moves down the column

### Requirement: A born game's list may be written whole into a site

On a board typed along its list's sites, a press on a record of the list
SHALL write it into a site through the square selected for typing that it
fits, or else pick it up, or put it down where it was held. A record SHALL
fit a site as long as it, agreeing with every value placed there, and read
along no other site; where both sites through the square take it, the one
holding more values SHALL, a tie going the selection's way. In notes a
press on a record SHALL only hold it.

#### Scenario: The run more written in takes it

- **WHEN** a `running` square where an empty row crosses a column holding
  one of 813's digits is selected, the way the row's, and 813 is pressed
- **THEN** 813 is written down the column

### Requirement: A held record is dropped into a site or put down

A press on a square of a site a held record fits SHALL write it there and
leave the square selected; a press on an open square it fits no site
through, or a value or clear typed, SHALL put it down; a press on a fixed
square, a right press and an arrow SHALL leave it held.

#### Scenario: A press where it cannot go

- **WHEN** the four-digit number of a `running` board is held and a square
  of three-square runs is pressed
- **THEN** nothing is written, no number is held, and the square is
  selected

### Requirement: A born game's sites through the selection are washed

On a board typed along its list's sites, the sites through the selection
SHALL be washed, the row's and the column's each its own color, unless the
`wash` preference is off or a hint shows. A held record's sites SHALL be
washed: the one it is read along, else every one it fits, its values
previewed on the empty squares where one site alone takes it.

#### Scenario: A number one run takes

- **WHEN** the one four-digit number of a `running` board is held
- **THEN** the four-square column is washed and the number's digits are
  previewed down it

### Requirement: A born game's list may also be its reference aid

Where `play.along.panel` names what a record and a site are called, the
game SHALL offer the list as its reference aid, titled by the record's
plural, its records grouped by length: each placed or in conflict as the
list strikes or reddens it, fitting where a press on it would write it in,
and ruled out otherwise. A pick SHALL do what a press on the record in the
list does.

#### Scenario: Nothing selected

- **WHEN** no square of a `running` board is selected for typing
- **THEN** every number that fits some run is offered as fitting

#### Scenario: The numbers that fit the selection

- **WHEN** square 0 of a `running` board, on a two-square row and a
  four-square column, is selected for typing
- **THEN** the Numbers panel says the two-digit numbers and the four-digit
  one fit, and every three-digit number is ruled out

#### Scenario: A pick writes a number in

- **WHEN** the first square of a three-square run is selected and a number
  that fits it is picked in the panel
- **THEN** the number is written along the run, as a press on it in the
  list would write it

### Requirement: A born game's build may fall back on a value where none fits

Where `sample.fallback` names a value, a build SHALL give it to an
undecided cell its placements leave no value, whether or not the cell's
domain holds it while the answer is built, and SHALL go on building. A
build that gives it to more cells than its `most`, a number or a formula
of the board's sizes, SHALL be thrown away.

#### Scenario: A goal where no arrow fits

- **WHEN** a `merging` board is dealt
- **THEN** its answer holds at least one goal, and no more than one in 25
  of its squares or one

#### Scenario: Too many goals

- **WHEN** `merging` boards of 36 and 40 squares are dealt
- **THEN** some builds needing a second goal are thrown away

### Requirement: A born game's partition may be merged on its answer

Where `deal.merge` names a dealt partition, it SHALL be a part a cell while
the answer is drawn; then each two neighboring cells, in a random order,
SHALL have their parts joined wherever the answer, its clues derived on the
joined partition, is still an answer. The compiler SHALL refuse a merge of
no dealt partition, and one beside a grow or a divide.

#### Scenario: Areas no two of which could join

- **WHEN** a `merging` board is dealt and solved
- **THEN** each area holds each arrow at most once and a goal alone, and
  any two neighboring areas joined would hold an arrow twice or a goal
  with another square

### Requirement: A born game's hint may say a value with the verb a cell takes it by

`words.be` MAY name the verb a cell takes a value by; the candidate walk's
own sentences SHALL then say a value with that verb and no article.
`words.note` MAY name what a struck value is called, which the walk's
strikes SHALL say in place of the value alone.

#### Scenario: A square that can point only one way

- **WHEN** a Rome hint places the one arrow left in a square with marks
- **THEN** its sentence says the square must point that way, with no
  article before the way

#### Scenario: A struck way

- **WHEN** a Rome hint strikes, from the rest of an area, a way a square
  of it was just given
- **THEN** its sentence says the struck mark of that way must go

### Requirement: A hint says why a distinct part must hold a value

Where a description's parts are distinct and its `steps` word
`hiddenSingle`, a hidden single in a part SHALL be said with that step's
words, the part striped and its size a term, so a sentence can say why the
part must hold the value: it has as many cells as values, or its cells can
take no more values between them than it has cells. The compiler SHALL
refuse a `hiddenSingle` step that marks anything but the part's stripes.

#### Scenario: An area of three at the board's edge

- **WHEN** a Rome hint places the one arrow only one square of a
  three-square area on the left edge can still point
- **THEN** its sentence says the area's three squares can point only three
  ways between them, and the area is striped

### Requirement: A born game's partition may be dealt as dominoes

Where `deal.divide` names a dealt partition with `dominoes`, the board
SHALL be tiled at random by parts of two neighboring cells, one cell alone
where its area is odd, before the answer is drawn, and an answer the deal
builds SHALL be built on it. The ID's `pairs` segment SHALL write it as a
letter a cell, where its partner lies or `*` alone, and SHALL refuse two
cells that do not name each other or a partner across the board's edge.

#### Scenario: An odd board

- **WHEN** a 5x3 `tiling` board is dealt
- **THEN** every part is two neighboring cells but one, which is alone,
  and its answer holds a 1 and a 2 in each domino

#### Scenario: A pair round a row's end

- **WHEN** a `tiling` ID names the last cell of the top row and the first
  of the next as each other's partner
- **THEN** the ID is refused

### Requirement: A born game's clue one a value may be of some values, at a line's two ends

A clue kind whose `per` lists values SHALL be dealt, written and read for
those values alone. Where `play.ends` lays them, a line's clues of `start`
SHALL be drawn before its start and of `end` past its end, each end's
values headed in its corner, a press or Shift with the arrow toward an end
marking that end's clue done. The `numbers` segment's `alphabet` SHALL
write a value a character, `byValue` a value at a time.

#### Scenario: Counts at both ends

- **WHEN** an `ending` board is drawn
- **THEN** each line's count of 1s stands before it and of 3s after it, and
  no count of 2s is drawn, dealt or written

#### Scenario: The ID a character a count

- **WHEN** an `ending` 4x4 board is written
- **THEN** its ID is the columns' and rows' 1s, then their 3s, four
  characters a run, each run closed by a comma

### Requirement: A born game's dealt part may be played whole

Where `play.whole` names a dealt partition, a value placed in one square of
a part, by any edit, SHALL write each other open square of it `others` of
that value, and emptying one SHALL empty them. A `click` given by button
SHALL go round empty and that button's values from the square pressed, and
SHALL leave a square holding a value its list does not name. A build's
`count` SHALL give its value to that many first cells, and `prefer` each
later cell the first value it may hold.

#### Scenario: A magnet turned round

- **WHEN** a `poling` domino's left end is clicked twice
- **THEN** it holds a 3 there and a 1 at the other end, and a third click
  empties both

#### Scenario: A neutral tile is the right button's

- **WHEN** a `poling` domino holding two 2s is clicked with the left button
- **THEN** nothing changes

#### Scenario: A few neutral tiles first

- **WHEN** a `poling` 4x4 board is dealt, its build laying a tenth of the
  squares 2s and then preferring a 1
- **THEN** its answer holds two 2s, one domino's, and every other domino
  is a magnet

#### Scenario: A placed tile is drawn as one

- **WHEN** a `poling` domino holds a 1 and a 3
- **THEN** its + half, red, reaches the line where its − half, ink, begins,
  and a domino of 2s is drawn green at both ends, each with its cross

### Requirement: A press past a button's last value may strike a note

Where `play.click.strike` names a button and its last value, a press of it
on a square holding that value SHALL empty the square's part and strike the
value from each open square's notes; on a square whose notes leave the value
out it SHALL give the value back. A part whose open squares hold just the
other values SHALL be drawn as the strike's glyph once across it, in pencil,
in place of their notes.

#### Scenario: Upstream Magnets' `?`

- **WHEN** a `poling` domino is pressed twice with the right button
- **THEN** both ends are empty, noting + and − alone, and one `?` is drawn
  across the domino; a third press clears their notes

#### Scenario: The player's own note

- **WHEN** a `poling` square noting + alone is pressed with the right
  button
- **THEN** it notes + and neutral, and its domino's other end is unchanged

### Requirement: A born game's clue at an edge may be a horseshoe

A born game's clue at an edge valued by which of its two cells holds the
other, 1 the cell above or left, 2 the other and 0 neither, MAY be drawn
as a horseshoe in the gap (`shoe`): its open side SHALL face the cell that
holds and its rounded side the cell held, nothing SHALL be drawn where it
is 0, and a 0 that breaks its meaning SHALL be drawn as a cross in the
error color.

#### Scenario: A horseshoe opens toward the holder

- **WHEN** a `holding` board has {A} above the empty set
- **THEN** the horseshoe between them opens upward, and none is drawn
  between {A} and {B} beside it

#### Scenario: A missing horseshoe breaks

- **WHEN** the empty set is placed beside {B} with no horseshoe between
- **THEN** a cross is drawn in the error color in their gap

### Requirement: A born game's notes may be full from the deal

A born game's candidate notes MAY be declared full: what each open cell
can still hold, never a cell left unnoted. Every open cell's notes SHALL
be its domain as dealt, and again wherever its value is cleared; a move
that leaves a cell one note SHALL place that value there; a strike that
would leave an open cell no note SHALL leave its notes as they were. The
game SHALL offer no hint-notes preference and no Mark-all.

#### Scenario: Narrowed to one set

- **WHEN** a `holding` square's notes are struck down to {A}
- **THEN** the square holds {A}

### Requirement: A value placed on full notes leaves every cell it rules out

On a born board whose notes are full, a value placed, given or settled
SHALL be struck from every cell it rules out as it is placed, a given's
from the deal, and a cell it leaves one note SHALL hold that value in turn.
Clearing a value SHALL NOT give it back to the cells its placing struck it
from. The hint SHALL have no step that notes a cell, strikes a placed
value or places a cell's last value.

#### Scenario: Placed, and gone from the rest

- **WHEN** a `holding` square's notes are struck down to {A}
- **THEN** no other square can hold {A}

#### Scenario: A given set is in no square's notes

- **WHEN** a `holding` board is dealt with {B} and {} given
- **THEN** each open square's notes are {A} and {A, B}

#### Scenario: A set cleared

- **WHEN** a `holding` square's set {B} is cleared, on a board with no set
  given
- **THEN** its notes are every set again, and {B} stays struck from the
  other squares

### Requirement: A born game's value may be drawn as its features

A born board of numbers whose notes are full MAY declare each value a set
of features, each drawn as its letter in a fixed slot of the square. A
placed value SHALL draw each feature it has as its letter and a cross in
each other slot; an open square SHALL draw a feature's letter where every
note has it, a cross where no note has it, and nothing in the slot
otherwise. The compiler SHALL refuse features over notes not kept full, or
beside another way of drawing the values.

#### Scenario: A placed set's letters

- **WHEN** a `holding` square holds {A}
- **THEN** its first slot shows A and its second a cross

#### Scenario: What the notes agree on

- **WHEN** a `holding` square's notes are {A} and {A, B}
- **THEN** its first slot shows A and its second shows nothing

### Requirement: A born game's features are played on their slots

On a born board whose values are features, a press on a slot, or Enter at
the cursor's slot, SHALL take its feature from undecided to present, from
present to absent and from absent to undecided, and the right button or
Space SHALL go the other way round. Present SHALL leave the square the
notes that have the feature, absent those that lack it, and undecided SHALL
give back the other half, each among the sets the square's other decided
features allow. A square left one note SHALL hold it.

#### Scenario: Present, then absent

- **WHEN** the player presses A on a `holding` square that can hold every set,
  and presses it again
- **THEN** its notes are {A} and {A, B}, and then {} and {B}

#### Scenario: A set ruled out given back

- **WHEN** a `holding` square holds {A}, placed after {A, B} was struck, and
  the player presses its B
- **THEN** its notes are {A} and {A, B}

### Requirement: A born game of features is played from slot to slot

On a born board whose values are features, the arrows SHALL move the cursor
from slot to slot across the squares, an erase key SHALL make the cursor's
slot undecided, and a drag SHALL carry a press on to each slot that held
what the pressed one did. Such a board SHALL type no value, and SHALL offer
no keypad, no pencil mode and no preference that acts on typing.

#### Scenario: The arrows cross from square to square

- **WHEN** the cursor is on a `holding` square's B and the player presses
  the right arrow
- **THEN** the cursor is on the A of the square to its right

#### Scenario: No keypad

- **WHEN** a `holding` board is in play
- **THEN** it offers no key to type a set with, and no Marks key

### Requirement: Check & Save on a born board of features marks the wrong slots

On a born board whose values are features, Check & Save SHALL draw red
each slot whose letter or cross the square's value or notes decide against
the answer, in place of the square's outline, and SHALL outline a square
whose notes leave its answer out with no slot decided wrongly, unless its
answer is placed elsewhere, the one mistake. Clearing the mistakes SHALL
give such a square every value of its domain no square holds. The compiler
SHALL refuse more than four features.

#### Scenario: A wrong set's letters

- **WHEN** a `holding` square whose answer is {A} holds {B}, and the player
  checks
- **THEN** its B and its cross where A goes are red, and it has no outline

#### Scenario: Notes cleared of a mistake

- **WHEN** a `holding` square whose answer is {A, B} has notes {} and {A},
  {B} given elsewhere, and the player clears the mistakes
- **THEN** its notes are {}, {A} and {A, B}

#### Scenario: A wrong set's strike is not a second mistake

- **WHEN** a `holding` square whose answer is {A} holds {A, B}, which strikes
  {A, B} from the square whose answer it is, and the player checks
- **THEN** the one mistake is the wrong set: the board's strike is not
  counted, and the other square's B, decided absent by it, is not red

### Requirement: A born hint's strike on a board of features is shown as slot presses

On a born board whose values are features, a hint's strike SHALL be shown
as presses on the square's undecided slots, each to present or absent,
each striking only notes the step strikes; and a strike of part of a hint
step's notes SHALL keep the hint on its step, shrunk to the rest. A strike
that no such presses make SHALL be made on the band of every value. A
placement SHALL be shown as the strike of the square's other notes, kept
on its step until the square holds the value.

#### Scenario: A strike as two presses

- **WHEN** the hint strikes {} and {A, B} from a `holding` square that can
  hold {}, {A} and {A, B}
- **THEN** its gesture presses A to present and B to absent, and the first
  press keeps the hint on its step

#### Scenario: A strike made on the band

- **WHEN** the hint strikes {A, B} alone from three `holding` squares
- **THEN** its gesture puts each square in focus by its badge and presses
  {A, B} on the band, then gives back the focus the player had

### Requirement: A born board of features may show every value as a band

A born board whose values are features and which declares `play.band`
SHALL draw every value beneath it, gray once a square holds it and red
where two do. A press on a value SHALL spotlight the squares that can
still hold it, and a second press put the spotlight out. The values a
hint's step strikes SHALL be crossed out on the band, corner to corner in
their own ink, as every strike is. The compiler SHALL refuse a band on a
board not of numbers, or beside a list or counts.

#### Scenario: A hint's strike on the band

- **WHEN** the hint strikes {} and {A, B} from a `holding` square
- **THEN** "__" and "AB" are crossed out on the band, and no other value

#### Scenario: A spotlight

- **WHEN** the player presses {A, B} on a `holding` board's band
- **THEN** the squares that can still hold {A, B} are washed, and a second
  press puts them out

### Requirement: A born band strikes from the square in focus

On a born board with a band, a square SHALL be put in focus by its badge,
in the gap above it, or by the keyboard entering the band. While an open
square is in focus, the band SHALL strike each value its notes rule out,
and a press on a value, or Enter on it, SHALL strike it from the square
or give it back.

#### Scenario: A strike from the square in focus

- **WHEN** a `holding` square is in focus and the player presses {A, B} on
  the band
- **THEN** {A, B} is struck from its notes and on the band, and a second
  press gives it back

#### Scenario: The keyboard into the band

- **WHEN** the cursor is on the board's bottom row and the player presses
  Down
- **THEN** the cursor is on the band, the square it left in focus, and Up
  from the band's top row takes it back to the board

### Requirement: A born game's answer may hold every value once

A deal whose sample is `once` SHALL place every value of the answer's
domain on one cell each, in a random order, and derive the clues from that
answer.

#### Scenario: Every set once

- **WHEN** `holding` boards are dealt on several seeds
- **THEN** each answer holds each of the four sets once, and the answers
  differ

### Requirement: A born game's ID may write a record a cell as upstream Subsets does

The `records` segment SHALL write, where it names them, a cell with no
clue as `hidden`, a number one less than its value (`from: 0`), and a
comma between two records rather than after each (`closed: false`). A side
clue valued 0 to 2 at every edge SHALL be written as the side's letter at
the end it names, 1 its first and 2 its second, and an edge named from both
ends SHALL be refused. The compiler SHALL refuse `from: 0` with no
`hidden`, and a `hidden` that reads as a number, a side or a comma.

#### Scenario: Upstream's Subsets ID

- **WHEN** the `holding` board {A} {B} over {} {A, B}, {A} hidden, is
  written
- **THEN** its ID is `_D,2,0,3UL`, and it reads back to the same board

### Requirement: A born hint says a value of features by its letters

On a born board whose values are features, a hint SHALL say a value as the
letters of its features in braces ("{A,C}"), and a value with none as the
words the description gives it (`none`), "{}" where it gives none. A
value said with its own article SHALL take no second one, and where it names
a struck note SHALL say so ("the struck empty set"). A strike whose presses
go one way SHALL be said as their letters, of the notes still live.

#### Scenario: A strike said as its presses

- **WHEN** a Subsets hint strikes every set that lacks A or D from a square
- **THEN** its words end "so A and D must be present"

#### Scenario: The empty set struck alone

- **WHEN** a Subsets hint strikes the empty set alone from a square
- **THEN** its words end "so the struck empty set must go"

### Requirement: A born board held distinct whole is a part the walk reads

Where a born game's rules hold every cell distinct
(`distinct(value(c) over c in cells)`), its hint SHALL read the whole board
as one part, as it reads a row, and place a value with one cell left on the
board there, in the words the description gives a part's hidden single.

#### Scenario: A set with one square left

- **WHEN** only one Subsets square can still hold {A}
- **THEN** the hint places {A} there, saying "None of the other squares can
  still be {A}, so this square must be {A}."

### Requirement: A born board's cells may be the parts of a partition of squares

A born game's cells MAY be the parts of a partition of squares the board
deals (`space.parts`): its rules, notes and hint SHALL read the parts,
numbered by their first squares, and a relation `sides` SHALL read the
parts sharing a side with each. Its deal MAY grow the partition from
scattered squares (`deal.divide`'s `seeds`), and its ID MAY write it as
upstream map.c's edge list (`borders`).

#### Scenario: An upstream Map ID read as a board of parts

- **WHEN** the `mapping` fixture reads the 5x4 ID `bbebeacacfb,031a12` of 6
  regions
- **THEN** its regions are, reading the squares, `0 1 2 3 4 / 0 0 0 3 4 /
  0 0 0 5 5 / 0 0 0 5 5`, the first borders the second, third, fourth and
  sixth, and every region but the fourth holds its given color

#### Scenario: A board grown from seeds

- **WHEN** a board of 8 regions on 5x5 squares is dealt
- **THEN** it has 8 cells, and its answer colors no two that share a side
  alike

### Requirement: A born board of parts is drawn over its squares

A board of parts SHALL be drawn over its squares, each painted in its
part's value's surface, the borders between parts drawn, and a square
where two parts meet on opposite corners split along its diagonal between
them, chosen as upstream map.c chooses, seeded by the board's ID. An open
part's notes SHALL be dots on each of its squares, a value a row.

#### Scenario: A smoothed map

- **WHEN** the `mapping` fixture draws the 5x5 ID
  `dabbaaaacadbabbedac,a23a01`
- **THEN** it splits the three squares upstream's Map splits, each half in
  its part's color

### Requirement: A born board of parts shows a part's mistakes and clashes

A mistaken part SHALL be outlined red on each of its squares, and two
neighboring parts the rules find clashing SHALL show a diamond at a point
of the border they share.

#### Scenario: Two clashing borders

- **WHEN** the first region of that board is colored as the fourth and the
  sixth are
- **THEN** a diamond is drawn on each of the two borders the first shares
  with them, and nowhere else

### Requirement: A born board of parts is played on its squares

A tap on a board of parts SHALL select the part of the square's triangle
it lands in, and an arrow SHALL move the cursor a square and select the part
of the triangle on the side the arrow points to; a value or note typed SHALL
go to the selected part. The selection SHALL be drawn as a band inside the
part's border, and while notes are typed as a corner in a square of it.

#### Scenario: A split square's two parts

- **WHEN** the player taps the bottom of the `mapping` board's square
  split between its first and second regions, and types a color
- **THEN** the first region is selected and takes the color

### Requirement: A born board of parts shows a hint's marks on its parts

On a board of parts, a hint's ring SHALL be drawn round the part's label
point, inside the part; a part the step reasons from SHALL be outlined by a
dashed line set in from its border; a note the step strikes SHALL be
crossed on each square that dots it. A hint's gesture SHALL press each part
where a press selects it.

#### Scenario: A hint played by its gestures

- **WHEN** the hint's steps on a `mapping` board are each played by the
  presses and keys of its gesture
- **THEN** each leaves the board as its move does, to the board's end

### Requirement: A born board of parts offers upstream Map's display preferences

A board of parts SHALL offer upstream map.c's two display preferences by
their keys: `show-numbers`, which draws each part's number at its label
point and makes a hint's ring go round it, and `stipple-style`, Small or
Large, which draws the notes' dots small or large. Both SHALL be off, and
Small, by default.

#### Scenario: Numbers and large dots

- **WHEN** a `mapping` board is drawn with `show-numbers` on and
  `stipple-style` Large
- **THEN** each region's number is drawn at its label point, and an open
  region's notes are dots a quarter of a square across in radius

### Requirement: A key that places a color is painted in it

Where a born board's value is drawn as a picture that is a color alone, the
keypad's key for it SHALL be painted in that color and labeled by the
character it sends.

#### Scenario: The four colors' keys

- **WHEN** the `mapping` fixture's keypad is shown
- **THEN** its keys 1 to 4 are painted pink, yellow, teal and violet

### Requirement: A born board's values may be carried by a drag

Where a born board of numbers carries its values (`play.carry`), a press
SHALL pick up the value of the cell under it, or its notes where it holds
none, and draw it under the pointer; the release SHALL put it on the open
cell it is let go on, or with the right button or while notes are typed
toggle the value carried as a note on an empty one. A release that changes
nothing SHALL select as a tap. The compiler SHALL refuse a carry where a
press and a drag are another input's.

#### Scenario: A given's color carried to an open region

- **WHEN** the player drags from a given region of the `mapping` board to
  an open one
- **THEN** the open region takes the given's color, and no selection shows

#### Scenario: A right drag notes the color

- **WHEN** the player drags a colored region onto an empty open one with
  the right button
- **THEN** the empty region's note of that color is toggled

#### Scenario: A carry that changes nothing selects

- **WHEN** the player presses an open region and lets go on it
- **THEN** the region is selected, and nothing is placed

### Requirement: A born deal may keep a value's last clue

Where a hidden kind is hidden `last`, the deal SHALL hide one of its clues
only while another of the same value stays shown, in every set of clues
the hide or a search tier's strip accepts, so each value the answer gives
the kind keeps a clue.

#### Scenario: Every color of the answer is given

- **WHEN** a `mapping` board is dealt at either tier
- **THEN** each color its answer uses is the color of a given region

### Requirement: A division sampled as walls is mended until the ladder finishes

Where a fill game's answer is a partition sampled as walls, the deal SHALL
mend a division its ladder leaves unfinished by dividing again, whole, the
parts round where the ladder stopped, keeping each step unless it leaves
the board further from finished, so that a board whose random divisions
the ladder almost never finishes is still dealt. A mended part SHALL keep
the size the division gives it.

#### Scenario: A 9x9 Palisade board is dealt

- **WHEN** a 9x9 board in parts of three is dealt at the lowest tier
- **THEN** a division is returned whose walls the ladder places every one
  of, every part three squares, within the deal's bar

### Requirement: A division may be into parts that hold no ring

A fill game's division into equal parts SHALL be able to ask that no part
hold a ring, its squares joined edge to edge a tree, for a ladder that joins
squares only through a last way to grow: a drawn division's ringed parts are
divided again with their neighbors until none is left, and the draw is
refused where that fails.

#### Scenario: An 8x8 board in eights is divided into trees

- **WHEN** an 8x8 board is divided into parts of eight that are trees
- **THEN** every part holds eight squares in one piece and none holds four
  in a square or goes round a square outside it

### Requirement: A division may be into rectangles, stretched by a setting

A fill game's division SHALL be able to cut the board into rectangles of
two squares or more, as upstream Rectangles draws them: a base grid tiled
at random, its lone squares merged into a neighbor, then stretched to the
board's size by a decimal setting the description names, which an ID
writes in its full form alone and only where it is not 0.

#### Scenario: A stretched board has fewer, larger rectangles

- **WHEN** 12x12 boards are divided into rectangles, unstretched and
  stretched by 1
- **THEN** every part is a rectangle of two squares or more, and the
  stretched boards have fewer than half as many

#### Scenario: The stretch is written in the full ID alone

- **WHEN** an 8x10 board stretched by 0.5 is written
- **THEN** its full ID reads `8x10e0.5` before its tier, and its short ID
  `8x10`

### Requirement: A kind dealt one in a group is moved at the search tier while another answer stands

Where a fill game deals a clue kind one in each group of its answer
(`deal.oneIn`) and its last tier is the search's, its deal SHALL, where
the search finds an answer other than the one dealt, move a clue whose
group differs in that answer to a square of its own group outside the
other's, until the search finds no other, rather than draw the board
again.

#### Scenario: A board of several answers is mended to one

- **WHEN** a 7x7 board of rectangles is numbered at a random square of each
  and the search finds a second answer
- **THEN** the mend leaves a board whose one answer is the one dealt, each
  rectangle still holding one number, its size

#### Scenario: A 7x7 board is dealt at the search tier

- **WHEN** a 7x7 board of rectangles is dealt at the search tier
- **THEN** the lowest tier stops short of it, and the search proves one
  answer, the one the deal drew

### Requirement: A clue may be dealt beside another, and hidden to a value

A clue kind dealt `beside` a kind dealt one in a group SHALL be dealt on
each of that kind's squares, valued as its meaning holds there, and SHALL
move with that kind's clue when the search tier's mend moves it. A kind
hidden `to` a value SHALL keep each clue the hide takes, turned to that
value, which the deal SHALL never derive. A hidden kind's `when` MAY name
a ruleset or a variation, on whose boards alone it is hidden.

#### Scenario: A Framed board is dealt

- **WHEN** a 7x7 board of the `framing` fixture's Framed ruleset is dealt
- **THEN** each rectangle holds one clue, its size or `?`, and a shape
  stands only beside a number, the rectangle's own

#### Scenario: A Plain board is dealt

- **WHEN** a 7x7 board of its Plain ruleset is dealt
- **THEN** it holds no shape and no `?`

### Requirement: A code may write the value its follower holds unwritten

A run-letter stream's code that names a kind and one of its values, and a
kind that follows it with a value, SHALL read that value where no number
follows the code, and SHALL NOT write it; where a square holds the
stream's own number, a code that writes it too SHALL be written, and else
the number alone.

#### Scenario: Framed's ID

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is read
- **THEN** its sizes are `?`, 3, 2, `?`, 4 and none, its shapes square,
  none, wide, none, tall and none, and it is written back the same

### Requirement: A hint names a square by what its clues say

A fill hint SHALL name a square by its clues, each kind's `said` word or
sign for its value where it states one, else its numeral: the words, then
the numerals, a sign beside a word left out, and a name with no numeral
followed by `clue`.

#### Scenario: A Framed step names its clue

- **WHEN** a hint step on a Framed board takes the one fit of a clue
- **THEN** it names the clue as drawn: "the tall 4", "the tall clue" or
  "the ? clue"

### Requirement: A clue kind may be dealt once each value a part

Where a fill game's answer is a partition as walls, its description SHALL
be able to deal a clue kind at every square that each part holds once of
each value, never derived from the answer, its clues swapped inside a part
until the lowest tier finishes the board. Its search tier SHALL swap clues
inside a part while the search proves one answer, so the answer dealt
stays the board's.

#### Scenario: A 6x7 board in sixes is dealt Easy

- **WHEN** a 6x7 board of letters in sixes is dealt at the lowest tier
- **THEN** each region holds each of the six letters once, and the ladder
  finishes the board with the answer the deal drew

#### Scenario: A 5x5 board in fives is dealt at the search tier

- **WHEN** a 5x5 board in fives is dealt at the search tier
- **THEN** the lowest tier stops short of it, and the search proves one
  answer, the one the deal drew

### Requirement: A clue kind may be dealt a set of values a part

Where a fill game's answer is a partition into parts of one size, its
description SHALL be able to deal a clue kind at every square, never derived
from the answer, so that each part holds a set of values no other part holds
and every set a part can hold is held. The deal SHALL exchange the sets
between parts until the ladder finishes the board at the tier, and at its
search tier while the search proves one answer.

#### Scenario: An 8x7 board of numbers to 6 is dealt

- **WHEN** an 8x7 board tiled by dominoes is dealt with numbers from 0 to 6
- **THEN** each of the 28 pairs of numbers is on exactly one domino of the
  answer, and the ladder of the tier finishes the board with that answer

### Requirement: A value on an edge may be held alone at its two squares

Where a fill game's answer is on the edges, its description SHALL be able to
name a value that an edge holds alone among the edges at its two squares.
Placing it SHALL empty every other edge at both squares, no other value SHALL
be placed on an edge at a square holding it, and each open edge there SHALL
read as the blank value to the rules, the live errors, the hint and the deal,
which asks for no mark there.

#### Scenario: A domino laid over another

- **WHEN** a domino is placed on a spot sharing a square with a domino and
  with a crossed spot
- **THEN** the old domino and the cross are gone, and the spots round both
  squares are read as holding none

#### Scenario: A cross beside a domino

- **WHEN** the right button is pressed on a spot sharing a square with a
  domino, and holding none
- **THEN** nothing changes

### Requirement: A born board may be sized by one number

A fill game's description SHALL be able to measure its grid as one number
and a constant each way. Its ID SHALL write the number in place of the
width and height, followed by the setting's letter on a board turned on its
side, and its Custom dialog SHALL ask for the number alone.

#### Scenario: A board turned on its side

- **WHEN** the params `6t` of a grid `n+2` by `n+1` are read
- **THEN** the board is 7 squares wide and 8 high, and turning it gives `6`

### Requirement: A group the walls close off is read as one region where the description says

Where a fill game's answer is a partition as walls, its description SHALL
be able to state when a group the walls close off is a single region. The
live errors SHALL read every open edge inside such a group as no wall, so a
number it cannot meet, or a wall inside it, shows at once; and the board
SHALL shade such a group finished where no rule breaks in it, judged on its
own, so an error in a neighbor does not take the shade from it.

#### Scenario: A row of three is walled off with a wrong number inside

- **WHEN** walls alone close off three squares in a row, regions holding
  three, and the middle square's number says 3 while it has two walls
- **THEN** the number shows broken, though the two edges inside the row
  are unmarked
- **AND** the row is not shaded finished, while a closed row beside it
  whose rules hold is

### Requirement: A described status line states a size

A fill game's description SHALL be able to state its status line as text
naming the board's sizes, each replaced by the board's own (Palisade's
`Region size: {k}`), shown before the count of clues left where the board
has one.

#### Scenario: A board's status line names its region size

- **WHEN** a board of regions of five is played, eight of its numbers not
  yet met
- **THEN** its status line says `Region size: 5   Clues left: 8`

### Requirement: A board of walls is finished once its walls are placed

Where a fill game's closed groups are regions (`play.closed`), a position
SHALL count as finished, for its grade, its deal and the search beneath its
ladder, where its values, each open edge inside a group the walls close
off read as none, decide every edge and pass the answer check: a ladder
that has placed every wall has finished, as the player who drew them has
won.

#### Scenario: An Easy board the hand-written Palisade dealt

- **WHEN** the Palisade board `5x5n5de:d2b3d2c3a1b1`, on which the ladder
  places every wall and leaves four edges inside regions open, is opened
- **THEN** it opens as Easy, and Solve's answer has no open edge

### Requirement: The search beneath the ladder stops where a rule already breaks

The search that proves a board of the search tier one answer SHALL count a
position where the ladder stops as a dead end where a rule its description
states is already broken on it, as the live errors read it, so a group past
its size or a wall inside one ends the branch at once. A board of linked chains
is not asked, the check costing more than the positions it saves.

#### Scenario: An Unreasonable board of the hand-written Palisade

- **WHEN** the Palisade board `8x10n8du:c1a23b2a11d2232b1b1f1b1h2d12d2e0b0h3`
  is opened
- **THEN** it opens as Unreasonable, its one answer proved within the
  search's 2,000 positions

### Requirement: A number on a board of walls stands on the given's surface

On an answer on the edges whose values paint a wall, a square holding a
number SHALL be drawn on the surface of a given, with no disc: the disc
marks an island that lines run in to (Bridges', Pearl's), and a square's
own lift SHALL never be read from an edge's. Where every square holds a
number there is nothing to tell the clues from, and no square SHALL be
lifted.

#### Scenario: A Palisade board

- **WHEN** a Palisade board is opened
- **THEN** each numbered square is lifted, its number plain, and no other
  square is

#### Scenario: A Separate board

- **WHEN** a Separate board, a letter on every square, is opened
- **THEN** no square is lifted

### Requirement: A clue's values may be letters

A clue kind that states `letters` SHALL have its values, from 0, drawn on
its cell, printed, said by a hint and written by the ID's `cells` as the
capital at their place from `A`, and an ID SHALL be refused a character
that is no capital or a letter past the kind's largest value. The compiler
SHALL refuse `letters` on a kind that is not a number on its cell of
`range(0, n)` up to Z, beside another number, on a board of numbers, or
written by any segment but `cells`.

#### Scenario: The parting fixture

- **WHEN** `4x4n4:ABAADBBDCADCCDCB` is opened
- **THEN** its squares hold the values 0, 1, 0, 0 and on, are drawn as the
  letters, and the ID is written back the same
- **AND** a hint says a letter, "These two As", never a numeral
- **AND** `EBAA…` is refused as out of range at four letters

### Requirement: A clue may sit at a center

A clue kind at a center (`at: center`), the middle of a square, an edge or a
corner, SHALL be dealt where its meaning holds of the sampled answer, but at
a value `deal.never` withholds; drawn as a disc at its center, white at its
kind's least value and black at any other, its rim red where a rule breaks
it; and written by the ID's `dots` over the centers in reading order.

#### Scenario: The orbiting fixture

- **WHEN** the 4x4 desc `idxD` is opened
- **THEN** its four dots sit at the corners where each 2x2 block's squares
  meet, the last black, each drawn as a disc there, and the ID is written
  back the same
- **AND** a 5x5 board dealt holds one white dot at the middle of each
  region

### Requirement: A clue may sit at a point

A clue kind at a point (`at: point`), the rim's points included, SHALL be
drawn as a disc where its grid lines cross, wholly on the canvas, its rim and
number red where it breaks and in the hint's color where a step reads it, a
lone digit at half a tile, and printed in its point's place in the board's text. A run-letter stream's
`digits` SHALL write it over the points in reading order, refusing a number
above the squares at its point.

#### Scenario: The leaning fixture

- **WHEN** the 2x2 desc `1c2d` is opened
- **THEN** its numbers are the top left point's 1 and the middle point's 2,
  each drawn on a disc there, and the ID is written back the same
- **AND** `2c2d` is refused as out of range

### Requirement: A board with clues on its cells' corners washes its cursor

Where clues are drawn at points, which cover the cells' corners, the cursor
SHALL be a wash of its whole square, in notes mode too.

#### Scenario: A cursor among four numbers

- **WHEN** the cursor is on a square with a disc at each corner
- **THEN** the square is washed

### Requirement: A value may be a line from corner to corner

A value's `paint` SHALL be `falling` (`\`) or `rising` (`/`), a line from
corner to corner of its square, red where a rule breaks there, and its `key`
SHALL allow `\` and `/`. A line spills past its corners, and the squares
beside each corner SHALL draw that spill, so lines meeting at a point join.

#### Scenario: A loop on the leaning fixture

- **WHEN** four lines on the board close a loop
- **THEN** those four are drawn red, and no other

#### Scenario: Two lines meeting across a corner

- **WHEN** two squares corner to corner hold lines ending at their shared
  point
- **THEN** the other two squares there each draw a spill into their corner

### Requirement: Dot runs may be written in upstream Galaxies' open form

With `closed: false` the ID's `dots` SHALL write nothing after the last clue
and each run of 25 as `z` whatever case ends it, and SHALL refuse a `Z`, a
run past the last element and a closing letter.

#### Scenario: A closing letter on the orbiting fixture

- **WHEN** the 4x4 desc `idxDi` is opened
- **THEN** it is refused as too long, and `iZ` as holding a bad character

### Requirement: An edge's domain may read its clues

An answer on the edges SHALL take a domain that reads the edge `c` and the
board's clues. An edge whose domain holds one value SHALL be dealt fixed at
it, take no move, and be drawn as none where that value is `play.blank`.

#### Scenario: No wall under a dot on the orbiting fixture

- **WHEN** the 4x4 desc `idxD` is opened, its four dots at corners
- **THEN** the sixteen edges among each dot's four squares are fixed open,
  a click on one makes no move, and each draws as an edge left empty

### Requirement: A division may be grown symmetric about its centers

A division `symmetric` SHALL cut the board into parts each joined and the
same turned half a turn about its center, keeping the wiggliest of ten
draws, and a draw that leaves a square in no part SHALL be drawn again.

#### Scenario: The orbiting fixture dealt

- **WHEN** four 5x5 boards are dealt
- **THEN** each region holds one white dot at its center, and some region
  is no rectangle

### Requirement: A square's mark may be an arrow aimed at a clue at a center

On an answer on the edges, `play.links` naming a mark whose clue sits at a
center SHALL draw each square's mark as an arrow aimed at the clue, none
where the clue is the square's middle. A mark SHALL be a square's, a move
setting one past the squares refused. A step setting marks SHALL ring each
arrow with the arrow inside. A link to a clue at a square SHALL be refused
on an answer on the edges, and an arrow on one on the cells.

#### Scenario: The orbiting fixture's arrows

- **WHEN** square 0 of the 4x4 desc `idxD` names the dot at its bottom
  right corner
- **THEN** it draws an arrow from its middle toward that corner
- **AND** the first hint on the board asks for the four arrows round the
  top left dot, each ringed
- **AND** two squares side by side naming different dots are walled apart
  by the ladder

### Requirement: An arrow is dragged from its clue

On a board whose marks are arrows aimed at clues at centers, a drag from a
clue to a square SHALL point the square at it, a drag from a square's arrow
SHALL move the arrow, and one released off the board SHALL take it away; a
press that never leaves its point SHALL be the click of the edge it names,
and a press on a line SHALL sweep the edges. The drag SHALL be drawn under
way as its release would leave the board, and the hint SHALL play arrows as
such drags.

#### Scenario: Dragging on the orbiting fixture

- **WHEN** the 3x3 desc `m`'s dot is dragged to square 0
- **THEN** squares 0 and 8 point at it
- **AND** dragging square 0's arrow off the board takes both away
- **AND** the first hint on the 4x4 desc `idxD` is played as two drags
  from the top left dot

### Requirement: A square with no arrow is dragged toward its clue

A drag from a square with no arrow SHALL point it at the clue nearest the
pointer within a square that it may point at, and at none further. While
it is under way, every clue it may point at SHALL be ringed in the drag's
color, the picked one thicker, unless the player turns the rings off
(`play.rings`). An arrow SHALL stand only where its clue's region could
reach by the clues alone, and never in a finished region.

#### Scenario: Seeking a dot on the orbiting fixture

- **WHEN** square 6 of the 4x4 desc `qp` is dragged toward the dot in
  square 5's middle
- **THEN** squares 4 and 6 point at it
- **AND** both dots are ringed while the drag is under way

### Requirement: An arrow is dragged from the keyboard

Enter or Space on a clue or a square's middle SHALL begin the drag from
it, the arrows SHALL move its free end, the key again SHALL make it, and
Escape SHALL drop it.

#### Scenario: The keyboard on the orbiting fixture

- **WHEN** Enter is pressed on the 4x4 desc `qp`'s first dot, the cursor
  moved up twice and Enter pressed again
- **THEN** squares 1 and 9 point at it

### Requirement: A mirrored arrow is drawn with its mirror

Where `play.mirrored`, an arrow SHALL be pointed, moved and taken away with
the arrow in the square opposite about its clue, a square's old partner
SHALL lose its arrow, and no arrow SHALL be drawn where either square is off
the board or round another clue.

#### Scenario: A mirror off the board

- **WHEN** a square of the 4x3 desc `p` whose mirror about the dot is off
  the board is dragged to from the dot
- **THEN** no arrow is drawn

### Requirement: A search assumes an arrow before a value

Where the mark is an arrow at a clue at a center and the ladder stops, the
search SHALL assume the open square, under no clue, with the fewest clues
whose region can still reach it, each such clue a branch with the square's
mirror marked too where mirrored, and SHALL assume a value only where every
such square has an arrow. A search held against an answer SHALL try last the
clue whose region holds the square in that answer.

#### Scenario: A board the ladder stops short of

- **WHEN** the orbiting fixture's 5x5 desc `denrnddp` is searched with 100
  positions
- **THEN** the search proves it has one answer

#### Scenario: A board with two answers, held against either

- **WHEN** the orbiting fixture's 3x4 desc `occ`, which two divisions
  satisfy, is searched against either of them
- **THEN** the search finds the other first, and reports several answers

### Requirement: A hint's mark between squares is keyed by its sort and drawn where it lies

A technique's `says.marks` role whose elements lie between squares (an
edge, a corner or a center) SHALL be keyed by their sort, and the compiler
SHALL refuse it unkeyed. On a board of lines, an outlined center SHALL be
drawn as a halo round its clue and an outlined edge in the outline's color,
where each lies, never through a square.

#### Scenario: An outlined dot and an outlined line

- **WHEN** a Galaxies step outlines a dot and a line
- **THEN** the dot wears a halo and the line is drawn in the outline's
  color, and the squares beside them are not outlined

### Requirement: A square under a clue's middle is the clue's from the start

Where a square's mark is an arrow aimed at a clue at a center, every square the
clue sits on SHALL be read as the clue's by the ladder and the hint from the
deal on. A square the clue sits in the middle of has nothing to aim at, and
draws no arrow.

#### Scenario: A dot in a square's middle

- **WHEN** a board is dealt with a dot in the middle of a square
- **THEN** no hint step gives that square to the dot

#### Scenario: A dot at a corner

- **WHEN** a board is dealt with a dot at the corner of four squares
- **THEN** no hint step gives those squares to the dot, and a step that
  reasons from them needs no arrow drawn in them

### Requirement: A finished region round a dark clue at a center is filled dark

On a board whose groups the walls close off are read as regions, a
finished region holding a clue at a center at a value past its kind's
least (Galaxies' black dot) SHALL be filled dark, at three tenths of the
board's color, in place of the finished-region shade.

#### Scenario: A finished region round a black dot

- **WHEN** the orbiting fixture's 4x4 desc `idxD` is drawn solved
- **THEN** the four squares round its black dot are filled dark, and no
  other square is

### Requirement: A clue at a center is printed where it sits

A board's text SHALL print each clue at a center at its place: a square's
middle, an edge or a corner. It SHALL be `o` at its kind's least value and
`O` past it.

#### Scenario: Three dots on a 3x3 board

- **WHEN** the orbiting fixture's 3x3 desc `acC` is printed
- **THEN** an `o` stands in the first square, an `o` on the edge after the
  second square, and an `O` on the first square's bottom right corner

### Requirement: Check & Save judges a mark naming a clue by its meaning

A cell mark naming a clue SHALL be found a mistake where its `means`, read
of the answer with `at` the square and `v` the clue, is false; it SHALL be
drawn red, and cleared by the mistakes' clearing. A `means` SHALL read only
what one answer holds. A `means` of `paired(a, b)` SHALL be judged over the
marks together: a mark is a mistake where no one pairing of the answer holds
it with the marks before it that passed.

#### Scenario: A wrong arrow on the orbiting fixture

- **WHEN** square 5 of the 4x4 desc `idxD` names the top right dot, whose
  region it is not in
- **THEN** Check & Save finds that mark alone wrong, draws its arrow red,
  and clears it

#### Scenario: A Tents link from grass

- **WHEN** a Tents link stands on a square the answer holds as grass
- **THEN** Check & Save finds the link wrong as well as the tent

#### Scenario: A Tents link to the wrong tree

- **WHEN** a tent of the answer beside two trees is linked to one that no
  pairing of the answer gives it
- **THEN** Check & Save finds the link wrong

### Requirement: A value said as a sign is drawn as the sign

A value a clue kind says is a sign (`said`, no letter in it) SHALL be drawn
on its cell and printed in place of its numeral. The compiler SHALL refuse
a word said of a kind that play does not name as `frames`.

#### Scenario: A ? on the framing fixture

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is drawn
- **THEN** its two sizes of 0 are drawn and printed `?`

### Requirement: A kind may be drawn as a frame round its square's number

A clue kind that play names as `frames` SHALL be drawn as no number, but
as a frame round its square's number whose shape is the word its value is
said as, `square`, `tall` or `wide`, the number set smaller to fit; the
text format SHALL print the word's capital before the number. The compiler
SHALL refuse a `frames` kind some value of whose range is not said as a
frame.

#### Scenario: A Framed board of the framing fixture

- **WHEN** the 3x2 Framed desc `S_3W2AT4a` is drawn
- **THEN** its square `?` has a square frame, its 2 a wide one and its 4 a
  tall one, its other clues none, and the drawn texts are `?`, `3`, `2`,
  `?` and `4`
- **AND** the text format prints `S?`, `3`, `W2`, `?` and `T4`

### Requirement: A clue kind may give each clue a color

Where play names a clue kind at a cell as `colored`, each clue of it SHALL
wear one of four region fills, clues nearer each other than any third
taking different ones, on its square, and on every square of the finished
region holding it where the board shades one (`closed`). The fills SHALL
follow the clues alone, never the answer's division.

#### Scenario: A board of the framing fixture

- **WHEN** a 7x7 board is drawn, and drawn again after its first hint step
- **THEN** each number's square wears a fill, two side by side different
  ones, and every other square the plain surface
- **AND** the rectangle the step closed wears its number's fill whole

### Requirement: A group open inside round one clue is the clue's claim

Where play names a clue kind at a cell as `claims` on a board that states
`closed`, a group the walls close off, every edge inside it open, holding
one clue of the kind SHALL be that clue's claim, and a group closed off with
an edge inside it undecided SHALL be none. Nothing beside the edges SHALL be
saved. No open mark SHALL be drawn inside a claim, and where the kind is
`colored`, a claim whose rules do not hold SHALL wear its clue's fill on its
squares and its clue's line color on its walls.

#### Scenario: Two squares of a number's rectangle walled round

- **WHEN** a 7x7 board of the framing fixture has two squares of a
  number's rectangle walled round and open between them
- **THEN** they are the number's claim, wear its fill, and their walls a
  line color, with no cross drawn between them
- **AND** walled round with the edge between undecided, they are no claim

### Requirement: A claim's walls are none until its rules hold

Until a claim's rules hold, read on it alone, its walls SHALL be read as
none by the rules, the live errors, the hint and Check & Save, but where the
square across is in another claim or in a region whose rules hold.

#### Scenario: A claim short of its number's size

- **WHEN** two squares of a number's rectangle are its claim
- **THEN** their walls are read as none, no rule breaks, Check & Save finds
  no mistake and the hint plans on

#### Scenario: A claim that takes a square its rectangle does not

- **WHEN** the claim takes the number's square and one beside it outside
  its rectangle
- **THEN** Check & Save finds the open edge between them wrong

#### Scenario: A claim at its size, and a box walled round by chance

- **WHEN** the number's whole rectangle is walled round and open inside, or
  two of its squares are walled round with the edge between undecided
- **THEN** the walls are read as walls

#### Scenario: Walls a claim shares

- **WHEN** a 4's claim short of its size meets another claim, or a region
  walled round whose rules hold
- **THEN** the wall between them is read as a wall

### Requirement: A claim is drawn by a drag

On a board that states `claims`, a left drag across squares SHALL draw the
rectangle they span, its sides walls and its inside open where it holds one
clue of the kind, else undecided; a right drag SHALL clear the edges inside
it; and a left drag begun in a claim SHALL move the claim's sides, keeping a
wall it shares with another claim, and stopping short of one. A press
released where it began SHALL be the click at the edge it names.

#### Scenario: Drawn, cleared and moved by the pointer

- **WHEN** a drag on the framing fixture spans two squares of a number's
  rectangle, then a right drag spans them, and then a drag from the number's
  claim runs to the far corner of its rectangle
- **THEN** the first makes them its claim, the second clears the edge between
  them, and the third makes the whole rectangle its claim

#### Scenario: A hint step played

- **WHEN** a hint step decides a rectangle
- **THEN** its gesture is one drag across it, which makes the step's board,
  from a board with a claim the player drew short of its size too

### Requirement: A claim is drawn from the keyboard

On a board that states `claims`, Enter or Space on a square's middle SHALL
begin the drag a left or a right press there begins, the arrows SHALL move
its far end a square at a time, the same key again SHALL end it, and Escape
SHALL drop it.

#### Scenario: Drawn from the keyboard

- **WHEN** Enter is pressed on a square's middle, the arrows stretch the drag
  over the same squares, and Enter is pressed again
- **THEN** the board is as the pointer's drag left it, and Escape in place of
  the second Enter leaves it as it was

### Requirement: A step that decides a rectangle whole rings the rectangle

On an answer on the edges whose walls divide the board into regions
(`closed`), a hint step that, placed, leaves a rectangle of squares with
every edge inside it open and every side a wall, and asks two or more of
those edges and no other edge touching it, SHALL ring the rectangle's
squares as one shape in place of its edges. A board whose edges are a line
SHALL ring each edge.

#### Scenario: The framing fixture's first step

- **WHEN** a 7x7 board's first hint step decides a rectangle whole
- **THEN** one ring is drawn, round the rectangle's squares

### Requirement: A claim drag under way is drawn as its release leaves the board

While a claim drag is under way, the board SHALL be drawn as its release
would leave it.

#### Scenario: A drag under way

- **WHEN** a drag spans two squares of a number's rectangle and is not yet
  released
- **THEN** the frame drawn is the frame of the board its release makes

### Requirement: A ring round a rectangle is as round as a square's where it must be

Where no ring round a decided rectangle as round as its short side asks
clears the text inside, the ring SHALL be as round at its corners as one
round a single square.

#### Scenario: A number in the corner of a 3x3

- **WHEN** the hint is asked on `4x3:9b3h`, whose 9 is in the top-left
  square of its 3x3
- **THEN** one ring is drawn round the 3x3, its corners rounded as a
  square's, clear of the 9

### Requirement: A born size may name the sizes at which no board is dealt

Where a number that gives a size states `noBoard`, a truth of the sizes, a
full ID's board of sizes it holds of SHALL be refused as having no puzzle,
in the size's words; a brief ID's SHALL load.

#### Scenario: Palisade in twos

- **WHEN** a full ID's params `4x4n2` and `1x4n2` are checked
- **THEN** the first is refused as "No 4x4 puzzle has regions of size 2.",
  and the second is accepted

### Requirement: A hint asks for no step the board would draw no differently

On a board that states `claims`, a firing whose every fact opens an edge
inside a region its walls already close, which the board draws as its clue's
fill either way, SHALL make no step; its facts SHALL still be the ladder's.
A board that draws such an edge's mark SHALL keep the step.

#### Scenario: A rectangle walled whole round its number

- **WHEN** the framing fixture's number has its whole rectangle walled with
  its inside undecided, and the hint is asked
- **THEN** no step of the plan only opens edges inside it

#### Scenario: Palisade keeps its step

- **WHEN** a Palisade region is walled whole with its inside undecided
- **THEN** the step that opens it is still asked for, since its marks are
  drawn

### Requirement: A board of walls is printed with its columns lined up

The text format of a board on the edges SHALL print every square as wide as
its widest number, the walls above stretched to match, so that a row of
two-digit numbers lines up with one of single digits.

#### Scenario: A 10 on a 5x2 board

- **WHEN** the framing fixture's `5x2:10i` is printed
- **THEN** its row reads `| 10` then spaces to the rim, every line the same
  length

### Requirement: Numbers may be dealt as their region's size

A deal that samples areas SHALL give each square the size of its region of a
random division in which no two regions of one size touch, none larger than
the domain's top; and a hide naming a set of squares SHALL try that whole set
before any square of it by itself.

#### Scenario: A region left with no number

- **WHEN** the `heaping` fixture deals twenty boards
- **THEN** each answer's groups hold their number of squares, and at least
  twice as many regions are left with no number as a hide square by square
  leaves

### Requirement: A strike on a board of numbers with no notes is no step

A technique SHALL be free to rule a number out of a square on a board that
keeps no notes where it states no words, and a hint SHALL show no step for
such a firing.

#### Scenario: A board hinted to its end

- **WHEN** a `heaping` board is hinted to its end
- **THEN** every step fills squares and says why

### Requirement: A selection may be whichever squares the player gathers

Where `play.select` is `any`, a drag SHALL add each open square it passes
over, Enter SHALL start and end a keyboard drag, Space SHALL add or take away
the cursor's square, and a value typed SHALL go into every selected square as
one move. On such a board with no notes the right button SHALL have no action
of its own.

#### Scenario: Three squares filled at once

- **WHEN** a drag passes over three open squares and `3` is typed
- **THEN** one move writes 3 in all three

### Requirement: Walls and a finished shade may be read off the numbers

Where `play.walls` states a wall between two squares, or `play.finished` a
finished square, the board SHALL draw them from the values as they stand.

#### Scenario: A region with all its squares

- **WHEN** a region of 2 has both its squares
- **THEN** it is walled from every neighbor and shaded

### Requirement: A search with no group assumes in the square with the fewest values

Where the search's board has no open group of cells, it SHALL assume in the
open cell with the fewest values left, the first such in reading order.

#### Scenario: A board reading order runs out on

- **WHEN** the `heaping` fixture's 7x9 board that the hand-written search
  proved, and assuming in reading order does not, is searched
- **THEN** the search proves one answer within its budget

### Requirement: A board may list every set the deal deals

Where `play.sets` names the kind `deal.everySet` deals, on an answer on the
edges with `alone`, the reference aid SHALL list each set once, by its higher
value and then its lower: outstanding, placed where one edge holding `alone`
has it at its squares, in conflict where two do. A set picked SHALL light
every square of every pair side by side holding it, until a button is pressed
on the board or the board is solved.

#### Scenario: A domino laid twice

- **WHEN** two dominoes of the `matching` fixture each cover a 0 and a 1
- **THEN** the panel shows 0–1 in conflict

#### Scenario: A press puts the light out

- **WHEN** 0–1 is picked in the panel and the board is then pressed
- **THEN** no square stays lit, and the press does what it would have done

### Requirement: A cell kind's numbers may be written bracketed

An `id:` `cells` segment with `bracketed` SHALL write each number in decimal,
10 and above between `[` and `]`, and SHALL refuse a bracketed number under 10
or past the kind's most.

#### Scenario: A two-digit number

- **WHEN** a board of the `matching` fixture holds an 11
- **THEN** its desc writes `[11]`, and `[9]` in its place is refused

### Requirement: A mark that is one piece over its two squares is ringed and lit whole

Where an edge painter `covers` both its squares (a domino), a hint's ring for
a value on an edge SHALL go round the two squares, and the win flash SHALL
light the piece's two halves together.

#### Scenario: A hint names a spot

- **WHEN** a hint step on the `matching` fixture decides a domino's spot
- **THEN** one ring goes round both its squares

### Requirement: The player may swap the two buttons of a board of buttons

`play.buttonOrder` SHALL offer a preference by its key and name, with its
two choices, under which each button does the other's click, and Enter and
Space with it. Neither button of such a board SHALL be one that rules out.
The compiler SHALL refuse it on a board of numbers.

#### Scenario: The buttons swapped

- **WHEN** the left button clicks an empty `leaning` square with the buttons
  swapped
- **THEN** it takes the rising line the right button places otherwise

### Requirement: The player may tie two squares side by side

`play.tie` SHALL name a mark on the edges and one value of it, on a board of
buttons with its answer on the squares. In notes mode a press SHALL tie or
let go the side of its square nearest it, a drag every side it passes that
held what the first held, and Enter a pinned square and then its neighbor.
A tie SHALL be drawn across its side, and Check & Save SHALL mark one the
answer's mark does not give the value.

#### Scenario: A tie the answer does not bear out

- **WHEN** a `leaning` board's player ties two squares whose diagonals the
  answer slants differently, and checks
- **THEN** that tie alone is marked, and clearing the mistakes lets it go

### Requirement: A hint places the ties its steps cite

A born game's hint SHALL start its ladder from the sides the player has tied.
A firing that ties a side SHALL be a step of its own, shown only where a later
step cites the tie and the player lacks it, just before the first that does,
or, once a square its sentence speaks of has since been filled, where the
walk found it.

#### Scenario: A tie asked for and then cited

- **WHEN** a hint is asked on the `leaning` board `4x4` `e11a1b13b13a3f`
- **THEN** its first step ties two squares, and its second cites that tie

#### Scenario: A tie the player has made

- **WHEN** the player ties those squares and asks again
- **THEN** no step asks for that tie

### Requirement: A hint's tie is drawn and pressed like the player's

A step that asks for a tie SHALL ring its side with the tie drawn inside, a
step SHALL draw each tie it cites in the outline's color, and the step's
gesture SHALL be a press on the side in notes mode.

#### Scenario: A cited tie

- **WHEN** a step's sentence cites a tie the player holds
- **THEN** that tie's bars are drawn in the outline's color

### Requirement: A mark on the edges starts with every meaning it names

A born board's mark on the edges that says what it is `of` SHALL hold, on
each edge, every value its notation names until a technique strikes one, so
that what the ladder rules out of a side is kept and read.

#### Scenario: A pair the ladder ties

- **WHEN** the `leaning` board `4x4` `f4a1c2211a221a111a` is solved at Normal
- **THEN** it is solved, by way of pairs known to slant alike

### Requirement: A born game's line is drawn square to square

Where a fill game's answer is a line on the edges between squares' centers,
a drag from a square through its neighbors SHALL draw the line along the
way and SHALL take back what it retraces, the keyboard SHALL draw the same
path, and a press near an edge SHALL still set that edge alone.

#### Scenario: A drag draws a line through three squares

- **WHEN** a drag starts in a square and passes through two more, each a
  neighbor of the last
- **THEN** the two edges between them hold the line, in one move that one
  undo takes back

### Requirement: A born game reads what its lines settle

Where a born game's answer is lines on edges and a square can have at most so
many, an open edge at a square holding them, or at one the player marked to
hold none, SHALL read as no line to the live errors, the deal, the search and
the hint, and no hint step SHALL ask the player to cross it out. A line
leaving the board SHALL count as one of its square's.

#### Scenario: A loop closed short of a number

- **WHEN** the player's lines close a loop that leaves a numbered square off
  it
- **THEN** the number shows as broken, with no cross drawn by the player

#### Scenario: A step over a full square

- **WHEN** a hint step's lines give a square all the lines it takes
- **THEN** the step asks for no cross on that square's other edges

#### Scenario: A square marked to hold no line

- **WHEN** the player marks a square to hold none
- **THEN** its open edges read as no line

### Requirement: A born game reads a complete piece of line as the answer

Where the answer is one piece of line, a loop or a path, every open edge SHALL
read as no line once a piece is complete, every square in it holding all it
takes. Where lines leave the board, only a piece that does so SHALL be
complete, a loop being no answer there.

#### Scenario: A loop on a board whose path leaves it

- **WHEN** the player's lines close a loop on a board whose path leaves the
  board
- **THEN** the open edges are still read as open, and the path's two ways in
  are not shown broken for it

#### Scenario: A path finished short of a clue

- **WHEN** the player's lines join a path's two ways off the board and leave a
  clue unmet
- **THEN** the clue shows as broken, with no cross drawn by the player

### Requirement: A born game refuses what its lines rule out

Where a born game states what a square's lines are, no press SHALL lay a line
at a square that can have no more, and none SHALL mark as holding none a
square a line runs to or leaves the board by. A cross on an edge SHALL still
be the player's to lay or take off.

#### Scenario: A third line

- **WHEN** a square holds its two lines and a third edge of it is pressed for
  a line
- **THEN** no move is made

### Requirement: A born board of marked squares has two drags

Where a born game's squares are marked beside its lines, a left drag from a
square holding a line SHALL draw a line across each edge it crosses, and any
other drag SHALL mark the squares along the row or column it keeps to that
held what the first held. A click SHALL act on its release.

#### Scenario: Squares marked along a row

- **WHEN** a drag starts on a square with no line and runs along its row
- **THEN** every square it spans that held what the first held takes the mark
  the first takes, in one move

### Requirement: A born drawn hint step draws what the rules carry on

A born game whose lines are drawn SHALL be able to name rules that carry a
line on. A hint step SHALL then also draw every line such a rule opens because
of what the step sets, to the end of the run, in one step, and SHALL say so. A
line a rule offered before the step SHALL stay a step of its own.

#### Scenario: A line carried on

- **WHEN** a step's edges leave a named rule a line to draw, and that line
  leaves it another
- **THEN** the step draws them all, and its sentence says the line goes on

#### Scenario: A line already on the board

- **WHEN** a named rule already offers a line before the step
- **THEN** an unrelated step does not draw it

### Requirement: A born drawn square's lines may come from its clues

A born game of lines on edges SHALL be able to state how many lines each
square takes as a formula of the clues, and how many of them leave the board
there. No drag, click or key SHALL give a
square more, and an open edge at a square holding its own number of lines
SHALL read as no line.

#### Scenario: A square that takes none

- **WHEN** a square's clues leave it no line to take
- **THEN** a drag stops short of it, and its edges read as no line

### Requirement: A born drawn board may draw walls

A born game whose lines are drawn SHALL be able to draw a wall as a bar along
an edge, read off the clues or the lines, in a color that reads as structure
and not as a line, and SHALL draw no wall round the board's rim. A text copy
of the board SHALL write a wall as `#`, apart from a cross.

#### Scenario: A wall between two squares

- **WHEN** the description says a wall lies across an edge
- **THEN** a bar is drawn there, and the board's rim has none

### Requirement: A born game's answer may be one loop sampled at random

A born game whose answer is one loop on a grid's edges SHALL be able to
sample it at random, and SHALL be able to lean the growth toward the squares
where a named clue would hold, at any one or several of its values.

#### Scenario: A sampled loop

- **WHEN** a board is dealt from a loop sample
- **THEN** its answer is one closed loop through the squares, and every other
  edge holds no line

### Requirement: A born game's answer may number one path

A fill game SHALL be able to deal as its answer one path through every square,
each square holding its number along it from 1, the path's steps the neighbors
its description states, and SHALL hide the numbers as far as the board stays
at its tier.

#### Scenario: A board of more than 35 squares

- **WHEN** such a board is dealt and then solved by its Solve
- **THEN** every square holds its number, past one digit

### Requirement: A born game's clue may be a stone

A born game SHALL be able to draw a clue on a square as a disc, dark or light
by what the description says each of its values is, and SHALL ring it in the
mistake's color where the player's lines break it. A text copy of the board
SHALL write it as `B` or `W`.

#### Scenario: A line through a stone that wants none

- **WHEN** the player's lines break what a stone says
- **THEN** the stone is ringed in the mistake's color

### Requirement: A born drawn loop is lit round when won

Where a born game's answer is one drawn loop, the win flash SHALL run round
the loop, lighting each square's lines in turn and no square's ground.

#### Scenario: A finished loop

- **WHEN** the move that closes the answer's loop is made
- **THEN** a highlight runs round the loop's lines

### Requirement: A born drawn board may offer a lattice look

A born game whose lines are drawn SHALL be able to offer the player a
preference between squares inside a grid and their middles as dots joined by
grid lines, under the preference key and words its description gives.

#### Scenario: The preference set to dots

- **WHEN** the player chooses the dots
- **THEN** each square is drawn as a dot, with no line round it

### Requirement: A born drawn board counts a number done where its lines meet it

Where a born game's lines are drawn and it counts its numbers as done or
left, a number SHALL be done once the drawn lines satisfy it, an unmarked
edge read as no line, as the answer check reads it.

#### Scenario: A board solved without a cross

- **WHEN** the answer's lines are drawn and no edge is crossed
- **THEN** no number is counted as left

### Requirement: A described hint's plan is measured in steps

A described game's hint SHALL count toward its plan's length only a firing
that gives a step. A firing that asks for nothing, whose every mark the board
already shows, SHALL NOT shorten the plan.

#### Scenario: A board that settles only what it shows

- **WHEN** many firings in a row would cross edges a drawn board already reads
  as no line
- **THEN** the hint still reaches the next step it can ask for

### Requirement: A born game's ID naming no tier may read as a stated one

A born game SHALL be able to state the tier a params string naming none is
read as, where that is not its default board's tier.

#### Scenario: An old ID with a size alone

- **WHEN** a params string naming no tier is read
- **THEN** its tier is the stated one, and the default board keeps its own

### Requirement: A born hint outlines an edge with no line thinly

Where a born game's hint step reasons from an edge that holds no line, and its
outline names the edge, the board SHALL draw a thin line along it in the
outline's color.

#### Scenario: Two edges tried

- **WHEN** a step says lines on both outlined edges would break the board
- **THEN** each of those edges shows a thin line in the outline's color

### Requirement: A born hint follows a line through numbers

Where a born game's lines run through numbers, a hint's plan SHALL prefer a
next step on the line of a number its last step read or drew.

#### Scenario: A plan stays with one line

- **WHEN** a step draws a line reaching the 3, and another step on the 3's
  line and one elsewhere are both open
- **THEN** the step on the 3's line comes first

### Requirement: A born choice may offer a size at no tier

A born game's choice setting SHALL be able to name sizes at which no board of
a tier is dealt for that choice, and a deal asked for one SHALL be refused,
naming the size, the choice and the tier. A board arriving with its desc SHALL
still open.

#### Scenario: A size too small for a tier

- **WHEN** a board is dealt at a size the choice names for the tier
- **THEN** it is refused

### Requirement: A born square may be dealt its sides

Where a born game's answer is lines on edges and a clue at a square fixes its
sides, each of those sides SHALL hold its value from the start, no press SHALL
change one, and the square SHALL be drawn lifted.

#### Scenario: A press on a given side

- **WHEN** a player presses a side of a square dealt its sides
- **THEN** no move is made

### Requirement: A born line's number may mark where the line leaves

A born game's ID SHALL be able to sign a row's or column's number to say that
the line leaves the board at one end of it, and the square there SHALL count
that way out as one of its lines.

#### Scenario: A signed column

- **WHEN** a column's number is signed
- **THEN** the column's end square takes one line fewer along its edges

### Requirement: A born board of lines draws its exits and its track

Where a born game's ID marks where lines leave the board, the board SHALL
letter each way out beside the grid, the rows' before the columns', and SHALL
draw each row's and column's number across the grid from its axis's ways out.
A game SHALL be able to draw its lines as railway track, a square's two sides
making one straight or curved piece and a single side two short ends.

#### Scenario: A way out at the left and one at the bottom

- **WHEN** a board has a way out on a row's left and on a column's bottom
- **THEN** they are lettered A and B, the columns' numbers are above the grid
  and the rows' to its right

### Requirement: A born line's win runs along it

Where a born game's lines make one piece, the win highlight SHALL travel along
them, from the first way out where the board has one.

#### Scenario: A track between two ways out

- **WHEN** the track from A to B is completed
- **THEN** the highlight starts at A's square

### Requirement: A born game's lines may run one way

A born game whose lines are drawn SHALL be able to say that each line runs one
way. A drag SHALL lay each line the way it passes, a square SHALL take one
line in and one out, no run of lines SHALL close on itself, and a click SHALL
turn a line round and then take it off. Each line SHALL be drawn as an arrow
pointing the way it runs, a run's first square ringed, and a line the answer
runs the other way SHALL be a mistake.

#### Scenario: A line drawn backwards

- **WHEN** the answer runs from one square to the next and the player drags
  from the second to the first
- **THEN** the arrow points back and Check & Save flags the edge

### Requirement: A born board may spell a clue from its letters

A born game SHALL be able to declare a clue no game ID writes: every trail of
squares side by side whose letters spell a common word of a listed length,
read off a board's letters as it loads.

#### Scenario: A word readable both ways

- **WHEN** a row of letters spells a word forwards and another backwards
- **THEN** the board holds both trails, one each way

### Requirement: A born board may be dealt as words laid as trails

A born game SHALL be able to deal its board as common words laid as trails
on the grid, the squares no word covers dark, each line of the answer running
the way its word reads, and to write such a board's game ID as the words'
lengths and the squares' letters.

#### Scenario: A board of three words

- **WHEN** a board of three words is dealt
- **THEN** its game ID lists three lengths that add up to the letters it holds

### Requirement: A born board may offer a dictionary of the words it spells

A born game whose lines are drawn SHALL be able to offer a reference aid
listing every common word of each length its answer has, each marked drawn
where a piece of line runs it whole and the way it reads, still fitting where
the player's lines and crosses allow a trail spelling it, and ruled out
otherwise. Picking a word SHALL light the squares of the trails that spell it
and still fit, until a press on the board.

#### Scenario: A word no trail spells

- **WHEN** a listed length has a word that no trail of the letters spells
- **THEN** the dictionary lists it as ruled out

#### Scenario: A trail cut by a cross

- **WHEN** the player crosses out an edge on a word's only trail
- **THEN** the dictionary marks the word ruled out

### Requirement: A born board's drawn lines may fill boxes beneath it

A born game whose lines are drawn SHALL be able to show, beneath the board, a
box for each letter of the words its clue lists, as many of each length as the
answer has, ascending. A piece of line that runs one of the board's words,
whole and the way it reads, SHALL take the first free boxes of its length,
pieces taken in reading order, and SHALL wear their color on its lines and its
letters.

#### Scenario: A word drawn backwards

- **WHEN** the player draws a word's lines from its last letter to its first
- **THEN** no box is filled by it

#### Scenario: A word inside a longer line

- **WHEN** a drawn line runs a word and goes on past its last letter
- **THEN** no box is filled by it

### Requirement: A born hint may name the words a set spells

A born game whose board spells a clue from its letters SHALL be able to state
a hint's term as a set of those records. The step's sentence SHALL be able to
say their words, each once and in order, or count them, and the step SHALL
name every one as a reference item, counted or said.

#### Scenario: More words than a sentence holds

- **WHEN** five words still fit through a letter and naming them would run the
  sentence past its length
- **THEN** the sentence counts them and the dictionary marks all five

### Requirement: A born board of spelled letters draws its letterless squares dark

A born game whose board spells a clue from its letters SHALL draw each square
with no letter dark.

#### Scenario: A square no word covers

- **WHEN** a board is dealt whose words leave squares uncovered
- **THEN** those squares are drawn dark and every other square is not

### Requirement: A born board may join hubs

A born game may declare its board as hubs: each square with a number a disc
with a dot toward each of the eight squares it may join, and no dot toward a
square without one. A press on a dot, or a drag from a hub toward the next,
SHALL draw or mark that edge. No line SHALL be drawn across a line or past a
hub's number, and an edge a line crosses SHALL read as unused without a mark
being stored on it. A hint step SHALL name an edge a spoke.

#### Scenario: A line across a line

- **WHEN** a diagonal line is drawn and the player presses the dot of the
  diagonal that crosses it
- **THEN** nothing changes, the crossed diagonal's dots already showing as
  unused

#### Scenario: The crossing line is taken off

- **WHEN** the player takes the drawn diagonal off again
- **THEN** the other diagonal is open, with no mark left on it

### Requirement: A born answer may be thinned from a full one

Where a born game on a king's space deals by thinning, the deal SHALL take
lines off a full answer in a random order, keeping a line at every square and
keeping each removal only while the board has that one answer at the tier.

#### Scenario: A thinned deal

- **WHEN** a board is dealt at a tier
- **THEN** every square has a number above 0, the tier finishes the board and
  the tier below does not

### Requirement: A born game's ID may mark a square

Where a born game's ID writes a number for every square and a character in
place of one, the character SHALL give that square the clue it stands for, and
writing the board's ID SHALL write it back.

#### Scenario: A blocked square in an ID

- **WHEN** a game ID holds the mark at a square
- **THEN** the board has that clue there, and writing the board's ID back
  gives the same text

### Requirement: A born board may join islands with counted lines

A born game may declare its board as spans: each square with a number an
island, and between two islands in a row or column, a square at least between
them, one line whose edges hold one count. The count drawn SHALL be read as the
fewest lines the span may hold, and a limit the player sets as the most: the
ladder goes on from both, and a count short of the answer is no mistake. A line
drawn across a span, and an island marked done, SHALL hold that span's lines at
what they are.

#### Scenario: A count short of the answer

- **WHEN** a span holds one line where the answer draws two, and the board is
  checked
- **THEN** nothing is marked wrong, and the ladder may still draw the second

#### Scenario: A limit under the answer

- **WHEN** a span is limited to fewer lines than the answer draws there
- **THEN** the check marks it wrong

#### Scenario: An island marked done too soon

- **WHEN** an island is marked done with fewer lines than its number
- **THEN** the check marks the island wrong, and clearing mistakes takes the
  mark off

### Requirement: A born board of spans is played by its lines

A board of spans SHALL draw a line when the player drags from an island toward
the next one, one more each drag and none past the limit, and SHALL lower the
limit with the right button, down to none and then lifted. A click on an
island SHALL mark it done. The keyboard SHALL walk the islands, jump to one by
its number, and draw, limit and mark without a pointer.

#### Scenario: A drag past the limit

- **WHEN** a player drags along a line that holds its limit
- **THEN** the line is taken off

#### Scenario: A drag the board changes under

- **WHEN** an undo lands while a line is being dragged
- **THEN** letting go draws nothing

### Requirement: A born answer may be grown with its islands

Where a born board of spans is dealt, the deal SHALL grow the islands and the
lines joining them together, with no two islands side by side and one along
every edge of the grid, and SHALL keep only a board that the tier finishes and
the tier below does not.

#### Scenario: A deal without loops

- **WHEN** the variation that forbids loops is on
- **THEN** the lines of the board dealt close no loop

### Requirement: A born board of spans hints by its lines

A step of the hint of a board of spans SHALL ask for the lines a firing forces
to be drawn and the limits it forces to be set, ring those lines, outline the
islands and bridges it reasons from, and stay shown while the player makes it a
drag at a time. A line SHALL be drawn and marked whole: an edge written for a
line writes the line, and a wrong line is one mistake.

#### Scenario: One drag of two

- **WHEN** a step asks for two lines between two islands and the player drags
  one
- **THEN** the step stays, asking for the rest

### Requirement: A description may say which boards are never dealt at a tier

A fill game's `deal.unreached` SHALL name boards, by the sizes, the deal's
number settings and flags and a variation on or off, that no deal finds at the tiers it
lists, and a full ID asking one SHALL be refused at once as having no such
tier. An ID that carries its own board SHALL NOT be refused for it.

#### Scenario: Three islands above Easy

- **WHEN** a board of three islands is asked at a tier above Easy
- **THEN** the params are refused, saying no puzzle of 3 islands is that tier

### Requirement: A born board may link its squares into numbered chains

Where a fill game's answer is each square's link along its arrow, the board
SHALL number each chain from a given number on it and letter one with none,
link a number to the next itself, take its links by drag and keyboard, and
hint a link at a time, carrying on from either end of its latest links.

#### Scenario: A hint follows a chain

- **WHEN** a hint step has linked two squares and a link from either of them is
  forced
- **THEN** the next step takes such a link before one elsewhere on the board

### Requirement: A born square may draw its own arrow

A fill game SHALL be able to deal a direction to every square and write it in
its ID beside the square's number, or alone where the square shows none.

#### Scenario: An arrow with no number

- **WHEN** a board is written as a game ID
- **THEN** each square without a given number is one letter, its direction

### Requirement: A born board's outline may be shaped by a setting

`space.grid.outline` SHALL name the one-valued clue kind of every square of the
stored grid off the board, and the board's shape: `square`, `sheared`,
`hexagonal` (as wide as its middle row, two corners trimmed), `dealt`, or the one
a setting's choice gives. A variation it names as its `rim` SHALL ring the store
with squares off the board. A board SHALL turn on its side where its outline is
`square` or `dealt`, and nowhere else.

#### Scenario: A framed board

- **WHEN** the `winding` fixture deals a Framed board
- **THEN** its store is two wider and two taller, and the ring is off the board

### Requirement: A born board deals and writes the squares off it

A deal SHALL deal the off kind on the squares off the board alone, with no
other clue on them, and lay a sampled path through the rest. The desc SHALL
write the off kind only where `id` names it, as runs of 1 to 26 squares,
`A` to `Z`.

#### Scenario: A hexagonal board's walls in its ID

- **WHEN** the `winding` fixture deals a hexagonal 5x5 board
- **THEN** its ID writes the trimmed corners as capital letters, and reads
  back to the same board

### Requirement: A born game may read a size off its clues

A size with an `of` formula SHALL be read from the board's clues as the board
is built and before it is dealt, and SHALL be no setting's to give.

#### Scenario: The last number of a shaped board

- **WHEN** a board has squares off it
- **THEN** its path's last number is the count of the squares left

### Requirement: A born game may write several settings as one code

A description SHALL be able to state a setting written as a letter and a code,
each code naming a value of each of the same settings, which then take no
letter of their own, and the code an ID without the letter is read as. Each
setting it names SHALL give a size or a variation, so a brief ID writes it,
and SHALL keep its own Custom field. A menu board MAY end in the code.

#### Scenario: A shape, a ruleset and a variation in one letter

- **WHEN** the `winding` fixture's `5x5mF` is read
- **THEN** it is a rectangle with corners for neighbors and a rim

### Requirement: A born game's settings may leave only some of each other

A choice, and a variation's flag, SHALL be able to state the tiers it takes
and what it leaves of other settings, which the Custom dialog, the refusal of
a full ID and the help read. Params naming no tier SHALL be read as the usual
tier, or where their settings do not take it, the next they do.

#### Scenario: A variation with no Easy

- **WHEN** params put on a variation that takes no Easy, and name no tier
- **THEN** they are read as Normal

### Requirement: A born game refuses a size its outline has not

A board of a `hexagonal` outline SHALL be refused where its height is even, or
its width not more than half of it.

#### Scenario: An even height

- **WHEN** params name a large hexagon four squares high
- **THEN** they are refused: "Height must be an odd number."

### Requirement: A born game's clues may be moved onto other squares

Under `deal.move`'s variation or ruleset, the deal SHALL move each clue of
kind `from` that the hide does not keep onto a square `onto` names, as a clue
of kind `to`, no two to one square and as many as can go, matched at random,
and SHALL hide none. A board no matching tried finishes at its tier SHALL be
dealt again from another answer. A stream's `rim` kind SHALL be written as a
number on its square of the outline's rim, and a number read there SHALL be
that kind's.

#### Scenario: A framed board of the `winding` fixture

- **WHEN** a framed 4x4 board is dealt
- **THEN** every number is on its square or on an arrow of the rim along a
  line through its square, and the ID writes an arrow's number where the
  rim's wall was

### Requirement: A born game numbered along one path is drawn from its description

A board that states `play.sequence` SHALL draw an arrow from each number to the
next where the deal's tour may step there, strike both where it may not, and
write a number held on two squares in red. A square off the outline SHALL be
left undrawn, a sheared or hexagonal outline's squares SHALL be drawn as
hexagons, and a number `deal.move` put on the rim SHALL be an arrow pointing
along its line, red where its number is placed off it.

#### Scenario: Two consecutive numbers placed apart

- **WHEN** the 4x4 `winding` board `1o` has a 2 placed two squares from its 1
- **THEN** both are struck and no arrow joins them

### Requirement: A born path's grid lines lie on the board

Every square's grid line SHALL lie on the board at any tile size.

#### Scenario: An odd tile

- **WHEN** a numbered board is drawn at an odd tile size
- **THEN** its squares' outlines reach the board's edges and no farther

### Requirement: A born game numbered along one path is played from its description

On a board that states `play.sequence`, a press on a placed number SHALL
select it, and a press on an empty square beside it SHALL then place the next
number, the one before where only that side is open. A number SHALL also be
typed into the cursor's square, a digit at a time, and a rim arrow's number
SHALL be dragged onto a square of its line.

#### Scenario: A number placed beside the one selected

- **WHEN** on the 4x4 `winding` board `1o` the 1 is pressed and then a square
  beside it
- **THEN** that square holds 2, and 3 is offered

#### Scenario: A rim arrow dragged

- **WHEN** an arrow is pressed and the pointer let go level with a square
  along its line, on or off the line
- **THEN** that square holds the arrow's number

### Requirement: A born game numbered along one path has the secondary button and two preferences

The secondary button SHALL go round the two numbers a square can take where it
has two, and clear it otherwise. The preferences `numpad` and
`auto-advance-runs` SHALL move the cursor by the number pad and carry the
selection past a run already placed.

#### Scenario: A square with two numbers

- **WHEN** the secondary button is pressed three times on an empty square
  beside a number that has neither neighbor placed
- **THEN** it holds the lower, then the higher, then nothing

### Requirement: A born game numbered along one path keeps the player's lines

A drag between empty squares the path may step between SHALL draw a line, and
the same drag again SHALL take it away. No line SHALL join two numbered
squares or give a square a third side of the path, a line out of a numbered
square SHALL number the squares it forces, and the open end of a line that
leads to a number SHALL show the numbers it can take, none that is on the board
already. A drag from such an end SHALL draw the line on.

#### Scenario: A line out of a number

- **WHEN** lines run through three empty squares and one of them is joined to
  the 1
- **THEN** they are numbered 2, 3 and 4, and the lines are gone

#### Scenario: A line drawn on from its end

- **WHEN** a line leads from a number to an empty square, and the player drags
  from that square to the next
- **THEN** the two are joined, and no number is placed

### Requirement: A born game numbered along one path has a hint planner

A board that states `play.sequence` SHALL hint it with a planner over the
techniques `readings` and `places` name, each step placing one number, or a
whole run along its only route, from the numbers, walls and arrows on the
board alone. A technique of the planner's SHALL be of no lower tier than its
reading's or its placer's, and a plan SHALL take no technique above the first
its order offers. The description SHALL word every step the planner speaks,
and SHALL be refused where one is unworded.

#### Scenario: A whole run placed by hand

- **WHEN** a step shows a run's one route and the player places one of its
  numbers
- **THEN** the step stays, asking for the rest

### Requirement: A born game's flags may set what a deal keeps and mirrors

A hide's formulas SHALL read the deal's flags by id, on as 1. A flag MAY give a
symmetry, which its deals hold while it is on, a kept clue's mirror squares
then keeping theirs too.

#### Scenario: The ends kept under a symmetry

- **WHEN** the `winding` fixture deals a board with its ends kept and its clues
  symmetrical
- **THEN** 1 and the last number are given, and the givens turned half round are
  the givens

### Requirement: A born game's board may be a tiling its params choose

Where `space.tiling` names a size choice, a board SHALL be the grid of the
tiling its choice names, at the params' width and height in that tiling's
repeating units, with its clues read at faces or dots and its answer on the
grid's own edges. Its game ID SHALL write the grid's description before the
clues, `<grid>_<clues>`, and the clues alone for a tiling with none; a
description the tiling does not take, or one whose patch has no face, SHALL be
refused.

#### Scenario: A patch of an aperiodic tiling

- **WHEN** an ID of the `tessellating` fixture's Penrose boards is opened
- **THEN** the same patch is built from its description, and the clues are read
  on its faces

### Requirement: A born game's deal on a tiling draws its patch

A deal on a tiling SHALL draw the patch of the tiling and deal its board on
that patch's grid, a sampled loop grown round the grid's faces. An aperiodic
patch far under its size SHALL be drawn again, the largest drawn being taken
where none reaches it, and one whose boards run out SHALL be replaced by
another patch before the deal gives up.

#### Scenario: A patch that cannot carry the board

- **WHEN** an aperiodic patch yields no board in its bound
- **THEN** another patch is drawn and dealt on

### Requirement: A born game draws a board on a tiling from its grid

A board on a tiling SHALL be drawn from its grid's geometry alone: each edge
as a line, a faint one ruled out or one still open, each dot, and each face's
number at its middle, red where broken there and faded once it is met. A won
board SHALL run the highlight round its loop. The status line SHALL count the
numbers not yet met.

#### Scenario: A number met

- **WHEN** every edge of a face is settled and its number holds
- **THEN** the number is faded and no longer counted

### Requirement: A born game on a tiling lets ruled-out edges be hidden

Where `play.ruledOut` names a preference, on by default, turning it off SHALL
leave the ruled-out edges of a board on a tiling undrawn. A cross over one the
mistake check flags SHALL still be drawn.

#### Scenario: Ruled-out edges hidden

- **WHEN** the preference is off and an edge the loop needs is ruled out and
  checked
- **THEN** no ruled-out edge is drawn, and that edge has a red cross

### Requirement: A born game prints a tiling only where it is the square one

A board on a square tiling SHALL print as a boxed grid, and a board on any
other tiling SHALL offer no text copy.

#### Scenario: A Penrose patch

- **WHEN** a Penrose board is asked for its text
- **THEN** it offers none

### Requirement: A board on a tiling is pointed at and walked by its edges

A press SHALL take the nearest edge, the left drawing and the right ruling
out, and a drag SHALL paint along edges near their middle. Arrows SHALL walk
the dots, marking the edge walked, and Shift+arrow aim without walking.
Resting on a drawn line SHALL light every line joined to it.

#### Scenario: A line under the pointer

- **WHEN** the pointer rests on one of two drawn edges sharing a dot
- **THEN** both are haloed

### Requirement: A tiling's declared aids act with the press

Where `play.autoFollow` is declared and turned on, a pressed edge's new value
SHALL carry along every edge it forces the way of. Where `play.autoRuleOut`
is declared and on, a drawn line SHALL rule out the open edges it settles by
counting. Both SHALL be in the press's move, and a hint step SHALL NOT judge
the player on them.

#### Scenario: A corner

- **WHEN** one edge at a corner of two is drawn with the follow on
- **THEN** one move draws both

### Requirement: A born board on a tiling takes notes of corners and pairs

Where `play.noted` names the mark on a tiling's angles or the relation over
its edges, notes mode SHALL write a corner note by a tap or Enter and a pair
note by a drag between two edges or by Space on one and then another, and
draw each. The ladder SHALL read a board's notes, Check & Save SHALL mark a
note the answer does not bear out, and Solve SHALL remove them all.

#### Scenario: A corner note settles the other edge

- **WHEN** a corner is noted as holding at least one line and one of its
  edges is ruled out
- **THEN** the ladder draws the other

### Requirement: A born board on a tiling hints by placing the notes a line rests on

Where `play.reasoning` names the technique that reasons in each way, a hint on
a tiling SHALL place each corner or pair note a line's deduction rests on
before the step that draws the line, and SHALL outline what a step cites. Each
step SHALL be playable by the pointer and the keypad's notes mode, and the
compiler SHALL refuse a role whose technique says none of its terms, or a
planner step the description leaves unworded.

#### Scenario: A note leads to the line that cites it

- **WHEN** a line follows from a corner's count the player has not noted
- **THEN** a step places the corner's note, and the line's step, continuing
  it, outlines that note

#### Scenario: A role with no words

- **WHEN** a description names a chain role and words no step for a chain
- **THEN** it does not compile

### Requirement: A born game's menu may end in a More... group

`play.more` SHALL list boards, each stated as a `variants` board is, that the
preset menu offers in a "More..." submenu after the rest.

#### Scenario: A rarer tiling

- **WHEN** the `tessellating` fixture's preset menu is read
- **THEN** its last entry is "More...", holding the board `play.more` names

### Requirement: A born size choice may bound its width alone

A size choice's `bounds` naming `width` SHALL hold the width apart from the
height, for a tiling whose two sides are not alike.

#### Scenario: A narrow board

- **WHEN** params narrower than their choice's `width` bound are validated
- **THEN** they are refused by name of the choice, and the same sides swapped
  are accepted

### Requirement: A born deal on a tiling hides clues at the tier asked for

A deal on a tiling SHALL hide clues from a board at the asked tier alone. On a
patch with a bound of boards, a draw the tier does not finish with every clue
SHALL NOT count against that bound, its own run of such draws being bounded.

#### Scenario: A small aperiodic patch

- **WHEN** the `tessellating` fixture deals a small Penrose board at Hard or
  at Normal
- **THEN** a board of that tier is dealt, where one is dealt at all

### Requirement: A born board may be one of pieces the player turns

A born board with `play.turns` SHALL hold wires on each square that the
player turns a quarter at a time and locks, on a grid that may wrap, with
walls and the way each piece is dealt turned written in its game ID. The
board SHALL count as solved by the way its squares are turned.

#### Scenario: A board turned into its answer with nothing recorded

- **WHEN** the last piece is turned so that the wires join every square
- **THEN** the board is solved, though no side is noted and no square locked

### Requirement: A born board of turned pieces judges what the player records

On a born board with `play.turns` the player's side notes SHALL be the
answer's values, and the rules SHALL read a locked square's sides before a
note, and a note before a wall. Solve and Reveal SHALL turn and lock squares,
and the mistake check SHALL flag a locked square turned against the answer
and a note it does not bear out.

#### Scenario: A lock that disagrees with a note

- **WHEN** a square is locked with no wire toward a side noted as wired
- **THEN** the rules read that side as holding no wire

### Requirement: A born board of turned pieces is dealt from a rewired tree

A born board whose `deal.sample` is `turned` SHALL grow a tree of wire
through every square and rewire it where the ladder stalls, until the ladder
settles every side with no walls to go by; then turn each piece at random,
leaving no loop, and wall a share of the sides left unwired.

#### Scenario: An Easy board finished from its walls

- **WHEN** an Easy board is dealt, with any share of walls
- **THEN** the ladder finishes it from its walls and pieces alone, and the
  board as dealt is not yet solved

### Requirement: A born board of turned pieces has a searched tier

At a search tier the deal of `turned` SHALL stop rewiring at a network the
sample's `quick` techniques do not settle and a search over them proves has
one answer, and SHALL keep only a board the whole ladder stops short of.

#### Scenario: An Unreasonable board

- **WHEN** an Unreasonable board is dealt
- **THEN** the ladder does not finish it and a search finds one answer

### Requirement: A born board of turned pieces draws its wires as turned

A born board with `play.turns` SHALL draw each square's wires as it is turned,
lit where they are joined to the source, with the dead ends, the source, the
locked squares, the side notes and the walls, and SHALL spin a square as it is
turned.

#### Scenario: A solved board

- **WHEN** the last turn solves the board
- **THEN** every wire is lit and a flash spreads from the source along them

### Requirement: A born board of turned pieces shows what breaks a rule

A wire of a born board with `play.turns` SHALL show in the error color where a
broken rule is at its side, and where it is part of a loop `play.turns.loops`
names, the player able to switch off a loop through squares not yet locked.

#### Scenario: A loop through squares not locked

- **WHEN** squares turned but not locked close a loop round a wrapping grid
- **THEN** its wires show in the error color, and switching the preference
  off leaves them as they were

### Requirement: A born board of turned pieces is turned, noted and locked

On a born board with `play.turns` a primary press SHALL turn a square
anticlockwise and a secondary one clockwise, and in notes mode a press by a
side SHALL note it and one in a square's middle SHALL lock the square. The
keyboard SHALL reach each of these.

#### Scenario: A press in notes mode

- **WHEN** a primary press lands by a square's side in notes mode
- **THEN** a wire is noted across that side and the square does not turn

### Requirement: A born board of turned pieces has a view of its own

A born board with `play.turns` SHALL let the player move where its wires are
lit from and turn every unlocked square at random, and SHALL scroll a board
that wraps with some side open where its edges meet. The view SHALL be kept in a
  save.

#### Scenario: A drag in the margin

- **WHEN** a drag begins in the margin of a wrapping grid
- **THEN** the grid scrolls by whole squares, following the pointer

### Requirement: A born board of turned pieces hints why a square turns

The hint of a born board with `play.turns` SHALL walk the description's ladder
from the player's locks, notes and walls, a step placing a side note or
turning a square and locking it, its words saying why every other way is ruled
out by the idea `play.turns.reasons` gives the technique.

#### Scenario: A square that has to turn

- **WHEN** the one way a square can lie is not the way it is turned
- **THEN** one step turns it and the next, of the same journey, locks it

### Requirement: A born game's deal may hide from the asked tier

A deal that hides clues SHALL be able to state that it hides from any draw
the asked tier finishes with every clue, where by default it waits for one the
lowest tier finishes.

#### Scenario: A puzzle whose full boards the lowest tier does not finish

- **WHEN** such a deal asks a tier above the lowest and the lowest finishes no
  full board drawn
- **THEN** no draw the asked tier finishes is thrown away

### Requirement: A born game's answer may be held in its description

Where a fill game's clues do not give its answer, the description SHALL
carry it, masked, and status, mistake checking and Solve SHALL be judged
against it, while the ladder, the hint and live errors SHALL read only the
clues the player has revealed. A probe that reveals a clue SHALL be a move
that undo takes back.

#### Scenario: Undo takes back a revealed clue

- **WHEN** the player probes and then undoes
- **THEN** the clue the probe revealed is gone, from the board and from what
  the hint reads

### Requirement: A probed clue kind is revealed a clue at a time

A clue kind the description says is probed SHALL be dealt no clue and written
by no game ID. A press on a slot, by pointer or by the keyboard's cursor,
which SHALL walk the slots round the grid, SHALL reveal the clue the held
answer gives there, and where that names another slot, that slot's too.

#### Scenario: A beam that comes out elsewhere

- **WHEN** the player probes a slot whose clue names another slot
- **THEN** both slots are written with one number, counted in the order the
  pairs were revealed, and one undo takes both back

### Requirement: A checked board is won by its check alone

Where a fill description says its board is checked, the board SHALL be solved
only by a check, and Solve. The check SHALL be offered in the rim's top left
corner, to pointer and keyboard, while the marks break no rule and no clue but
a probed one. A probed clue SHALL NOT be a live error on such a board.

#### Scenario: Marks alone do not win

- **WHEN** the player's marks are the answer and nothing is checked
- **THEN** the board is unsolved

### Requirement: A wrong check shows its evidence and is counted

A wrong check SHALL show one probed clue the marks would give otherwise,
revealing it where it was not, until the board next changes, and SHALL be
counted in a count Undo does not take back and a save keeps.

#### Scenario: A wrong claim

- **WHEN** the player checks marks that send a revealed beam elsewhere
- **THEN** that beam is ringed, the board is unsolved and the error count rises

### Requirement: A slot's line is marked from its slot

On a board with a probed clue kind, the right button on a slot SHALL give
every open square of its line the right button's value, and where none is
open, SHALL take that value off the line.

#### Scenario: Crossing a column

- **WHEN** the player right-clicks the slot above a column with open squares
- **THEN** each open square of the column is crossed out, and marked ones keep
  their marks

### Requirement: A probed board has one answer with every probe made

A fill game whose description probes a clue kind SHALL NOT deal or load a
board on which a second set of marks keeps the rules and every clue its probes
can reveal. A count of answers that passes its budget settles nothing: a deal
places elsewhere, and a loaded board loads.

#### Scenario: A game ID two layouts answer

- **WHEN** a game ID's held answer and another layout send every probe alike
- **THEN** the ID is refused as not having one answer

### Requirement: A probed board's hint probes where its ladder stops

On a board with a probed clue kind, where the ladder has no step, the hint
SHALL ask for a probe of a slot whose answer the squares settled do not give;
where no slot is left to tell more, SHALL offer the values the revealed clues
allow, found by search; and where the board is checked and the marks show the
answer, SHALL ask for the check. It SHALL read only the revealed clues and the
player's marks, and SHALL word each step as the description states
(`probed.says`).

#### Scenario: Nothing is settled yet

- **WHEN** the player asks for a hint on a board with no clue revealed
- **THEN** the hint rings a slot and asks for a press on it

#### Scenario: Squares no single clue settles

- **WHEN** no slot is left to tell more and no technique settles a square
- **THEN** the hint offers, as one run of steps, values that send every probe
  as it was answered

### Requirement: A fewest and a most are one setting

A fill description MAY give two sizes as one range: one Custom field holding
`N` or `N-M`, each end written in the params after its own letter. Params
SHALL refuse a fewest under the least, a fewest over the most, and, where the
description says so, ends not under the board's squares, the most held to that
only where a board is dealt.

#### Scenario: A range typed

- **WHEN** the player types `3-6` in the field
- **THEN** a board is dealt holding from three to six, and its ID states both

### Requirement: A game of one tier names no difficulty

A fill game with one tier SHALL offer no difficulty choice and SHALL write no
tier in its params, and SHALL read an ID that names its one tier.

#### Scenario: Custom on a one-tier game

- **WHEN** the player opens the Custom dialog
- **THEN** it has no difficulty field

### Requirement: A probed clue kind at cells is revealed by opening a square

Where a fill description probes a clue kind at cells, the primary button on an
empty square SHALL open it: reveal its clue and give it the value `opens` for
good, and, where the clue is `floods`, open the empty squares touching it too.
No move but a probe SHALL give a square that value. Once every square whose
held answer is `opens` is open, the others SHALL take the other value and the
board SHALL be solved.

#### Scenario: A square with a count of none

- **WHEN** the player opens a square whose clue is `floods`
- **THEN** the squares touching it open, a flagged one excepted

#### Scenario: Flags alone

- **WHEN** the player's marks name the other squares and some square is unopened
- **THEN** the board is unsolved

### Requirement: Opening a square that cannot be opened is a death that undo takes back

Opening a square whose held answer is not `opens` SHALL reveal nothing and
leave the board dead: it takes no move until it is undone or solved, its timer
holds, the square is marked, and the death is counted in a count Undo does not
take back and a save keeps.

#### Scenario: A death undone

- **WHEN** the player opens such a square and then undoes
- **THEN** the board is as it was, and the status line still counts the death

### Requirement: A press on a number whose marks are all placed opens the rest round it

Where a fill description says a probed kind at cells chords, the primary
button on an opened square SHALL open every empty square touching it, once the
squares touching it that hold the right button's value number what its clue
counts, and SHALL otherwise make no move. A drag SHALL chord only from an
opened square to an opened one, and while it is held the squares it would open
SHALL be drawn as opened, with no clue.

#### Scenario: A wrong mark

- **WHEN** the player chords a number one of whose marks is on a safe square
- **THEN** nothing is revealed, the unmarked squares that could not be opened
  are each marked, and one death is counted

### Requirement: An answer may be dealt at the first probe

Where a fill description holds its answer as `bitmap`, a new board SHALL hold
none, only what it is dealt from, and the first probe SHALL deal it round its
cell, so that the cell opens its neighbors. That probe's move SHALL carry the
answer dealt, which a replay takes as written. The answer dealt SHALL be one
whose board the description's techniques finish from that probe.

#### Scenario: The first square opened

- **WHEN** the player opens any square of a new board
- **THEN** it is no death, and the squares touching it open

#### Scenario: No guessing after it

- **WHEN** the player opens only what the techniques prove, from that square on
- **THEN** every square that is to be opened gets opened

#### Scenario: Before the first probe

- **WHEN** no square has been opened, or the opening is undone
- **THEN** the board is unsolved, has no mistake to find and takes no Solve

### Requirement: A board dealt at its first probe is named by its answer from then on

Once such a board is probed, its game ID SHALL be the cell probed and the
answer, and before it, how many cells hold the listed value and what they are
dealt from.

#### Scenario: A shared ID after the first probe

- **WHEN** the board's ID is opened elsewhere
- **THEN** the same answer is held and the same square stands opened

### Requirement: A dug board's hint asks for what its techniques prove safe

On a board whose probed clue kind is at cells, the hint SHALL reason from the
opened squares and their clues alone, never from the player's marks, SHALL ask
for a square proved safe by opening it and read what that opens in the steps
after it, and SHALL give a firing that both marks and opens a step for each.
Before an answer is dealt it SHALL ask for a first square, and on a dead board
it SHALL refuse with the description's words.

#### Scenario: A lucky mark

- **WHEN** the player has marked a square the numbers do not yet prove
- **THEN** no step's reasoning counts it

#### Scenario: A dead board

- **WHEN** the player asks for a hint after a death
- **THEN** the hint refuses and advises undoing

### Requirement: Two clues a sentence names alike are told apart

Where one sentence of a born game's hint names two squares that show the same,
it SHALL name each by where it sits among them.

#### Scenario: Two numbers of one value

- **WHEN** a step reasons from two numbers that both show 3
- **THEN** its sentence names them "the upper 3" and "the lower 3", or by their
  sides

### Requirement: A dug board's game ID is one its techniques dig out

A game ID of such a board that names the square opened first SHALL be refused
where the description's techniques, opening what they prove safe from that
square, do not open every square that is to be opened.

#### Scenario: A board that needs a guess

- **WHEN** an ID's board leaves squares no technique tells apart
- **THEN** it is not loaded as one deduction finishes

### Requirement: A board that opens is drawn and reported as a dug one

Where a fill description says a probed kind at cells opens, a covered square
and an opened one SHALL be drawn on different grounds, an opened square SHALL
show its count in that count's own color, or nothing where the count is one
that floods, and the square a death opened SHALL be drawn with the painter the
description names for it.

#### Scenario: An opened square

- **WHEN** a square is opened
- **THEN** its ground is not a covered square's

### Requirement: A dug board reports its deaths and what is left

On a board that opens, the board SHALL blink at a death, a dead board SHALL
have no mistake to find, and the status line SHALL say the safe squares left
once fewer than ten are, then that the board is dead, then how many deaths
there have been.

#### Scenario: A death

- **WHEN** the player opens a square that cannot be opened
- **THEN** the board blinks, the square shows what the description names, and
  the status line says the death and the count

#### Scenario: A wrong mark on a dead board

- **WHEN** the board is dead and holds a wrong mark
- **THEN** no mistake is reported, and the hint refuses with the death's words

### Requirement: A count of pieces says what it leaves clear

Where a fill description's setting that sizes a board says a number of squares
it spares, params leaving fewer SHALL be refused; where it says it reads a
share of the area, a percentage typed in the Custom dialog SHALL give that
share of the squares, rounded down. A size the desc's own answer counts SHALL
be left out of a brief game ID. An old ID's unused letter written with a
number SHALL be read with its number and dropped.

#### Scenario: A share typed

- **WHEN** the player types `20%` in the field on a 9x9 board
- **THEN** the board's size is 16

### Requirement: A kind at the board is probed by rows

A fill description SHALL be able to probe a clue kind at the board: a move
writes one value a cell, kept as a record whose other fields are scored against
the held answer as the kind's `means` states them. A row equal to the answer
SHALL win, the board SHALL be lost at the described limit of rows without one,
Solve SHALL write the answer as a row, and no scored row SHALL be a live
error.

#### Scenario: A row scored

- **WHEN** the player writes a row holding two of the answer's values in their
  places and one more elsewhere
- **THEN** the record holds the row, two, and three

#### Scenario: The last row

- **WHEN** the last row the board takes is not the answer
- **THEN** the board is lost and takes no further row

### Requirement: A formula counts the values two terms share

A formula SHALL be able to count, as `common(t, u over B)`, how many values the
two terms take over the bindings in common, each value counted as often as both
take it, and SHALL count no pair for a value that is none.

#### Scenario: A value held twice by one side

- **WHEN** a row holds a value twice and the answer holds it once
- **THEN** that value is counted once

### Requirement: Beside rows, the candidate notes are the player's answer row

A board probed by rows that keeps candidate notes SHALL deal every square its
whole domain and SHALL place no value: a square narrowed to one value keeps
that note. Emptying a square SHALL give it back its whole domain. The mistake
check SHALL report a square whose notes leave out its answer, or hold nothing,
and nothing once the board is won or lost, and clearing that mistake SHALL give
the square back its whole domain.

#### Scenario: One value left

- **WHEN** the player narrows a square to one value
- **THEN** the square holds that note and no value

#### Scenario: Every value ruled out

- **WHEN** every value is ruled out of a square and the player checks
- **THEN** the square is reported

### Requirement: The row being written is edited above the grid

A board probed by rows SHALL draw the row being written above its grid, with a
button that submits it. Outside notes a value SHALL be written into the chosen
square, else the first empty one, and in notes it SHALL be noted in the square
below; a tap on either row SHALL set the mode to match. Backspace SHALL rub
out the chosen value or the last one written, passing held squares.

#### Scenario: A row sent

- **WHEN** every square holds a value and the player presses Enter on the button
- **THEN** the row is scored and an empty row is offered

### Requirement: A row is held over and refused

A held square SHALL carry its value into the next row, and undo SHALL give back
the holds that row had. A row with an empty square, or one breaking a rule of
the board, SHALL not be submitted, and the status line SHALL say which rule.

#### Scenario: A held square

- **WHEN** the player holds a square and submits
- **THEN** the next row already has that square's value

#### Scenario: A repeated value where none may repeat

- **WHEN** the row repeats a value under a rule that forbids it
- **THEN** the status line says so and the row is not submitted

### Requirement: Every row a probed board takes is drawn

A board probed by rows SHALL draw, above the row being written, every row it
has written with its scores as pegs, a peg a value scored in its place apart
from a peg a value scored elsewhere, and below it the rows it still takes.
Once the board is won or lost the grid SHALL show the answer, and the text copy
SHALL hold the written rows with their scores.

#### Scenario: A lost board

- **WHEN** the last row the board takes is not the answer
- **THEN** every written row stands with its pegs and the grid shows the answer

#### Scenario: Numbered pieces

- **WHEN** the description's pictures may be numbered and the player presses L
- **THEN** every piece shows its value's glyph, on a finished board too

### Requirement: A row may be written with blanks where a variation allows them

A board probed by rows SHALL be able to name a variation under which a row may
leave squares empty, as long as one holds a value. The answer SHALL never hold
an empty square, and an empty square of a row SHALL score nothing and repeat
nothing.

#### Scenario: One value sent

- **WHEN** the variation is on and the player submits a row holding one value
- **THEN** the row is scored by that value alone

### Requirement: A row may be scored a place at a time

A kind probed by rows SHALL be able to name a field that marks each place of a
row: in place where the answer has the row's value there, elsewhere where it
has it in another place and no earlier mark has claimed every copy, and neither
otherwise. Each written square SHALL show its mark by shape as well as color,
with no score or button past the row. Such a square has one action, so a board
of them with no notes SHALL ignore the secondary button.

#### Scenario: A value the answer holds once, guessed twice

- **WHEN** the answer holds a value once and a row holds it twice, neither in
  its place
- **THEN** the earlier square is marked elsewhere and the later one neither

### Requirement: A board of marked rows stands alone

A board whose rows are scored by place and which keeps no notes SHALL draw no
grid under them, offer no mistake check and name the answer in a lost board's
status. With a typist's keyboard each letter's key SHALL show the best mark
that letter has had, and a letter typed onto a full row SHALL be consumed and
change nothing, unless the player chose a square for it.

#### Scenario: A letter past a full row

- **WHEN** the row is full, no square is chosen and a letter is typed
- **THEN** the key is consumed and the row is unchanged

### Requirement: A row may have to spell a word

A fill description SHALL be able to deal its answer as a word of the answers
list, to hold a row to spelling a word of the guess list, and to refuse a row
in words naming the row, or the letter and place that broke a rule. Words that
name the row SHALL wait until every square of it is written.

#### Scenario: Half a word

- **WHEN** a row holds some of its letters
- **THEN** the status line does not say it is missing from the list

#### Scenario: No word

- **WHEN** the player sends a full row that spells no word of the list
- **THEN** the row is not scored and the status line says so, naming it

#### Scenario: A revealed letter left out

- **WHEN** a variation holds rows to what earlier marks showed and a row drops
  a letter marked in place
- **THEN** the status line names the letter and its place

### Requirement: Rows of words have a dictionary

A board whose rows spell words SHALL be able to offer a dictionary of every
answer of the row's length and every other word fitting every score, ruling out
those that no longer fit, and a picked word SHALL be written into the row as if
typed.

#### Scenario: A word picked

- **WHEN** the player picks a word from the dictionary
- **THEN** the row holds it and can be submitted

### Requirement: A board of words suggests the word that splits best

The hint of a board whose rows spell words SHALL suggest one word, chosen from
the scored rows alone, to leave the fewest words standing and, where a bounded
search shows one does, to find the answer within the rows left. It SHALL say
how many words fit and the most that can be left, SHALL say so where the word
cannot win, and SHALL argue the one word that fits as the only one.

#### Scenario: A word that cannot win

- **WHEN** a word that no longer fits leaves fewer than any that does
- **THEN** the step suggests it and says it cannot win

#### Scenario: One word fits

- **WHEN** one word fits every score
- **THEN** the step says it is the only one

### Requirement: A board of one row is sized by a setting that gives its width

A fill description of a one-row board SHALL be able to write its width by a
letter, as a setting in the params and the Custom dialog, in place of the
grid's `WxH`, with no transpose offered. It SHALL be able to read its params
fields in any order, to write a variation by one letter where it is on and
another where it is off, to hold a number to at least the width under a
variation, to hold the width times another size to the most squares a board may
have, and to name boards of its menu.

#### Scenario: Fields out of order

- **WHEN** a params string writes its fields in another order than the game's
- **THEN** it opens the board it names

#### Scenario: Too few values to fill the row without repeating

- **WHEN** a board that repeats no value has fewer values than squares
- **THEN** it is refused, naming the least there may be

### Requirement: A row board's hint narrows the notes and then suggests a row

The hint of a board probed by rows SHALL step the description's deductions from
the scores as strikes on the player's notes, placing no value, and SHALL then
suggest a whole row in the description's words. Of the rows that fit every
score so far it SHALL suggest one leaving the fewest, within a stated budget,
choosing from the scores alone, and past the budget it SHALL refuse. A board
that is won or lost SHALL have no hint.

#### Scenario: Nothing scored yet

- **WHEN** the player asks for a hint before any row is written
- **THEN** one step rings an opening row's values in the squares' notes

#### Scenario: A row other than the one suggested

- **WHEN** the player submits another row
- **THEN** the hint is left, and asking again plans from the new score

### Requirement: A hint marks a clue where the board draws it

A technique's mark role that holds clue records SHALL be drawn where the board
draws each record, and never at the square of the record's index.

#### Scenario: A listed number

- **WHEN** a step's outline role holds entries of a listed clue
- **THEN** the entries are outlined in the list

### Requirement: A row board's suggestion is shown in the row

A suggested row SHALL be shown in the row being written, a ringed piece of its
value in each square. A value typed there SHALL stay, with a differing
suggestion beside it.

#### Scenario: Another value typed

- **WHEN** a square of the row holds another value than the one suggested
- **THEN** it shows the typed piece with the suggested one ringed in its corner

### Requirement: Every clue kind a born game deals has a place its breach is drawn

A born game SHALL decide, when it is built, where a broken clue of each
kind it deals is drawn, and building SHALL fail for a kind with no such
place. A redraw SHALL NOT fail on a broken clue of any dealt kind.

#### Scenario: A list of lengths drawn as boxes

- **WHEN** every edge of a Word Trail board is decided and its pieces hold
  no word of either length its list has
- **THEN** the redraw completes, and the boxes of both lengths are drawn in
  error

#### Scenario: A kind with no place

- **WHEN** a born game deals a clue kind that no part of its look draws and
  that sits at neither its cells nor its answer's edges
- **THEN** building the game fails, naming the kind

### Requirement: A technique is sound on what Check & Save passes

A fill game's technique SHALL draw no false conclusion from any position that
Check & Save passes, and a change to what a mark means SHALL make the verdicts
of its description's techniques due.

#### Scenario: A mark's meaning is weakened

- **WHEN** a description changes what a cell mark naming a clue means
- **THEN** the gate names its techniques as unchecked

### Requirement: A mark Check & Save judges no way of is refused

A description SHALL be refused where it states a mark that is none of
candidate notes, a mark with an `of`, the relation over the edges, or the
cell mark naming a clue by its `means`.

#### Scenario: A mark naming a clue with no meaning

- **WHEN** a description states a mark of `one of clues(kind)` with no
  `means`
- **THEN** it is refused

### Requirement: A born board on a tiling lets the player mark its faces

Where `play.faces` names a mark on a tiling's faces, a press near a face's
middle SHALL mark that face, 1 by the left button and 2 by the right, and either
SHALL take a mark away; a press anywhere else is the nearest edge's. A drag from
a face SHALL mark the faces that held what the first did. The key of each value
SHALL mark the face beside the cursor's edge, which is outlined while the cursor
shows.

#### Scenario: A drag over marked faces

- **WHEN** a drag starts on an unmarked face and passes a marked one
- **THEN** the unmarked faces it passes are marked, and the marked one and every
  edge stay as they were

### Requirement: A mark on a face is a note

A mark on a face SHALL narrow what the ladder reads, and the hint SHALL place it
as a step. Check & Save SHALL report one the answer does not bear out. A
finished board SHALL be solved whatever its faces are marked, and Solve SHALL
remove the marks.

#### Scenario: A wrong mark on a finished board

- **WHEN** the loop is drawn and one face is marked on the wrong side
- **THEN** the board is solved

### Requirement: A clue may give its face's mark

Where `play.faces` names a kind as `given`, the value of its clue SHALL be its
face's mark: the face SHALL wear it from the start and SHALL take no press, key
or edit.

#### Scenario: A press on a given face

- **WHEN** the player presses the middle of a face whose clue gives its mark
- **THEN** no move is made

### Requirement: A clue at a face may be drawn as a picture

A kind at a tiling's faces that `play.pictures` names SHALL be drawn by the
painter its value is `said` to be, as large as its face takes, in the error role
where its clue is broken. The text copy SHALL write it as its name's capital.
The compiler SHALL refuse a value said as no painter.

#### Scenario: A narrow face

- **WHEN** a board's faces are of two widths and each holds a picture
- **THEN** each picture is sized to its own face

### Requirement: A born game may deal any one kind of clue an element

`deal.oneKind` with `pick: any` SHALL keep, at each element, one of the clues of
its kinds the answer makes there, picked at random, each as likely.

#### Scenario: Two kinds the answer always makes

- **WHEN** the answer makes a number and a picture at every face
- **THEN** each face is dealt one of the two, and a board of many faces holds both

### Requirement: A born game numbered along one path may be dealt links

A board that states `play.sequence.links` SHALL be dealt links, clues at a king's
edges, each between a number's square and the next's. The board SHALL draw them,
and the input SHALL count them as sides of the path the player neither draws nor
takes away. The hint SHALL read them by the links' three `readings` and their
`place`. The compiler SHALL refuse `links` of any other clue.

#### Scenario: The winding fixture's linked boards

- **WHEN** the `winding` fixture deals a `Linked` board and its hint is walked
- **THEN** the board is solved, each step resting on links the board was dealt

### Requirement: A modifier's clues are dealt only where it is on

A clue kind that a variation adds SHALL be dealt, written and read only on a board
with the variation on. The compiler SHALL refuse one that the ID would write as
something where there is none. `deal.hide`'s `when` SHALL take such a variation by
its name, whatever setting turns it on.

#### Scenario: An ID with the clues of a modifier that is off

- **WHEN** a `winding` ID whose params are not `Linked` holds links
- **THEN** it is refused

### Requirement: An unreached tier may be stated without several variations

`deal.unreached` SHALL take in `without` one variation or a list of them, and hold
only where every one of them is off.

#### Scenario: Ascent's small Classic boards

- **WHEN** a 3×3 Classic board is asked for at Normal, plain and with Links
- **THEN** only the plain one is refused

### Requirement: A born board may be rubber bands across pegs

A description with `play.bands` SHALL be played on lines laid across pegs. The
answer, on the edges, SHALL be which two lines at a peg are one band, and SHALL
be read off the paint: two lines alike at a peg are joined, once a line is
joined at a peg its other pairs there are not, and two lines painted differently
say nothing. The board SHALL be solved when every line is painted, the joined
pairs keep the rules, and no two bands wear one color.

#### Scenario: Two bands that share no peg in one color

- **WHEN** every band is painted whole and two that share no peg are alike
- **THEN** the board is not solved

### Requirement: A born board of bands is painted by its keys

A click SHALL select a line, and a color's key, `1` to `9`, `A`, `B` or `C`, SHALL
paint that line alone (`engine-input`, "A target is selected and then given its
value"). The right button SHALL paint a line in a color no line has, or take a
painted line's paint off. The selected line SHALL have a halo in the cursor's
color.

#### Scenario: One line of a piece

- **WHEN** a line of a piece of two is clicked and another color's key pressed
- **THEN** that line changes color and the other does not

#### Scenario: A right click on a line not painted

- **WHEN** one band is painted and the player right-clicks a line of another
- **THEN** the line takes a second color

### Requirement: A born board of bands shows a piece pale until it closes

A painted line SHALL be pale in its color until its band is closed, every line of
the piece joined at both its pegs and no other line of its color, and whole in it
from then on. Its symbol SHALL be on a disc of the whole color in both. A drag
SHALL show the board its release would make.

#### Scenario: The last line of a band

- **WHEN** a drag not yet let go takes in the last line of a band
- **THEN** every line of the band is drawn in its whole color

### Requirement: A born board of bands is joined by drags

A drag from a line SHALL make each line it is traced along alike with it, or,
where it is traced along none, the one it ends on. A painted line joined so SHALL
bring its whole piece. Where no line of the drag is painted, they SHALL take a
color no line wears.

#### Scenario: A drag between two painted pieces

- **WHEN** a drag goes from a line of one piece to a line of another
- **THEN** every line of the second piece takes the first one's color

#### Scenario: A drag across other lines

- **WHEN** a drag from one line to another crosses a third
- **THEN** the third is not painted

### Requirement: A born board of bands judges likeness alone

Check & Save SHALL report, of the lines of one color, those outside the band most
of them are of, and SHALL report no line for a difference in color. The live
errors SHALL be the rules', at the lines painted alike.

#### Scenario: One band in three colors

- **WHEN** each line of a band has a color of its own
- **THEN** no mistake is reported

### Requirement: A born board of bands is dealt from bands laid one on another

`deal.sample`'s `bands` SHALL lay as many bands as its size `count` says, each
convex, sharing as many pegs with those laid as the best of many tries, and SHALL
keep a board where the asked tier finishes it and the tier below does not. No two
lines SHALL meet at a peg or cross within 15° of one line, straight on
through a peg included, and no line SHALL be over five
pegs long.

#### Scenario: A board of the lowest tier asked at the next

- **WHEN** the bands laid make a board the lowest tier finishes
- **THEN** a deal of the next tier lays others

### Requirement: The ID of a board of bands gives nothing away

The `bands` segment SHALL write each line as its two pegs, the lesser first, the
lines in the order of their pegs, then for each two lines that cross, in the same
order, `o` where the first lies over the second and `u` where under. It SHALL
refuse a line with a peg between its ends, a peg with an odd number of lines, and
crossings that go round in a circle.

#### Scenario: The same picture laid in another order

- **WHEN** two bands that do not cross are laid the other way about
- **THEN** the ID is the same

### Requirement: A born board of bands shows order at crossings alone

Each line SHALL be drawn whole over those it crosses over. A peg SHALL cover the
ends of its lines, and beside it two lines too close to stand apart SHALL share
the space between them, neither over the other. A painted line SHALL wear its
color's symbol, and a peg no line goes to SHALL be drawn smaller and under the
lines.

#### Scenario: Two lines that leave a peg close together

- **WHEN** two lines leave a peg at 16°
- **THEN** neither is drawn over the other

### Requirement: A born hint of bands joins two lines

Every step SHALL ask for two lines at one peg to be painted alike, and SHALL ring
them. What follows from the paint, the other pairs at the peg and a band closed
by its last line, SHALL be no step. A move that paints one of the two, neither
being painted, SHALL keep to the step.

#### Scenario: The last line of a band

- **WHEN** a step paints the last line of a band, whose other end meets the band
  too
- **THEN** no further step joins it there

### Requirement: A clue's values may be the letters of an alphabet

A clue kind MAY say its values are letters (`letters`): capitals from A, or an
alphabet it gives, 0 its first letter. Each value SHALL be drawn, printed, said by a
hint and written in the ID as its letter, by a segment that writes every cell or by a
run-letter stream of that kind alone. Reading an ID SHALL refuse a capital the
alphabet lacks.

#### Scenario: A stream of an alphabet

- **WHEN** the `shaping` fixture's `FaI` is read, its alphabet `FILNPTUVWXYZ`
- **THEN** its clues are 0 at the first square and 1 at the third

### Requirement: An answer of walls may be dealt as pentominoes

A deal's `sample.walls` MAY divide the board into `pentominoes`, no two of one shape,
turned or mirrored, side by side. The params SHALL then refuse, of a board to be
dealt, an area that is no multiple of five. It MAY name a variation (`once`) with which
no two pieces are of one shape, side by side or not; with it on, the params SHALL refuse
more than the sixty squares twelve shapes cover.

#### Scenario: The shaping fixture's deal

- **WHEN** a 10×6 board of the `shaping` fixture is dealt
- **THEN** it is in twelve regions, each a pentomino and none beside one of its shape

#### Scenario: The shaping fixture's variation

- **WHEN** a 6×10 board of the `shaping` fixture is dealt with `Each once` on
- **THEN** its twelve regions are of the twelve shapes

### Requirement: A board of shapes colors each finished region by its shape

A board whose `closed` groups are regions MAY name the clue kind of the pentominoes'
letters (`play.shapes`). A finished region SHALL then wear its shape's own color, one
of twelve.

#### Scenario: One shape finished twice

- **WHEN** two regions of one shape are finished
- **THEN** both wear that shape's color

### Requirement: A board of shapes is played with the shapes

Such a board's on-screen keys SHALL be the twelve shapes, each a picture of the way it
now lies in its color beside its letter, and Borders. One key SHALL be picked, Borders
at first. A shape's key or its letter SHALL pick it, and again turn it, through every
way it can lie.

#### Scenario: Turned through every way

- **WHEN** the L's key is pressed nine times
- **THEN** it is picked, and lies as it did at first

### Requirement: A picked shape is put back

Borders, B or Escape SHALL put a picked shape back, and so SHALL solving the board. While a shape is picked the squares given its letter SHALL be lit, and with none picked
the board SHALL take presses as any board of borders. Playing a hint's step SHALL leave
the picked shape picked.

#### Scenario: A hint played with a shape in hand

- **WHEN** the L is picked and a hint's step is played
- **THEN** the step's walls are drawn, and the L is still picked

### Requirement: A picked shape's letter is penciled on squares

With a shape picked, a left press or drag SHALL pencil its letter on the squares it passes
that have no given letter and are in no closed region of five, or rub it out where the
first had it. Enter SHALL do as a tap at the cursor, which then moves by squares. A
penciled letter SHALL be judged by Check & Save against the shape of its square's region.
No rule SHALL read one, and a hint SHALL read it as a given letter.

#### Scenario: A letter in another shape's region

- **WHEN** L is penciled on a square whose region in the answer is a Y
- **THEN** Check & Save finds that letter wrong

#### Scenario: A letter penciled beside the same letter

- **WHEN** Z is rightly penciled on the square beside a given Z, and a hint is asked for
- **THEN** no step says only that the edge between them is no wall

### Requirement: A picked shape is laid whole, and taken up whole

With a shape picked, the right button SHALL hold it over the squares nearest the pointer,
inside the grid, and its release lay it, as Space does at the cursor: walls round it, none
inside, no penciled letter on it, and every closed region of five it covers part of taken
down. Let go off the grid it SHALL change nothing. A tap on a closed region of five SHALL
take down its walls, but those another such region needs. Each SHALL be one step to undo.

#### Scenario: A shape dragged from off the grid

- **WHEN** the I is picked, and the right button is pressed off the grid and let go over
  a square of it
- **THEN** the I is walled off there, and one undo takes it away

#### Scenario: A shape over another

- **WHEN** a shape is laid over part of a region of five squares
- **THEN** that region's other walls are gone

### Requirement: Five penciled squares close into a piece

Where the letters a press or drag leaves make five joined squares of one letter, given
or penciled, that are its shape and touch no sixth, they SHALL be walled off in the same
step, unless the player marked a side of them as no wall.

#### Scenario: A given letter among the five

- **WHEN** the player pencils F on four squares that with a given F make the F
- **THEN** the five are walled off and hold no penciled letter

#### Scenario: Five in another shape

- **WHEN** L is penciled on five squares in a row
- **THEN** no wall is drawn

### Requirement: A hint's outline leaves the walls of a board of borders in sight

On a board whose answer is walls on its edges, a hint's outline of a region SHALL run
inside the walls drawn round it, and cover none.

#### Scenario: A step that reasons from a wall

- **WHEN** a step says that a wall already separates an outlined region from another
- **THEN** that wall is drawn whole, with the outline beside it

### Requirement: A key of a shape used once is faint

On a board of shapes with the variation its division's `once` names on, the key of each
shape a finished region has SHALL be faint, and be said to be used.

#### Scenario: The shaping fixture solved

- **WHEN** a 5×5 board of the `shaping` fixture with `Each once` on is solved
- **THEN** five keys are faint, and with it off none is

### Requirement: A board of borders may have its outline dealt

`space.grid.outline` MAY have the shape `dealt`, on an answer on the edges alone. Its `off`
kind SHALL then be a clue as any other: derived by what it means of the answer, written
where `id` names it, and dealt by the rulesets that say so. A square holding it SHALL be
drawn as the ground round the board, print as nothing, and take no mark, no letter and no
laid shape; a shape held near the outline SHALL go to the nearest place it fits. Such a
board SHALL turn on its side as a whole grid does.

#### Scenario: The shaping fixture's outline

- **WHEN** a Jagged board of the `shaping` fixture is dealt
- **THEN** every square off it has a wall on every side, and its ID reads back to it

#### Scenario: An answer in the squares

- **WHEN** a description whose answer is on the cells states a `dealt` outline
- **THEN** it does not compile

### Requirement: A division into pentominoes may be cut to a jagged board

A division into `pentominoes` MAY name the variation or ruleset under which it is `cut`:
every region that repeats a shape taken off the board, what is left joined round no hole
and reaching all four sides, or the draw refused. The outline SHALL then be `dealt`, and
one stated without the other SHALL not compile. The bound of sixty squares that `once`
sets SHALL not hold of a board that is cut.

#### Scenario: The shaping fixture cut

- **WHEN** a 6×10 Jagged board of the `shaping` fixture is dealt
- **THEN** no two of its regions are of one shape, and its squares are one group

### Requirement: A run-letter stream may write one marker's runs alone

A stream entry of `id` SHALL be able to hold `capitals` and neither `digits` nor `codes`: runs of a
one-valued kind in capitals between runs without it in lowercase.

#### Scenario: The squares off a board, then its letters

- **WHEN** `id` lists a stream of `capitals` ended by a comma and then one of `digits`
- **THEN** the desc is the runs, the comma and the letters

### Requirement: A clue may be a number and an arrow

A clue kind at cells MAY say each of its clues is a number and an arrow (`arrowed`):
its value four times the number, plus the arrow's direction less one, numbered as
`step` numbers it. It SHALL be drawn on its square as the two, and drawn done once
every square its arrow points at is known and as many hold none as its number.

#### Scenario: A clue in the middle

- **WHEN** the `skirting` fixture's 5x5 board `lR1l` is read
- **THEN** its middle square holds a 1 whose arrow points right

### Requirement: An arrowed clue is written as its arrow and its number

An `arrowed` clue SHALL be written in the ID as `U`, `D`, `L` or `R` and its number, and
printed as its number and `^`, `v`, `<` or `>`. Reading an ID SHALL refuse an arrow that
points off the board.

#### Scenario: An arrow at the rim

- **WHEN** an ID's first clue is `U1` at the top left square
- **THEN** the ID is refused

### Requirement: Clues may be dealt in the squares a loop leaves out

A deal's `sample.loop` MAY say about what share of the squares its loop leaves out and
which arrowed clue kind lies in them (`gaps`). Each such square SHALL then be dealt a
clue or none, each clue true of the answer beside the others, so that the ladder
finishes the board at its tier and not at the tier below. A loop the ladder does not
draw once it is told every gap SHALL be dealt no clues.

#### Scenario: The skirting fixture's deal

- **WHEN** a board of the `skirting` fixture is dealt
- **THEN** its ladder finds one loop, and each clue counts the squares its arrow points
  at that the loop leaves out and that hold no clue

### Requirement: Squares may be marked beside lines drawn square to square

A board MAY both mark its squares (`play.squares`) and draw its lines from square to
square (`play.trace`). A left drag SHALL then draw from any square, and a left click
anywhere in a square go round its marks: none, then a line, then clear. No square a line
runs to SHALL be marked to hold none, and no square with an arrow marked at all.

#### Scenario: A drag from an empty square

- **WHEN** the player drags from an unmarked square to the one beside it
- **THEN** a line is drawn across their edge and neither square is marked

#### Scenario: A click at a square's side

- **WHEN** the player left-clicks an unmarked square close to an edge
- **THEN** the square is marked to hold none, and the edge is unchanged

### Requirement: The right button and Space mark squares beside drawn lines

Where squares are marked beside drawn lines, a right click near a square's middle SHALL
go round its marks the other way, and one elsewhere cross the nearest edge. A right drag
SHALL do to each square it passes that held what its first did what a right click does to
that first one, and cross no edge; a square a line runs to it SHALL pass by. Space with no line begun SHALL be the left click on the
cursor's square, and with Shift the right one.

#### Scenario: A right drag from a square's middle

- **WHEN** the player drags with the right button from an empty square over two more
- **THEN** all three are marked as on a line, and no edge is crossed

### Requirement: A square marked to hold no line may be a shaded one

`play.squares` MAY say a square marked to hold none is drawn shaded (`paint: shade`), as
the shading games draw one, with a square on a line drawn as their clear one. A shaded
square whose every edge a broken rule names SHALL be drawn in the mistake's color, Solve
SHALL shade each square its lines leave out that holds no arrow, and the text copy SHALL
show each shaded square. The board SHALL be solved by its lines, with or without that
shading.

#### Scenario: A loop drawn with nothing shaded

- **WHEN** the player draws the answer's loop on the `skirting` fixture and shades
  nothing
- **THEN** the board is solved

### Requirement: An answer may be dealt as tetrominoes, a part grown round each

A deal's sample MAY lay its value as `tetrominoes`: all joined side by side, no two of
one shape side by side, and no two by two of them. `deal.grow` SHALL then grow a part of
its partition round each piece and mend the parts for the asked tier. Where the mend
gives up, the parts the ladder decided SHALL be kept and the rest of the board laid
again, a bounded number of times, before the whole is.

#### Scenario: The quartering fixture's deal

- **WHEN** a 7x6 board of the `quartering` fixture is dealt at Normal
- **THEN** Normal's techniques finish it and Easy's do not
- **AND** the shaded squares of each region are one tetromino, never the O

### Requirement: A part's piece may be drawn as one body

A board MAY name the dealt partition whose parts hold a tetromino each, and the letters
of those there are (`play.pieces`), for a primary value whose painter joins. Its squares
side by side in one part SHALL be drawn as one body, and never joined to those of the next
part. A part's squares that are one of those shapes SHALL wear that shape's color, but
where a rule breaks at them.

#### Scenario: Two pieces side by side

- **WHEN** two shaded squares side by side lie in two regions of the `quartering` fixture
- **THEN** each is drawn apart, and joined only to the shaded squares of its own region

#### Scenario: A piece finished

- **WHEN** the fourth square of a piece is shaded
- **THEN** its four squares wear its shape's color, and three of them wear none

### Requirement: A board of pieces is played with the shapes

Such a board's on-screen keys SHALL be its shapes, in the order of the letters, and Shade,
picked, turned and put back as a board of shapes' are. A shape held over the grid SHALL
lie within the part under the pointer, as near it as it fits, turned where it can't lie
there as it is held, and nowhere where no turn of it fits. Laying it SHALL shade its
squares and empty the part's other shaded ones, in one step to undo, and say nothing of
whether it is right.

#### Scenario: A shape that must turn

- **WHEN** the upright I is held over a part of two rows
- **THEN** it lies along one of them

#### Scenario: A shape no turn of which fits

- **WHEN** the I is let go over a part of three squares by two
- **THEN** the board is as it was

### Requirement: A tap with a shape in hand lays it or takes a piece up

With a shape picked, the right button SHALL hold it and lay it on release, and so SHALL
the left, but where it is pressed and released on one square of a finished piece, which
SHALL empty that piece's squares. Enter SHALL do as a tap at the cursor and Space SHALL
lay the shape. No value's key SHALL be a shape's letter, or B.

#### Scenario: A tap on a finished piece

- **WHEN** the I is picked and a finished piece is tapped
- **THEN** its four squares are empty

### Requirement: The walk names the regions a placed value may not repeat in

Where what a placed value rules out is a list of the board's regions, the walk SHALL word its
clean, its notes, its cull and a cell whose regions hold every other value in the engine's
words, reading the regions off the units, the parts a rule holds distinct and the partitions
a placing technique strikes from. Of one cell it SHALL name only the regions that cell is in.
A description that words one of these itself SHALL be refused.

#### Scenario: A cell on no diagonal

- **WHEN** a Solo board with X on has a cell with no notes that is on neither diagonal, and
  its row, column and block leave it one number
- **THEN** the hint says every other number is already in its row, column or block, and
  names no diagonal

#### Scenario: Nothing rules a value out

- **WHEN** a board's placed values rule nothing out of any other cell, and a step pencils in
  a cell with no notes
- **THEN** the hint says nothing rules a value out of it yet, or which are still possible

#### Scenario: A game words the clean itself

- **WHEN** a board's regions are its rows, columns and blocks, and its description words
  the walk's `clean`
- **THEN** the description does not compile

### Requirement: A fill board may be a board of lamps

A description SHALL be able to state `play.lamps` on an answer of two values a
cell: each cell a switch, and each clue of a kind at the board a lamp, lit by any
one of its wires. The engine SHALL own the notes the player makes, the drawing,
the input, the grade and the hint's line, and the description SHALL state the
lamps' meaning, what the two values are called and the hint's words.

#### Scenario: A key of another board beside it
- **WHEN** a description states `play.lamps` with an answer of three values, a
  deal that samples no `lamps`, or tiers other than the engine's
- **THEN** the compiler refuses it and says which

### Requirement: A mode may answer for and grade its boards

A mode SHALL be able to give a board's answers, up to two, and to say whether a
tier's deductions finish it. Solve, the mistake check and the check of a pasted
game ID SHALL then go by them, and the ladder SHALL not be asked.

#### Scenario: A pasted board of lamps with two answers
- **WHEN** a game ID gives lamps that leave two answers
- **THEN** it is refused as one with no single answer

### Requirement: A born game's ID is read and written by its description's grammar alone

A born game's description SHALL state its game ID's grammar (`id:`), and the
engine SHALL read and write a desc by it alone, refusing what the grammar does
not write.

#### Scenario: A Tents desc is read and written byte for byte

- **WHEN** a Tents desc an earlier build dealt is read and written again
- **THEN** the desc written is the desc read

### Requirement: A born count may follow the board's squares and be bounded by tier

A number setting SHALL be refused past the board's squares where it says
`atMost: area`, and at them too where it says `under: area`; read,
where an ID leaves it out, as the squares divided by its `onePer`, rounded
down, or as the board's width where it says `absent: w`; and, in a full ID
naming a tier its `tiers` bound, refused below that tier's least, with the
sentence that the tier has no such puzzle.

#### Scenario: A map of more regions than squares is refused

- **WHEN** the `mapping` params `2x2n5` are checked
- **THEN** they are refused: regions must be at most the number of squares

#### Scenario: A count left out is one in eight squares

- **WHEN** the `mapping` params `8x8` are read
- **THEN** the board has 8 regions

#### Scenario: A Normal map of too few regions is refused

- **WHEN** a full ID asks for a `mapping` board `5x5n8dn`, or `3x3n9dn`
- **THEN** it is refused as no such Normal puzzle, while `5x5n9dn`, and
  `5x5n8` in a brief ID, are accepted

#### Scenario: Palisade's region size

- **WHEN** Palisade's params `7x9` and `4x4n16` are read
- **THEN** the first has regions of 7, and the second is refused as the
  board's own squares

### Requirement: The status bar counts what is left where the board does not show it

A fill game whose player places a known set of pieces SHALL say how many are
left, by the game's name for them (`play.toPlace`). Any other SHALL count as
`Clues left` its clues not yet met, of the kinds at a square, a point or a
line's end whose meaning says outright what the number counts. The engine SHALL
say neither on a solved board, and a count SHALL NOT say whether a piece is
right.

#### Scenario: A piece put in the wrong place

- **WHEN** a Dominosa player places a domino where the answer has none
- **THEN** the count of dominoes left goes down by one all the same

#### Scenario: A clue among the squares it is about

- **WHEN** a game's only clues are at cages, corners or edges, as Keen's,
  Mathrax's and Unequal's are
- **THEN** it counts nothing, since the squares left empty show it

### Requirement: A board a player may leave open says what is left, or why not

The compiler SHALL refuse a fill game whose answer check reads an open square as
a value (`play.blank`), where the status bar would count nothing and the
description does not say why (`play.uncounted`), but for one that is probed. It
SHALL refuse a reason given where the status bar counts.

#### Scenario: A new game with neither

- **WHEN** a description states `blank`, no `toPlace` and no clue that is counted
- **THEN** it does not compile, and the refusal names both ways out

### Requirement: An answer may be clumps in a joined ground, mended to its tier

A fill game's deal SHALL be able to sample its answer as clumps of one value in
a ground of another that is one group and covers no two by two, no clump past a
most and no more of them single squares than a share, with one clue in each. It
SHALL mend that answer, turning a square the ladder leaves open or moving a clue
inside its clump, until the ladder finishes the board at the asked tier and not
at the tier below, every rule kept at each step.

#### Scenario: A 7x7 board of the upper tier

- **WHEN** a 7x7 board of clumps is dealt at the second of two tiers
- **THEN** that tier's ladder finishes it with the answer dealt, and the first
  tier's stops short

### Requirement: First cells may be laid as the walls of crossing runs

First cells `crossed` SHALL be laid on the whole first row and column, and among
the other squares until about the share asked are laid, keeping the symmetry
asked, so that the squares left open are joined and each is in a run of at least
two and at most the longest asked, both across and down. A layout as full as it
gets SHALL be taken short of the share.

#### Scenario: Every open square is in two runs

- **WHEN** walls are laid on a 10x10 board with runs of at most five
- **THEN** each open square's run across and its run down hold two to five squares

### Requirement: An answer built may be redrawn a value at a time to its tier

A built sample that is `redrawn` SHALL be mended: a square the ladder leaves
open takes another value the rules allow, until the ladder finishes the board
at the asked tier and not at the tier below. The compiler SHALL refuse it on an
answer not on cells, and beside a hide or a partition.

#### Scenario: A board of the upper tier

- **WHEN** a 6x6 board of the `footing` fixture is dealt at the second of its
  two tiers
- **THEN** that tier's ladder finishes it with the answer dealt, and the first
  tier's stops short

### Requirement: Two numbers of runs may be drawn in one wall

A board of numbers with walls MAY name two clue kinds as the numbers of the runs
after a wall (`play.heads`), the across one drawn at the wall's upper right and the
down one at its lower left. Each SHALL be faint once every square of its run holds
a value and red where it is broken. The compiler SHALL refuse them where a kind is no
plain number on its cell, where one kind is named both ways, or on a board without
walls.

#### Scenario: A run filled

- **WHEN** the last open square of a run is filled and its digits make its number
- **THEN** that number turns faint, and the other in its wall stays as it was

### Requirement: The keyboard's cursor is seen on a wall

On a board whose selected square is shown by its wash, a selection on a wall, which
takes no wash, SHALL be shown by the cursor's corners.

#### Scenario: Onto a wall

- **WHEN** an arrow key moves the selection onto a wall
- **THEN** the wall shows the cursor's corners

### Requirement: No wall stands inside one region, and the marks hold that from the start

Where a fill game's description says when a group of squares is one region
(`oneRegion`), the ladder's marks SHALL read as no wall every open edge inside
such a group, and every open edge between squares that ruled-out edges already
join. They SHALL hold it before any technique is asked and after each fact. An
edge the board draws a wall on SHALL keep it.

#### Scenario: A walled-off region of full size

- **WHEN** walls close off a region that is complete, its edges inside unmarked
- **THEN** no hint step is about an edge inside it

#### Scenario: Three squares joined round a corner

- **WHEN** three of the four edges round a corner are ruled out
- **THEN** the fourth is no wall, and no technique concludes it
