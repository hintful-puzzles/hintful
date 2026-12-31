## ADDED Requirements

### Requirement: The home screen's list has an order the player chooses

The home screen's list SHALL offer a choice of its order, by name and newest
first among them, by name until the player chooses. Newest first SHALL put the
game added last at the top, by the date its catalog entry states, and games of
one date by name. A change of order SHALL leave no game out.

#### Scenario: Newest first

- **WHEN** the player chooses newest first on the list
- **THEN** the game added last is at the top, and every game listed by name is
  still listed
