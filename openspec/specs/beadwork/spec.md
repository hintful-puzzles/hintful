# beadwork Specification

## Purpose
Beadwork, the puzzle of moving runs of beads between hanging strings until each color is
on the string tied to it. This spec holds the move, what becomes of a finished string, the
params and description, what a deal promises, the search behind Solve and the hint, the
controls, what a hint says of its move, and how the strings look.

## Requirements

### Requirement: Rules: A bead moves with every bead below it

A move SHALL take a bead and every bead below it, whatever their colors, to an empty
string, or under a bead of the color of the first one taken, where all of them fit. Any
empty string still on the board SHALL take any run, another color's own string included.

#### Scenario: Only the beads that meet must match

- **WHEN** on `2h3e1:aab,bba,` the second bead of the second string is hung on the empty
  string
- **THEN** a bead of the second color and one of the first hang there, in that order

### Requirement: Rules: A string full of its own color goes with its beads

A string full of the color it is tied to SHALL go from the board with its beads and take
no run from then on, so that the free strings are the ones dealt, all game long. A string
full of another color SHALL keep its beads. The board SHALL be solved when no bead is
left.

#### Scenario: The first color finished

- **WHEN** a move brings the last bead of a color to that color's string, whose other
  beads are all of it
- **THEN** no move takes a run to that string, and the board is solved only if no other
  color is left

### Requirement: Rules: A move is never a mistake

Beadwork SHALL mark no mistakes, since any move can be undone. Check & save SHALL refuse
a board that can no longer be finished.

#### Scenario: Saving in a dead end

- **WHEN** Check & save is pressed on a board that no moves finish
- **THEN** it is not saved, and the player is offered the way back

### Requirement: Params: Colors, beads a string and free strings

The params SHALL be the colors, written first and bare, then `h` and the beads a string
holds, then `e` and the free strings. A missing `h` SHALL read as 4 and a missing `e` as
1. A deal SHALL be refused past 48 beads, more than which the hint's search cannot
promise to finish.

#### Scenario: Params that leave sizes out

- **WHEN** `5` is read as params
- **THEN** it is five colors, four beads a string and one free string

### Requirement: Description: Each string from where it is tied down

A description SHALL list every string from the bead next to its tie down, a letter a
bead, `a` the first color, strings split by commas: each color's own string in the order
of the colors, then the free ones. It SHALL be refused where a color has not exactly as
many beads as a string holds, or where no move is left.

#### Scenario: A board read and written back

- **WHEN** `2h3e1:aab,bba,` is opened
- **THEN** its first string holds two beads of its own color above one of the second,
  and the desc is written back the same

### Requirement: Generation: A deal is a shuffle the search finishes

The generator SHALL shuffle every bead onto the colored strings, full, leave the free
strings empty, and keep the deal only where the hint's search finishes it. The game has
no difficulty tiers: one free string is the puzzle and two are practice, so the menu
SHALL give the boards of one free string by size and then those of two.

#### Scenario: A preset is dealt

- **WHEN** any preset is dealt
- **THEN** a hint can be asked for from the first move to the last

### Requirement: Solver: The fewest moves by the beads out of place

A bead SHALL count as out of place where the bead above it is of another color, or where
it is first on a string not its own. The search SHALL be the engine's `mends` by that
count, and Solve SHALL play its line from the player's position, or from the deal where
that position is lost.

#### Scenario: Solve from a lost board

- **WHEN** Solve is chosen on a board that can no longer be finished
- **THEN** the board is shown solved from the deal

### Requirement: Controls: The run is hung by its first bead

The controls SHALL be those of strings (`described-position`, "A string's run is a bead
and all below it"), with no departure.

#### Scenario: Two taps

- **WHEN** a bead is tapped and then a string that can take it
- **THEN** that bead and all below it hang on that string

### Requirement: Hint: The first move of a shortest line, and what it does

The hint SHALL offer the first move of the search's line, ringing the run and the slots
it lands in, and say the first that holds of: it finishes the board; it finishes a
color; every other move leads to a dead end; it clears a string of colors not its own;
it brings a color to its own string, under that color alone; it frees the bead the next
move takes; it uncovers a color the next move hangs beads under; it puts a color under
more of it; else it gives a color an empty string to gather on.

#### Scenario: A run on an empty string

- **WHEN** a hint is asked on `3h4e1:caaa,acbc,bbbc,`
- **THEN** it reads "Hang this bead on the ringed string: that gives teal a string to gather
  on."

### Requirement: Hint: A color named is one bead's

A color a step names SHALL be that of the bead spoken of, since a run may hold several.

#### Scenario: The next move takes a bead further up

- **WHEN** a hint is asked on `3h4e1:caac,ccbb,aabb,`, whose next move takes the first
  bead of the string this one leaves
- **THEN** it names that bead's color, and not the color of the bead it uncovers

### Requirement: Hint: Every other move is called lost only where each was proved so

The hint SHALL say "every other move leads to a dead end" only where the search proved
each of the position's other moves lost, and SHALL then conclude "so".

#### Scenario: One move left that finishes

- **WHEN** a hint is asked on a board where all moves but one were proved lost, and the
  one finishes no color
- **THEN** it reads "Every other move leads to a dead end, so hang" and the run and the
  string

### Requirement: Hint: A dead end is refused, and the hint goes back

A board no moves finish SHALL be refused as one, so that applying the hint goes back to
the last position that can still be finished.

#### Scenario: A lost board with moves left

- **WHEN** a hint is asked where moves remain and none leads to a finish
- **THEN** the hint says the board has no solution from here

### Requirement: Status bar: Beadwork counts its moves

The game's own words in the status bar SHALL be `Moves: ` and the number of moves made.

#### Scenario: One move

- **WHEN** the player makes one move
- **THEN** the status bar reads `Moves: 1`

### Requirement: Look: A color's string wears its square and symbol

The board SHALL be drawn as strings (`described-position`, "Tubes may hang as strings
tied to colors"), a tie a square where a bead is a disc, so that the two are told apart
without color.

#### Scenario: A color and its string

- **WHEN** a board is dealt
- **THEN** each color's string is tied to a square of that color with the symbol its
  beads wear

### Requirement: Look: A finished string is taken up into its square

A move that finishes a string SHALL show the run hang there, the full string for a moment,
and then the string taken up into its square, its beads one after another and the square
last, after which nothing SHALL be drawn in its place. The other strings SHALL keep theirs.
A run let go of by a drag SHALL go from where it was let go of, and an undo SHALL show the
same played back.

#### Scenario: The last color's beads

- **WHEN** the last move leaves both its strings empty, its own string empty before it or
  not
- **THEN** the beads are gathered on the string of their own color, and not on the other
