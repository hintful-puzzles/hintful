## ADDED Requirements

### Requirement: Hint: A square that joins a region is named as its piece

Where a step finds squares to be in a region whose letter is known, it SHALL say that
they are of that letter and pencil it on them, and SHALL NOT say that an edge can't be
a wall. Where the region has no letter, it SHALL say that they are in the same region.

#### Scenario: A lone letter with one way out

- **WHEN** a square with an L can grow over one edge alone
- **THEN** the step says that the square past it is an L, and applying it pencils L there
