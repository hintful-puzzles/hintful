## REMOVED Requirements

### Requirement: The selector's walk reads the globs of every module it visits

**Reason**: Its scenario loads the games through a registry glob in
`src/games/index.ts`, which is gone; the games load through a generated index.
**Migration**: "The selector's walk reads every module's globs, and the games
through their index" below.

## ADDED Requirements

### Requirement: The selector's walk reads every module's globs, and the games through their index

The walk SHALL follow imports and SHALL read the `import.meta.glob` calls of
every module it visits, not only of the test file. A guard that reads source
through a helper reads what the helper's glob matches, and a scan of the test
file alone cannot see it. A glob that imports modules SHALL be followed into
every file its base can match, as an import of each, where each is a script
or JSON; otherwise it SHALL reach everything.

#### Scenario: A guard reads source through a helper

- **WHEN** an engine module is staged, and a guard reads engine source only
  through a helper module's glob
- **THEN** the guard is selected
- **BECAUSE** the helper's glob is read by every file that imports the helper,
  and a selector that read only the test file's own globs would skip it

#### Scenario: A test loads the games through their index

- **WHEN** a game's module is staged, and a test imports
  `src/generated/games.ts`, which loads every game
- **THEN** the test is selected
- **AND** a test that imports only the app's catalog, whose entries import
  no game's module, is not selected for it

### Requirement: A walk cut at the games reads their index as the games

The collection's generated indexes (the module that loads every game, and the
catalog) SHALL be read as reading the games: a walk cut at the games reaches
them, and not the compiler that writes them.

#### Scenario: The compiler changes

- **WHEN** a push changes a module of the compiler
- **THEN** a guard that reaches the games only through their index runs
  narrowed to the games the compiler builds, not whole

## MODIFIED Requirements

### Requirement: A commit runs the per-game work of the games it stages

The per-commit hook SHALL run per-game work for the games whose directories
hold a staged path, and for each game whose code reaches one, and for no
other: the cases titled `<id>: …` in the cross-game guards. A staged test
file SHALL run with every game's cases, and every selected test not titled
for a game SHALL run. When no game reaches a staged path the hook SHALL NOT
narrow.

#### Scenario: A commit touches a module every guard reads itself

- **WHEN** the only staged path is the midend
- **THEN** the hook runs the tests that reach it with the cases of the games
  whose code reaches it
- **BECAUSE** a game has no file of its own for such a commit to stage

#### Scenario: A commit touches the engine and one game

- **WHEN** the staged paths are an engine module and Pearl's description
- **THEN** the hook runs Pearl's cases, the cases of the games that reach the
  module, and no other game's

#### Scenario: A fill-engine or compiler change that moves a snapshot

- **WHEN** a commit stages only a change to the fill engine or to the
  description compiler that alters what the capability surface records
- **THEN** the commit is refused by the capability-surface guard
- **BECAUSE** a compiled module reads what the compiler wrote, so the walk
  takes the compiler's inputs as read by every reader of a compiled module

#### Scenario: A commit stages a cross-game guard

- **WHEN** a staged path is a test file outside the game directories
- **THEN** that file runs with every game's cases
- **BECAUSE** it is what the author just wrote

### Requirement: A glob is matched by its literal base directory

The glob channel SHALL match by the pattern's literal base directory, the
prefix before its first wildcard, and SHALL NOT evaluate the pattern: a
matcher that is subtly wrong silently skips a guard. It takes two narrowings,
true of every file the pattern matches. A match ends in the pattern's
literal last segment, or in the literal after a last segment of the form
`*<literal>`. And a match lies as many segments below the base as the pattern
has outside `**`, or more where it has a `**`.

#### Scenario: A staged file lies under a glob's base directory

- **WHEN** a test globs a directory with wildcards in the middle of its pattern,
  and a staged path lies under the literal prefix and ends as the pattern ends
- **THEN** the test is selected, whether or not the full pattern would match
  the path

#### Scenario: A file lies above every match of a glob

- **WHEN** a test globs `generated/games/*/*.ts` and the changed path is
  `generated/games.ts`
- **THEN** the glob does not select the test
- **BECAUSE** every file the pattern matches lies in a directory below
  `generated/games/`

### Requirement: A change to comments alone selects the tests that read the text

A source file outside the game directories whose code tokens are the same
before and after a change SHALL select only the tests that read it as text.
The comparison SHALL be made on the parser's tokens and never by matching
comment syntax. A test file SHALL NOT be treated this way, since a comment in
one can instruct the runner. The import graph cannot say which path selected a
file, so it SHALL be consulted only when some path changed in more than its
comments.

#### Scenario: A comment is corrected in the registry

- **WHEN** a change to `src/engine/midend/registry.ts` alters a comment and no
  token of code
- **THEN** the guards that scan it as text are selected, and no guard that
  only imports it

#### Scenario: A comment marker sits inside a regular expression

- **WHEN** a change alters the text of a regular expression that contains `/*`
- **THEN** the change is treated as a change to code
