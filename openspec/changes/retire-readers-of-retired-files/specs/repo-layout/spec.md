## REMOVED Requirements

### Requirement: A game is registered by its directory

**Reason**: It registers a game by an `index.ts` and a `catalog.ts` that no
game has; every game is its description.
**Migration**: "A game is its description" below.

## ADDED Requirements

### Requirement: A game is its description

A game SHALL be registered and cataloged from its description alone: the
compiler writes its game module and its entry in the catalog's index. No
hand-kept file SHALL list the games. A directory under `src/games/` SHALL
hold no TypeScript. Loading the games SHALL fail when a game registers under
another name than its directory's.

#### Scenario: A game directory with code

- **WHEN** a directory under `src/games/` holds a `.ts` file
- **THEN** the gate refuses it, naming the file

#### Scenario: A new game joins the catalog

- **WHEN** a description is added under `src/games/<id>/`
- **THEN** the game is registered and its entry is in the catalog's index,
  with no other file edited
