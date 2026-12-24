## ADDED Requirements

### Requirement: Rules: Every line is painted with its band

The board SHALL be solved when every line is painted, the lines of each band alike
and those of different bands differently. Which color a band has SHALL not matter.

#### Scenario: Two bands' colors are swapped

- **WHEN** a solved board's red lines are painted blue and its blue lines red
- **THEN** it is solved

### Requirement: Rules: A band is tight, and lies whole over or under another

A band SHALL be a closed loop of lines that never bends inward and turns at a peg
once. A band that lies on top of another at one crossing SHALL lie on top of it at
every one, and no bands SHALL go round in a circle, each on top of the next.

#### Scenario: Two lines that cross

- **WHEN** two lines cross
- **THEN** they are of different bands

### Requirement: Rules: Only lines wrongly painted alike are a mistake

Check & Save SHALL report lines painted alike that are of different bands. It SHALL
not report two pieces of one band painted differently.

#### Scenario: One band in two pieces

- **WHEN** two lines of a band are red, its two others are blue, and no other line is
  painted
- **THEN** no mistake is reported

### Requirement: Generation: Every board has one answer

Every board dealt SHALL have one way to part its lines into bands. No two lines of
it SHALL meet at a peg or cross at an angle too narrow to tell them apart.

#### Scenario: A board whose lines could be paired two ways

- **WHEN** the dealer lays bands whose lines make a second set of bands by the rules
- **THEN** it does not deal that board
