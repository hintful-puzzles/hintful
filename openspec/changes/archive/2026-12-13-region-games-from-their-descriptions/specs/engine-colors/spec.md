## REMOVED Requirements

### Requirement: A ruled-out edge is discernible in both schemes

**Reason**: the role was shared by the edge boards' "no line", which the born
ones draw as the collection's cross. Loopy alone draws a faint whole edge, so
the color is its own.

**Migration**: the requirement below, over `loopyLineNo`.

## ADDED Requirements

### Requirement: Loopy's ruled-out edge is discernible in both schemes

Loopy's ruled-out edge (`loopyLineNo`) SHALL resolve to a color a clear step
off the board in both schemes, a mid gray, so that a player, and in
particular a keyboard player whose cursor walks the edges, can see where a
ruled-out edge lies while still reading it as disabled and not drawn.

#### Scenario: A ruled-out edge stands off a dark board

- **WHEN** the color is resolved for the dark scheme against the collection's
  board
- **THEN** its lightness stands off the board's by more than a step that reads
  as board
- **AND** it remains darker than ink
