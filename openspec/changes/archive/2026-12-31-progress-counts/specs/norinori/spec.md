## ADDED Requirements

### Requirement: Status bar: Norinori counts the dominoes left

The status bar SHALL read `Dominoes left: {n}`, n being the dominoes not yet
shaded, one for each region. Two shaded squares side by side that touch no
third are a domino. It SHALL say nothing once none is left or the board is
solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `6x6dn:1c2aabeb2b2b2aa1c3daf` is opened
- **THEN** the status bar reads "Dominoes left: 7", then "Dominoes left: 6" once
  the first is placed, and nothing of its own once the board is solved
