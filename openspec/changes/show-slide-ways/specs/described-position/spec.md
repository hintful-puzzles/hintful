## ADDED Requirements

### Requirement: A held piece its rules keep to one axis shows it

Where a planning game's pieces are carried by a move and drawn as `pieces`, a
piece that the move takes only along its row, or only along its column, SHALL
be drawn with a double arrow along its longest straight run of cells that way.
The axis SHALL be read off the compiled move, asked of the piece alone on a
board with no wall, gate or other piece, so that the description states it
once and nothing in a piece's way is shown as a rule. A piece that goes both
ways or neither SHALL carry no arrow.

#### Scenario: A piece on rails

- **WHEN** a `railing` board is drawn on rails, where a wagon but the first
  goes only up and down
- **THEN** that wagon has an arrow down its longest run of cells, though others
  stand above and below it
- **AND** the same board drawn off rails has no arrow
