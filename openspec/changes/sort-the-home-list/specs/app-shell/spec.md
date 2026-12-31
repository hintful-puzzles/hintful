## ADDED Requirements

### Requirement: The home screen's list has an order the player chooses

The home screen's list SHALL offer a choice of its order: by name, newest first
or recently played. It SHALL be by name until the player chooses, and SHALL keep
what they choose. A change of order SHALL leave no game out. The map SHALL NOT
offer the choice. While the search box holds text, the results SHALL be ranked by
how well they match, and the choice SHALL be away until the box is empty.

#### Scenario: The order is kept

- **WHEN** a player who chose recently played opens the home screen again
- **THEN** the list is first drawn in that order, the game played last at the top

#### Scenario: A search in a sorted list

- **WHEN** a player with newest first chosen types a game's name
- **THEN** that game is the first listed, and the choice of order is not shown

### Requirement: Newest first goes by the date a game's catalog entry states

Newest first SHALL put the game added last at the top, by the date its catalog
entry states, and games of one date by name. A game listed as a ruleset of
another SHALL have no date, and SHALL NOT move the other.

#### Scenario: Newest first

- **WHEN** the player chooses newest first on the list
- **THEN** the game added last is at the top, and every game listed by name is
  still listed

### Requirement: Recently played lists the unplayed games after the played

Recently played SHALL put the game played last at the top, and the games never
played on this device after the rest, by name.

#### Scenario: One game has been played

- **WHEN** a player who has played only Net chooses recently played
- **THEN** Net is at the top, and every other game follows by name
