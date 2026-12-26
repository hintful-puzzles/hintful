## ADDED Requirements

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
