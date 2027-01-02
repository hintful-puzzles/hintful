## MODIFIED Requirements

### Requirement: Hint: A Separate hint says why its edge is forced

The hint SHALL say, of two touching regions that hold the same letter, that
they can't join, so the edge between them must be a wall; of two regions a
wall already separates, that the edge between them must be a wall too; and of
a region short of its size with one square left to take, that the squares on both
sides of the edge to it must be in one region.

#### Scenario: Two lone squares with one letter

- **WHEN** two neighboring squares joined to nothing both hold an A
- **THEN** the step says "These two As can't share a region, so the edge
  between them must be a wall."

#### Scenario: A region and a lone square

- **WHEN** a region the player has joined holds an A and a lone A touches it
- **THEN** the step says "The striped region already holds an A, so the
  outlined A can't join it: the edge between them must be a wall."

#### Scenario: One square left to take

- **WHEN** a region of two squares on a board of four letters has one square
  left that it may take
- **THEN** the step says "This region has 2 of its 4 squares and just one way left to
  grow, so the squares on both sides of this edge must be in one region."
- **AND** of a lone A in the same case it says "This A needs a region of 4 squares and
  has just one way left to grow, so the squares on both sides of this edge must be in one
  region."
