## REMOVED Requirements

### Requirement: A scaffolding script stamps out a new game from the skeleton

**Reason**: Every game is its description alone, and a new game is written as
one (owner, 2026-12-19). A skeleton of hand-written TypeScript is a second way
no game takes.

**Migration**: A new game starts from its description ("A new game is written
as its description"). A kind of game the engine cannot carry gains an engine
capability, tested on a fixture under `src/engine/testing/fixtures/`.

### Requirement: The scaffold checks its copy and prints what it leaves undone

**Reason**: There is no scaffold.

**Migration**: `npm run game -- <gameId>` names what a new game owes.

### Requirement: The scaffold registers its copy and owes its spec

**Reason**: There is no scaffold.

**Migration**: The compiler writes a described game's registration and catalog
entry.

### Requirement: The scaffold promises no C oracle

**Reason**: There is no scaffold.

**Migration**: None.

### Requirement: An edges game is stamped from a skeleton of its own

**Reason**: The skeletons are retired.

**Migration**: An edges game is a description, as Slant and Tracks are.

### Requirement: A hidden-answer game is stamped from a skeleton of its own

**Reason**: The skeletons are retired.

**Migration**: A hidden-answer game is a description, as Guess is.

## ADDED Requirements

### Requirement: A new game is written as its description

A new game SHALL be written as its description, its plants and its cases, with
no TypeScript of its own, and `docs/new-game.md` SHALL give that one route. A
kind of game the engine cannot carry SHALL gain an engine capability, tested
on a fixture under `src/engine/testing/fixtures/`, never code in the game's
directory.

#### Scenario: A game directory gains TypeScript

- **WHEN** a TypeScript file that is not a test is added under `src/games/`
- **THEN** the `game-lines` gate step refuses the commit

## MODIFIED Requirements

### Requirement: A guide section is one rule, readable alone

A guide's `What every game does` SHALL say what a game does for the concern,
in the order it is done. Every section after it SHALL state one rule, contract
or helper and SHALL be readable without the sections around it, with at most
one sentence of reason beside a rule. A guide SHALL NOT tell how a named game
came to teach a rule; a game is named as the exemplar to read.

#### Scenario: A rule was learned from one game

- **WHEN** a change teaches a rule on one game that other games must follow
- **THEN** the guide gains the rule and names the game as its exemplar
- **AND** what is true of that game alone goes to its spec or to a comment on
  the lines it explains

#### Scenario: A guide describes a cross-game guard

- **WHEN** a guard holds every game to a rule
- **THEN** the guide says what a game owes the guard and the command that runs it
- **AND** how the guard finds its population and what it once missed is in the
  guard's own header
