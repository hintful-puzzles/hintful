## MODIFIED Requirements

### Requirement: A carved board is one its hint can finish

A deal that carves its pieces SHALL keep a change to the board only where the
planner, within the same budget the hint has and within the deal's limit,
still finishes it.

#### Scenario: A merge that blocks the main piece

- **WHEN** merging two pieces would leave no line that finishes the board
  within the limit
- **THEN** the two pieces stay apart on the board dealt

### Requirement: A scattered board needs its ruleset

A description SHALL be able to give each of its rulesets a start of its own.
A deal that scatters its pieces SHALL start a board from a position that,
of those its pieces reach, takes the most journeys to finish within the
deal's limit, and SHALL deal it only where it takes strictly fewer under the
ruleset the description names. Where a search forward from the board dealt
does not find the count found backward from the finish, the deal SHALL
throw.

#### Scenario: A journey that cannot be taken back

- **WHEN** a game whose pieces can fall and not rise scatters a board, and
  the count found backward from the finish is not the board's fewest
- **THEN** the deal throws, and the board is not dealt
