## MODIFIED Requirements

### Requirement: Status bar: Separate's status bar says how many letters a region holds

The status bar SHALL read "`k` letters per region" (`play.status`) for a board
of `k` letters, the same at every point of play, then `Regions left: {n}`, n
being the regions not yet closed off by walls at `k` squares, right or wrong.
The count SHALL be gone once none is left or the board is solved.

#### Scenario: A board of four letters

- **WHEN** the 4×4 board `ABAADBBDCADCCDCB` is opened
- **THEN** the status bar reads "4 letters per region   Regions left: 4"
