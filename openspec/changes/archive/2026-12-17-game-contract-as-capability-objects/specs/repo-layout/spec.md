## MODIFIED Requirements

### Requirement: Engine modules are grouped by concern into layered directories

Every module under `src/engine/` SHALL sit in a directory declared, bottom
to top, in `src/engine/testing/engine-directories.ts`, and SHALL be imported
by its own path. A module SHALL import at run time only from its own
directory or one earlier in that list; a type-only import is erased and MAY
name any directory, except from `contract/`, whose modules that ship SHALL
import from no other engine directory, not even a type.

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

#### Scenario: A type the contract names from above is refused

- **WHEN** a module in `contract/` adds an `import type` from `render/`
- **THEN** `scripts/checks/module-layering.ts` fails, naming the import

#### Scenario: A new directory states its place

- **WHEN** a contributor adds a directory under `src/engine/` without
  declaring it
- **THEN** the layering guard fails
