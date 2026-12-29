## ADDED Requirements

### Requirement: A born game's ID is read and written by its description's grammar alone

A born game's description SHALL state its game ID's grammar (`id:`), and the
engine SHALL read and write a desc by it alone, refusing what the grammar does
not write.

#### Scenario: A Tents desc is read and written byte for byte

- **WHEN** a Tents desc an earlier build dealt is read and written again
- **THEN** the desc written is the desc read

### Requirement: A born count may follow the board's squares and be bounded by tier

A number setting SHALL be refused past the board's squares where it says
`atMost: area`, and at them too where it says `under: area`; read,
where an ID leaves it out, as the squares divided by its `onePer`, rounded
down, or as the board's width where it says `absent: w`; and, in a full ID
naming a tier its `tiers` bound, refused below that tier's least, with the
sentence that the tier has no such puzzle.

#### Scenario: A map of more regions than squares is refused

- **WHEN** the `mapping` params `2x2n5` are checked
- **THEN** they are refused: regions must be at most the number of squares

#### Scenario: A count left out is one in eight squares

- **WHEN** the `mapping` params `8x8` are read
- **THEN** the board has 8 regions

#### Scenario: A Normal map of too few regions is refused

- **WHEN** a full ID asks for a `mapping` board `5x5n8dn`, or `3x3n9dn`
- **THEN** it is refused as no such Normal puzzle, while `5x5n9dn`, and
  `5x5n8` in a brief ID, are accepted

#### Scenario: Palisade's region size

- **WHEN** Palisade's params `7x9` and `4x4n16` are read
- **THEN** the first has regions of 7, and the second is refused as the
  board's own squares

## REMOVED Requirements

### Requirement: A born game's ID is its description's grammar

**Reason**: Its scenario promised to read what another app writes.

**Migration**: "A born game's ID is read and written by its description's grammar alone".

### Requirement: A born count may follow the board's squares and bound its tiers

**Reason**: It read a decimal count, which no build of this app wrote.

**Migration**: "A born count may follow the board's squares and be bounded by tier".
