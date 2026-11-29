## ADDED Requirements

### Requirement: Rules: Under the one-axis ruleset a block moves only along its length

Slide SHALL have a ruleset, chosen by a parameter with presets of its own,
under which a block moves only along the longer side of the rectangle that
bounds it, the key block included. A block whose bounding rectangle has equal
sides SHALL NOT move. Boards without the ruleset SHALL play as they do today,
and their game IDs SHALL load unchanged.

#### Scenario: A block is dragged across its length

- **WHEN** a block one square tall and three wide, with empty squares above
  it, is held under the one-axis ruleset
- **THEN** no square above it is one it can reach

#### Scenario: A block with equal sides

- **WHEN** a board typed by hand holds a block of two squares by two under
  the one-axis ruleset
- **THEN** the board loads, and that block cannot be moved

### Requirement: Generation: A one-axis board needs its rule

Under the one-axis ruleset, the generator SHALL deal only boards whose
shortest solution would be strictly shorter if the blocks were free to move
both ways, and SHALL deal no block that the rule keeps from ever moving.

#### Scenario: A board the rule makes no harder

- **WHEN** a candidate board's shortest solution takes as many moves with its
  blocks free as it does under the rule
- **THEN** the generator does not deal it
