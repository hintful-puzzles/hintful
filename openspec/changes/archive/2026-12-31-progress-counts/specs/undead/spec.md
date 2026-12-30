## ADDED Requirements

### Requirement: Status bar: Undead counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers round the
edge not yet met. A number is met once every square its line of sight passes
is filled and it sees that many monsters. The totals are not counted. It SHALL
say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `3x3dn:1,1,1,LRLRLRc,0,,0,0,1,2,1,2,0,2,0,0` is opened
- **THEN** the status bar reads "Clues left: 6", then "Clues left: 4" once
  the first two are met, and nothing of its own once the board is solved
