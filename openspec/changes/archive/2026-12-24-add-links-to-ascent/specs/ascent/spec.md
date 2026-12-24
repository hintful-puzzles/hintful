## ADDED Requirements

### Requirement: Params: Links is a rule any board but Edges adds

Ascent SHALL offer Links as a modifier, named "Links as clues" in the Custom dialog
and "Links" in a board's title, and written `L` in the params, which every ruleset and shape takes and a board with Edge clues does not. On its boards some
pairs of neighboring squares are dealt linked, and the path SHALL step between
the two squares of each. A pair with no link says nothing. The menu SHALL hold a
Normal 7×7 Hexagon with Links, and the search SHALL find Ascent by "Rikudo".

#### Scenario: Edge clues ticked on a board with Links

- **WHEN** the player ticks Edge clues while Links is on
- **THEN** "Links as clues" is shown off and disabled

#### Scenario: Symmetrical clues with Links

- **WHEN** a board with Links and symmetrical clues is dealt
- **THEN** its given numbers are symmetric, and its links lie as they fall

### Requirement: Description: An Ascent board's links follow its numbers

A board with Links SHALL write them after a comma, as a run-length list over the
padded grid's pairs of squares: those side by side in a row, then those one above
the other, then those corner to corner. An ID with links and no `L` in its params
SHALL be refused, and so SHALL one linking two squares that are no neighbors, or a
square and a wall, as it has no answer.

#### Scenario: A board without Links

- **WHEN** a board without Links is dealt from a seed
- **THEN** its ID is what it was before Ascent had links

### Requirement: Generation: A board with Links hides numbers and links together

The generator SHALL hide the numbers and the links in one random order, each while
the board is still solved at its tier, and SHALL leave at least one link.

#### Scenario: A Normal Hexagon

- **WHEN** 7×7 Hexagon boards are dealt at Normal with Links and without
- **THEN** those with Links show fewer numbers

### Requirement: Controls: A link is the puzzle's

The player SHALL neither draw over a link nor take it away, and a line SHALL join
on to it. A square at the open end of the links from a number SHALL show the
numbers it could hold, as at the end of a line, and a link SHALL fill in no number,
so a square emptied beside one stays empty.

#### Scenario: Emptying a linked square

- **WHEN** the player clears a number from a square linked to a placed one
- **THEN** the square is empty, and shows the numbers it could hold

#### Scenario: A drag along a link

- **WHEN** the player drags from an empty square along its link and on
- **THEN** only the squares past the link are joined by a line

### Requirement: Hint: Ascent's hint reads the links

On a board with Links the hint SHALL say why a square linked to a placed number
holds the number on one side of it: the path ends there, the other number is placed
or would be too far from the next one placed, or the links run through too many
squares that way or lead to a number the other way. The step SHALL draw the links it
names in the outline's color.

#### Scenario: A link from a number with one neighbor placed

- **WHEN** 28 is linked to an empty square and 29 is placed elsewhere
- **THEN** the hint says so and places 27 there

#### Scenario: Walking a board with Links

- **WHEN** a dealt board with Links is played by its hint alone
- **THEN** it is solved, each number the answer's

### Requirement: Hint: Ascent's hint keeps to the links

A step that places a number because each other square within its reach has a link
leading where the path could not go on SHALL stripe those squares. Any other step that
needs links SHALL say what the run can still use, or that it has one route, drawing in
the outline's color as few links as make it so.

#### Scenario: A square beside a number whose link leads away

- **WHEN** 2 fits beside 1 and 3 in two squares, and one is linked to a third square
- **THEN** the hint stripes that one, and places 2 in the other

### Requirement: Look: A link is a bar between its two squares

A link SHALL be drawn as a bar from the middle of one square to the middle of the
other, under their numbers and the path's arrows, in a color of its own, and in the
error color where its two squares hold numbers that do not follow each other.

#### Scenario: A wrong number beside a link

- **WHEN** a square linked to a 4 holds a 9
- **THEN** the bar between them is red

### Requirement: Params: Links has fewer small boards with no puzzle of a tier

With Links, `validateParams` SHALL refuse above Easy only a 2×2 and a 2×3 Hexagon; an
Orthogonal 2×3, either way round, at Tricky and Hard; and at Hard a Classic 2×3,
either way round, and a Honeycomb two wide and three high.

#### Scenario: A small board with Links

- **WHEN** a 3×3 Classic board is asked for at Normal, plain and with Links
- **THEN** only the plain one is refused

## MODIFIED Requirements

### Requirement: Params: Ascent refuses a tier that no board of a small size has

When a board is to be dealt above Easy, `validateParams` SHALL refuse, as a
size with no such puzzle: an Orthogonal 2×2 or 2×3, and at Hard 2×4 or 2×5; a
Classic 2×2, at Hard any board two wide, and at Normal 2×3 or 3×3; a Honeycomb
2×2, 2×3 except at Tricky, 3×2 except at Normal, and 4×2 at Hard; a Hexagon
2×3, and at Normal 3×3. Orthogonal and Classic sizes SHALL count either way
round. Such a board that arrives with its description SHALL load. Links has its own.

#### Scenario: A 3×3 that has Tricky boards and no Normal one

- **WHEN** a 3×3 Classic board is asked for at Normal, and a 3×3 Hexagon at
  Tricky
- **THEN** the first is refused with "No 3x3 Classic puzzle is Normal." and
  the second is dealt

#### Scenario: A Honeycomb is not the same grid turned round

- **WHEN** a Honeycomb two wide and three high, and one three wide and two
  high, are each asked for at Normal
- **THEN** the first is refused and the second is dealt

### Requirement: Generation: Ascent's solver reasons only as its hint teaches

The solver SHALL NOT reason over links the board was not dealt, which the player
cannot mark and the hint does not teach, so that every board the generator deals is
one the hint finishes.

#### Scenario: Every board the generator deals is finished by the hint

- **WHEN** a board is dealt at any tier and grid mode and the hint is followed
  from its start
- **THEN** the hint finishes it, one true number at a time
