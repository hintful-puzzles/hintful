## MODIFIED Requirements

### Requirement: Only a tier named Unreasonable requires Search

A tier whose boards can require Search SHALL be named `Unreasonable`, and no
other tier name SHALL require it. A tier whose boards the game's hint finishes
SHALL NOT be named `Unreasonable`, however long the way.

#### Scenario: A tier that can require guessing says so in its name

- **WHEN** a game's generator can emit, at a given tier, a board whose solution
  needs a propagating trial
- **THEN** that tier is named `Unreasonable`

#### Scenario: A hardest tier that only takes longer

- **WHEN** a game's hint finishes the boards of its hardest tier, by more steps
  than those of the tier below
- **THEN** that tier has the scale's next name, as Lamps' has Hard
