## ADDED Requirements

### Requirement: Status bar: Pentominoes counts the regions left

The status bar SHALL read `Regions left: {n}`, n being the regions of five
squares not yet walled off, whatever their shapes. It SHALL say nothing once
none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5x5:FdLkW` is opened
- **THEN** the status bar reads "Regions left: 5", then "Regions left: 4" once
  the first is placed, and nothing of its own once the board is solved
