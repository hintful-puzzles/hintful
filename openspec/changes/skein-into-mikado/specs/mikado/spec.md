## ADDED Requirements

### Requirement: Rules: Mikado has two rulesets, Sticks and Ropes

Mikado SHALL offer two rulesets, which differ in what the pieces are and in
nothing else a player does. Under Sticks, the default, the pieces SHALL be
straight sticks, and which of two lies on top SHALL show where they cross.
Under Ropes the pieces SHALL be curves with a dot at both ends, and it SHALL
show at the dots alone. What this spec says of a stick SHALL hold of a rope,
but where a requirement says it of one ruleset.

#### Scenario: A covered rope is picked up

- **WHEN** a rope is picked up while another that crosses it lies above it
- **THEN** it snags, and the board is lost until Undo

#### Scenario: A game ID from before there were rulesets

- **WHEN** a Mikado game ID that names no ruleset is opened
- **THEN** the board is of Sticks, and its ID is written as it was

### Requirement: Description: A pile of ropes whose dots do not settle the order is refused

Under Ropes, a description SHALL give each rope's four points from its first
dot to its second. It SHALL be refused when two crossing ropes' order is not
settled by the dots, directly or through a chain of ropes each settled so,
when two ropes run along each other, or when a dot lies where two ropes cross.

#### Scenario: Two ropes that cross and touch no dot

- **WHEN** a description has two ropes that cross, with no dot of either on
  the other and no chain of dots between them
- **THEN** it is refused

### Requirement: Controls: A tap on a rope's curve picks it up

Under Ropes, a press SHALL count anywhere along a rope's curve, within the
reach a stick has.

#### Scenario: A tap on a rope's bend

- **WHEN** the player taps a rope where it bends well away from the straight
  line between its dots
- **THEN** that rope is picked up

### Requirement: Hint: Under Ropes the hint names the dots that show the order

Under Ropes, a step that says one rope lies on another SHALL outline the dots
that show it. With no mark to follow, the step for a rope that comes off SHALL
ring that rope and, where ropes cross it, outline the dots that show each of
them lies below it: for each, the dots of a shortest chain of ropes from the
ringed one down to it.

#### Scenario: A free rope crossed by a lower one

- **WHEN** the hint's free rope crosses a rope whose order below it is shown
  by the free rope's dot on a second rope and that rope's dot on the first
- **THEN** the step outlines both dots, and says that going by them it lies
  above every rope across it

## MODIFIED Requirements

### Requirement: Params: Mikado's param is the number of sticks

Mikado's params SHALL be the number of pieces and the ruleset, encoded as its
declared codec gives them, Sticks writing nothing. The number of pieces SHALL
be what makes a board harder, and there SHALL be no difficulty setting. A
board SHALL have at most 500 sticks, or 100 ropes.

#### Scenario: A params string of one number

- **WHEN** the params string `30` is decoded
- **THEN** the board holds thirty sticks

#### Scenario: A params string of ropes

- **WHEN** the params string `12R` is decoded
- **THEN** the board holds twelve ropes

### Requirement: Description: A Mikado description gives each stick's ends, from the bottom up

A Mikado description SHALL list the pieces from the bottom of the pile to
the top. Each SHALL be given by whole-number coordinates on the board's fixed
square of coordinates: a stick by those of its two ends.

#### Scenario: Two sticks

- **WHEN** a description lists two sticks that cross
- **THEN** the second lies above the first and covers it

### Requirement: Status bar: Mikado counts the sticks left and the snags

The status bar SHALL give the number of pieces left, called sticks or ropes as
the ruleset has them, and, after the first snag, how many there have been.
Undo and Redo SHALL NOT change the count of snags, and a save SHALL keep it.

#### Scenario: A snag is undone and redone

- **WHEN** a covered stick is picked up, and that is undone and then redone
- **THEN** the status bar counts one snag

### Requirement: Look: Sticks are drawn from the bottom up, as they lie

Sticks SHALL be painted from the bottom of the pile to the top, each edged
in a dark line, so that at every crossing the stick on top runs whole over
the one below, with no gap between them. Under Ropes a crossing SHALL show
neither rope over the other. Pieces that cross SHALL be told apart by color.
The game SHALL take no other game's art, boards or name.

#### Scenario: Two sticks cross

- **WHEN** two sticks cross
- **THEN** the upper one's edge runs unbroken across the lower one, and the
  lower one shows on either side of it

### Requirement: Look: Every mark joins its two sticks, and a held stick is traced

Each stick marked as waiting SHALL have a knot on it, clear of every stick
crossing it, and each mark SHALL be drawn at all times as the collection's path arrow, from the knot
onto the stick it waits for, however near the knot that stick lies. While the player holds a press on a stick, and
has not dragged from it, that stick's whole length SHALL be traced above the
pile, so that it can be followed under the sticks that cover it.

#### Scenario: A press held on a buried stick

- **WHEN** the player holds the left button on a stick that others cover
- **THEN** a line traces it end to end over the sticks above it, until the
  button lifts

#### Scenario: A knot close beside the stick waited for

- **WHEN** a stick's knot lies so near the stick it waits for that no arrow
  fits straight between them
- **THEN** the arrow runs to a farther point of that stick
