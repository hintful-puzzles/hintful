## ADDED Requirements

### Requirement: A planning game is born from its description

A planning game MAY be born from its description: `positionGame` of its
compiled module SHALL be the whole game, and its directory SHALL hold no
TypeScript but its tests. Every move made, a saved move and each move of a
Solve included, SHALL be one the compiled rules call legal.

#### Scenario: Flip and Fifteen are their descriptions

- **WHEN** the catalog and the registry are read
- **THEN** Flip and Fifteen are in both, and neither directory holds a
  TypeScript file that is not a test

#### Scenario: A saved move the rules refuse

- **WHEN** a born planning game is given a saved move its rules call illegal
- **THEN** the move is refused and the position is unchanged

### Requirement: A born planning game's gesture gives its move's binders

A born planning game's description SHALL state a gesture for each move a
player makes, and the compiler SHALL refuse one that leaves a binder which
neither the gesture nor the position gives, naming the move and the binder.

#### Scenario: A gesture that leaves a binder unbound

- **WHEN** a description gives a tap to a move that binds two free cells
- **THEN** it does not compile, and the message names the move and the cell
  the tap does not give

### Requirement: A born planning game's hint is a named planner's

A born planning game's hint SHALL be planned by an engine planner its
description names, which reads the position only through the compiled rules
and the description's layers and relations. The planner SHALL give each
move with facts about it. The step SHALL be the first the description
states whose condition holds of the position before the move, the move and
those facts, and its words SHALL be the description's `steps`.

#### Scenario: Flip's hint is the planner its description names

- **WHEN** a hint is asked for on a dealt Flip board
- **THEN** each step is a press from the named planner's shortest answer,
  in words its description states
