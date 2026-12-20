## REMOVED Requirements

### Requirement: A game is registered by its directory

**Reason**: It registers a game by an `index.ts` and a `catalog.ts` that no
game has; every game is its description.
**Migration**: "A game is its description" below.

### Requirement: The TypeScript under src/games/ only shrinks

**Reason**: The count reached the registry's own lines, and the registry left
`src/games/`; a ratchet with nothing to count is a rule that a game's
directory holds YAML alone.
**Migration**: "A game is its description" below.

## MODIFIED Requirements

### Requirement: A new game is written as its description

A new game SHALL be written as its description, its plants and its cases, with
no TypeScript of its own, and `docs/new-game.md` SHALL give that one route. A
kind of game the engine cannot carry SHALL gain an engine capability, tested
on a fixture under `src/engine/testing/fixtures/`, never code in the game's
directory.

#### Scenario: A game directory gains TypeScript

- **WHEN** a TypeScript file is added under `src/games/`
- **THEN** the `games-hold-yaml` source rule refuses the commit

## ADDED Requirements

### Requirement: A game is its description

A game SHALL be registered and cataloged from its description alone: the
compiler writes its game module, its entry in the collection's catalog, and
its line in the module that loads every game, both indexes from one list. No
hand-kept file SHALL list the games. A directory under `src/games/` SHALL
hold YAML alone. The compiler SHALL refuse a game described anywhere but
`src/games/<id>/<id>.description.yaml`.

#### Scenario: A game directory with code

- **WHEN** a directory under `src/games/` holds a file that is not YAML
- **THEN** the gate refuses it, naming the file

#### Scenario: A game described under another name

- **WHEN** a description under `src/games/` states a `game` other than its
  directory's name
- **THEN** `npm run describe` fails, naming where that game's description
  belongs

#### Scenario: A new game joins the catalog

- **WHEN** a description is added under `src/games/<id>/`
- **THEN** the game is registered and its entry is in the catalog, with no
  other file edited

### Requirement: Every literal glob matches a file

Every literal pattern of an `import.meta.glob`, and of a `globSync` whose
`cwd` is the repository's root, SHALL match at least one file, and the gate
SHALL refuse one that does not in its fast prefix, naming the file and the
line. The check SHALL refuse planted patterns through the code that reads
the tree.

#### Scenario: A glob's files are gone

- **WHEN** the last file a guard's glob matches is deleted
- **THEN** the gate fails, naming the glob, rather than the guard passing
  over nothing

### Requirement: A path a comment cites is there

Every path from the repository's root that a script's comment, a stylesheet,
a shell script, a description or an ignore file cites SHALL name a file that
is there, and the gate SHALL refuse one that does not in its fast prefix. A
path written as an example carries a placeholder segment (`src/<dir>/x.ts`).

#### Scenario: A comment cites a moved file

- **WHEN** a module moves and a comment elsewhere still cites its old path
- **THEN** the gate fails, naming the comment's file and line
