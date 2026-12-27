## MODIFIED Requirements

### Requirement: Hint: Net's hint seals off what a wire could reach

A way of turning a tile SHALL count as sealing a group off when the squares
its wires could reach, with the tile, fall short of the grid. A wire
reaches the square it enters and leaves it only across a side that square
could carry it on to. Then it crosses any side two squares that are not dead
ends could both carry a wire across, never back across a side of the tile
or of the square it entered, and reaches the dead ends beside. The step SHALL
stripe the smaller of the two parts the way would split the grid into, the tile
in neither, which is where the split shows.

#### Scenario: A straight between two dead ends

- **WHEN** the hint is followed on `5x5wde:5196412d61c4dd89ee7392653`
- **THEN** the plan finishes the board, every step agreeing with its one
  answer, and one step turns a straight because, lying across, it would join
  the striped dead ends, one across the wrapped edge, closing all three off
