## MODIFIED Requirements

### Requirement: The game scope travels as one value beside the role toggle

The scope SHALL travel as a single value, `GATE_GAME_SCOPE`, honored only
beside `GATE_PRECOMMIT=1`, so it inherits that toggle's backstop. The name
filter that skips the cases and the helpers that narrow the assertions spanning
a sweep SHALL both be derived from it, so they cannot disagree about which
games ran. It SHALL have a value for no game at all, distinct from unset,
which is every game's. It SHALL list the engine's fixtures, together, where
their cases run.

#### Scenario: The scope is set without the role toggle

- **WHEN** a run has `GATE_GAME_SCOPE` set and `GATE_PRECOMMIT` unset
- **THEN** no case is skipped and no assertion is narrowed

#### Scenario: A commit stages no game

- **WHEN** the per-commit hook runs for a commit that stages no game's file
- **THEN** every case titled for a game is skipped, and reported as skipped

#### Scenario: A run about one game

- **WHEN** a commit stages one game's files alone, or a verdict on it is asked
- **THEN** the cases titled for a fixture are skipped with the other games'
- **BECAUSE** nothing in a game's own files can turn a fixture's case red

### Requirement: A commit runs the per-game work of the games it stages

The per-commit hook SHALL run per-game work for the games whose directories
hold a staged path, and for each game whose code reaches one, and for no
other: the cases titled `<id>: …` in the cross-game guards. A staged test
file SHALL run with every game's cases, and every selected test not titled
for a game SHALL run, a fixture's cases among them where a staged path is code
outside the games. When no game reaches a staged path the hook SHALL NOT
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

## ADDED Requirements

### Requirement: The hint sweeps run over the games a change reaches

`npm run test:hint-sweeps` SHALL walk the hints of the games whose code
reaches a path changed since the last push, committed or not, and SHALL name
them. Where a sweep reads a changed path that no game does, it SHALL walk
every game. It SHALL take games by name, and every game on asking.

#### Scenario: A planner changes

- **WHEN** the only changed path is a planner of the position board
- **THEN** the sweeps walk the games built on that board and no fill game

#### Scenario: The midend changes

- **WHEN** a changed path is the midend, which no game reads
- **THEN** the sweeps walk every game
