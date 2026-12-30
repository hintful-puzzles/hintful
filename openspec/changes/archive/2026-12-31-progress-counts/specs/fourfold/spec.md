## ADDED Requirements

### Requirement: Status bar: Fourfold counts the pieces left

The status bar SHALL read `Pieces left: {n}`, n being the regions without four
shaded squares, whatever the piece's shape. It SHALL say nothing once none is
left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6dn:e1ababb1j5ia5a4` is opened
- **THEN** the status bar reads "Pieces left: 6", then "Pieces left: 5" once
  the first is placed, and nothing of its own once the board is solved
