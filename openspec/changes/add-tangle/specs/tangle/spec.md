## ADDED Requirements

### Requirement: Rules: A rope comes off when no rope crossing it lies above it

A Tangle board SHALL be a pile of ropes, each a curve with a dot at both
ends, each lying above or below every other in one stacking order. A rope is
covered by each rope that crosses it and lies above it. Picking up a rope
that nothing covers SHALL take it off the board, and no other rope SHALL
move. The board SHALL be solved when no rope is left.

#### Scenario: A rope under one that does not cross it

- **WHEN** a rope is picked up that lies below another rope which does not
  cross it, and is covered by nothing
- **THEN** it comes off

### Requirement: Rules: Picking up a covered rope snags it, and Undo takes that back

Picking up a rope that another covers SHALL snag it: no rope SHALL move,
and the board SHALL be lost, with no move left but Undo. Undo SHALL bring
back the board from before the pick.

#### Scenario: A covered rope is picked up

- **WHEN** a rope is picked up while another covers it
- **THEN** the board is lost with every rope where it was
- **AND** after Undo the board is in play again

### Requirement: Look: A crossing shows no order, and a dot on a rope shows it

Where two ropes cross, neither SHALL be drawn as lying over the other. Each
rope's dots SHALL be painted in the rope's place in the stack: a dot SHALL
cover a lower rope it lies on, and SHALL be covered by a higher one.

#### Scenario: A dot on a rope above

- **WHEN** a rope's dot lies on another rope that is higher in the pile
- **THEN** the higher rope is drawn over the dot

### Requirement: Description: A Tangle description whose dots do not settle the order is refused

A Tangle description SHALL be refused when two crossing ropes' order is not
settled by the dots, directly or through a chain of ropes each settled so,
when two ropes run along each other, or when a dot lies where two ropes
cross.

#### Scenario: Two ropes that cross and touch no dot

- **WHEN** a description has two ropes that cross, with no dot of either on
  the other and no chain of dots between them
- **THEN** it is refused

### Requirement: Hint: The hint names the dot that shows why a rope is covered

With no mark to follow, the hint's step for a rope that comes off SHALL
ring that rope. Where the player could take a crossing rope for the free
one, the step SHALL also name the dot that shows the crossing rope lies
below it.

#### Scenario: A free rope crossed by a lower one

- **WHEN** the hint's free rope crosses a rope whose dot lies on it
- **THEN** the step names that dot as showing the other rope is below
