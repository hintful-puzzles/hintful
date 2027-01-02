## ADDED Requirements

### Requirement: Hint: The hint gives a dot the squares walled in with it

The hint SHALL show no step that gives a dot a square it sits on: every such
square is the dot's from the start. It SHALL give a free square to a galaxy
when every way out of the square leads into that galaxy, outlining the ways
out and striping the galaxy.

#### Scenario: A dot at the corner of four squares

- **WHEN** a hint is asked on a board with a dot at the corner of four squares,
  none showing an arrow
- **THEN** no step asks for an arrow in any of the four

## MODIFIED Requirements

### Requirement: Hint: The Galaxies hint tries its deductions in one order

At each step the hint SHALL take the first of these that applies: a wall between two squares of different dots; a square walled in
with one galaxy; a square only one dot can own; a square only one galaxy
reaches; a square a cut-off piece must pass through; a wall mirrored through a
dot. The mirrored wall is last, so that it is shown only where no plainer
deduction moves the board on. The order SHALL decide which explanation is
offered and nothing about what can be deduced.

#### Scenario: A wall is asked for before a further arrow

- **WHEN** two neighboring squares already point at different dots with no
  wall between them, and elsewhere a square can be given to its only dot
- **THEN** the next step asks for the wall

## REMOVED Requirements

### Requirement: Hint: The hint gives a dot the squares it sits on and the squares walled in with it

**Reason**: the squares under a dot are the dot's by the rules, so a step saying it tells a player nothing

**Migration**: "Hint: The hint gives a dot the squares walled in with it".
