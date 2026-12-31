# app-shell

## ADDED Requirements

### Requirement: A game's address is its name

A game's page and its help page SHALL be at the game's name in plain lowercase
letters and digits, computed from the catalog and stated nowhere else. A game
SHALL also open at its id, with everything a link there carries, and its address
bar SHALL then show the name. No two games SHALL share an address.

#### Scenario: A link made before a game had its name

- **WHEN** a player opens a link to a board at `/solo`, whose game is called Sudoku
- **THEN** that board opens, and the address bar shows `/sudoku`

#### Scenario: What a player kept under the earlier name

- **WHEN** a game is given another name
- **THEN** its saves, favorite and preferences are as they were

#### Scenario: A search for the earlier name

- **WHEN** a player types "solo" in the search box
- **THEN** Sudoku is listed
