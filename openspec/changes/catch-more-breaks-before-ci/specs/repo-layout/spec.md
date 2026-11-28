## MODIFIED Requirements

### Requirement: The module layering is enforced, not merely observed

The source tree's layering SHALL be enforced by an automated check, a step of
the gate's fast checks, which a hook runs outside its ceiling of CPU time. No
game SHALL import another game: each game under `src/games/<puzzleId>/` is
independent, and shared behavior belongs in `src/engine/`. `preflight.ts` SHALL
import nothing that breaks its Baseline 2023 gate. The check SHALL read the
compiled descriptions too, which git does not track.

#### Scenario: A game reaches into another game

- **WHEN** a change adds an import from one game directory into another
- **THEN** the layering check fails in the commit hook and in CI
- **AND** the shared code is moved to `src/engine/` instead

#### Scenario: A commit closes an import cycle

- **WHEN** a commit's imports close a runtime cycle, and the tests it selects
  cost more than the commit hook's ceiling
- **THEN** the commit hook fails, naming the cycle

#### Scenario: A commit changes documentation alone

- **WHEN** every path a commit stages is one no test and no build reads
- **THEN** the hook does not run the layering check, since no import changed

### Requirement: The layering check guards its own reach

The layering check SHALL assert what it actually inspected: that every relative
source specifier in the tree resolves, and that the number resolved is far
above zero. Every rule reports offenders, and a resolver that resolves nothing
finds none. Each run SHALL also put planted trees through every rule, at least
one of which that rule refuses, by the code that reads the real tree.

#### Scenario: The checker is broken rather than the code

- **WHEN** the layering check's import resolution stops working, because a
  refactor edited it or the tree moved under it
- **THEN** the check fails, naming the specifiers it could not resolve
- **AND** it does NOT report zero violations, which is what a checker that
  inspected nothing would otherwise report

#### Scenario: The cycle search stops finding cycles

- **WHEN** an edit stops the search from reporting a cycle, and the tree has
  none
- **THEN** the check fails on its planted cycles

### Requirement: Engine modules are grouped by concern into layered directories

Every module under `src/engine/` SHALL sit in a directory declared, bottom
to top, in `src/engine/testing/engine-directories.ts`, and SHALL be imported
by its own path. A module SHALL import at run time only from its own
directory or one earlier in that list; a type-only import is erased and MAY
name any directory.

#### Scenario: A promoted helper lands in its concern

- **WHEN** a contributor promotes a helper a second game needs
- **THEN** it lands in the declared directory of what it is for, not at the
  top of `src/engine/`
- **AND** a helper made of parts is a directory inside its concern, as
  `board/grid/` is

#### Scenario: There is no engine-wide barrel

- **WHEN** a game imports the `Midend` or the `Game` contract
- **THEN** it names `midend/midend.ts` or `contract/game.ts`

#### Scenario: An upward runtime import is refused

- **WHEN** a module in `render/` imports the midend at run time
- **THEN** `scripts/checks/module-layering.ts` fails, naming the import

#### Scenario: A new directory states its place

- **WHEN** a contributor adds a directory under `src/engine/` without
  declaring it
- **THEN** the layering guard fails
