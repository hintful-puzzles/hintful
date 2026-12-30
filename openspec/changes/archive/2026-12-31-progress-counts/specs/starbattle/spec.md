## ADDED Requirements

### Requirement: Status bar: Star Battle counts the stars left

The status bar SHALL read `Stars left: {n}`, n being the stars the board takes
less those placed, right or wrong. It SHALL say nothing once none is left or
the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `5s1de:c2aacbca1bb2dc` is opened
- **THEN** the status bar reads "Stars left: 5", then "Stars left: 4" once
  the first is placed, and nothing of its own once the board is solved
