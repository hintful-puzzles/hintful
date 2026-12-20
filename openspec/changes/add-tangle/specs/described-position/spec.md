## ADDED Requirements

### Requirement: A board of pieces in stacking order may hold curves

A piece of a board drawn in stacking order SHALL be either a straight stick,
through two points, or a rope, a smooth curve through three or more, drawn,
tapped, traced and crossed as the curve it is. A straight stick SHALL be read,
drawn and written exactly as before.

#### Scenario: A tap on a curve's bend

- **WHEN** a press lands on a curved piece where it bends away from the
  straight line between its ends
- **THEN** the press takes that piece

### Requirement: A pile's order may be read at its dots

Where a description's pile reads its order at dots, a crossing SHALL show
no order: neither piece SHALL be drawn over the other there. A piece's two
ends SHALL be its dots, each painted in the piece's place in the stack, so
that a dot over a lower piece covers it and a higher piece covers a dot under
it.

#### Scenario: A rope over a lower rope's dot

- **WHEN** a lower rope's dot lies on a higher rope
- **THEN** the higher rope is drawn over the dot

### Requirement: A pile read at its dots refuses a hidden order

A dot SHALL lie on another piece only at one of that piece's points between
its ends. A desc SHALL be refused where a dot comes near a piece it is not
on, lies on two pieces, where pieces run along each other, or where two
pieces meet whose order follows from no dot, directly or through a chain of
pieces each shown above the next.

#### Scenario: Two ropes that cross and touch no dot

- **WHEN** a desc has two ropes that cross, with no dot of either on the
  other and no chain of dots between them
- **THEN** it is refused

### Requirement: The relations a pile's id reads off its pieces

A pile's id segment SHALL read off its pieces, and never write, the
relations a description names for them: the pieces each piece meets, and
the pieces with a dot on each. The rules SHALL read what covers a piece from
these, so the rules and the drawing read one geometry.

#### Scenario: The ropes a rope meets

- **WHEN** a rope's dot lies on a second rope's bend, and a third rope
  crosses the first
- **THEN** the first rope meets the second and the third

### Requirement: The rope deal ties each rope to the pile by its dots

A deal of a pile read at its dots SHALL lay the ropes from the bottom up,
each tied to a rope below by a dot, and SHALL let a rope cross only ropes
its dots show it lies above, so every pile it deals can be read.

#### Scenario: Every dealt pile reads

- **WHEN** a pile of ropes is dealt
- **THEN** its desc loads, and every rope but the first is tied to another
  by a dot

### Requirement: A hint names the chain of dots that orders two pieces

On a pile read at its dots, a step SHALL be able to outline the sort `dot`,
given as pieces the ringed piece meets: for each, the dots of a shortest
chain that shows the higher of the two lies above the lower.

#### Scenario: A free rope over a chain of two dots

- **WHEN** a step rings a rope whose dot lies on a second rope, whose dot
  lies on a third rope that crosses the first, and outlines the third as a
  `dot`
- **THEN** both dots of the chain are outlined

#### Scenario: A rope that waits for one lying on it

- **WHEN** a step rings a rope and outlines as a `dot` a rope whose dot
  lies on the ringed rope
- **THEN** that dot is outlined
