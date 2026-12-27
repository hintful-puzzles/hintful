## MODIFIED Requirements

### Requirement: Hint: Each move is narrated by its consequence

The hint SHALL narrate each move by its consequence: whether it places a tile
where it belongs, or is a setting-up move that brings one within reach. It
SHALL outline the square the tile's journey ends on, where the tile is not on
it already. It SHALL use the shared sliding-tile hint vocabulary, SHALL NOT merely
restate the move, and SHALL NOT say a tile "belongs" twice in one sentence.

#### Scenario: A slide that stops short

- **WHEN** the step that opens a journey lands its tile short of the cell the
  plan is taking it to
- **THEN** the explanation says the move sets the tile up or sends it on its way
  to the outlined square, and does not say that it has arrived where it belongs
