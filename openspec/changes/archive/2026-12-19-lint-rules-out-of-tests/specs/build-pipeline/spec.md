## ADDED Requirements

### Requirement: A rule about the shape of our own source is a lint rule

A rule about our own source's syntax that a pattern over one file can state
SHALL be a Biome plugin rule, so the editor reports it. A rule about syntax
across files SHALL be an entry in one node runner in the gate's fast prefix,
which reports what each rule read and is floored. A test SHALL NOT read
source as text to assert its syntax alone: it does so only beside something it
runs, such as a population taken from the registry or a compiled module.

#### Scenario: A test file mocks a module

- **WHEN** a test file calls `vi.mock`
- **THEN** the editor's Biome diagnostics name the call, and `biome ci .` fails
  the gate

#### Scenario: A guard needs a set across files

- **WHEN** a rule holds one spelling across every game's source
- **THEN** it is an entry in the runner's table, not a vitest file

## RENAMED Requirements

- FROM: `### Requirement: The role toggle is the hook's alone, and a test holds it there`
- TO: `### Requirement: The role toggle is the hook's alone, and the gate holds it there`

## MODIFIED Requirements

### Requirement: The role toggle is the hook's alone, and the gate holds it there

The CI backstop SHALL be asserted by a source rule of the gate: it SHALL fail
if the role toggle is ever set in CI, or if either local hook stops setting it.
Set in both places, the deferred assertions run nowhere while both runs report
green. The same rule SHALL hold the push hook to passing the gate its base
commit, and the per-commit hook to passing none.

#### Scenario: The role toggle leaks into CI

- **WHEN** the CI workflow is edited to set the role toggle, or a local hook
  stops setting it
- **THEN** the gate's fast checks fail naming it
- **BECAUSE** every deferral rests on CI being the backstop, and a toggle set in
  both places means the deferred assertions run nowhere while both runs report
  green

### Requirement: The skippable paths are asserted to have no reader

The set of paths the documentation-only shortcut skips SHALL be asserted and
not assumed: a source rule of the gate SHALL fail if a module the skipped steps
load acquires a read of a path in that set. The rule SHALL take the set from
the shortcut's own pattern in `scripts/gate.sh`, and SHALL key on the shape of
a read (a file-reading call or an import whose path is written out) and not on
the paths' names, since the documentation is cited in prose throughout the
sources.

#### Scenario: A skippable path acquires a reader

- **WHEN** a test, source or build-side module begins reading a path the gate
  may skip
- **THEN** the gate's fast checks fail, naming the file and the path
- **BECAUSE** the exception's whole basis is that those paths reach nothing, and
  a check skipped for a path that has become real is a dropped check reporting
  success

#### Scenario: What the skipped steps load

- **WHEN** the rule gathers the modules to scan
- **THEN** they are the sources and tests under `src/`, the build's
  configuration and its plugins, the test runner's configuration, and the
  TypeScript under `scripts/`: the test selector, the source rules and the test
  files run on demand

#### Scenario: A check in the fast prefix reads the documentation

- **WHEN** a node check the gate runs ahead of the shortcut reads `docs/`, as
  the engine catalog's and the spelling guard's do
- **THEN** the rule does not scan it, since the shortcut does not skip it

#### Scenario: A path is added to the shortcut's pattern

- **WHEN** a path that a test globs, or that a module imports as text, is added
  to the pattern in `scripts/gate.sh`
- **THEN** the rule fails on that path with no second list to update

#### Scenario: A path assembled as the code runs

- **WHEN** a module reads a file whose path it builds from parts and does not
  write out
- **THEN** the rule does not see that read, which is the bound of what it
  measures

### Requirement: The gate's fast checks run past a refusal on request

The repository SHALL provide `npm run fast-checks`, which runs the steps of
the gate's fast prefix, through the gate's own list, over what the working
tree changed, staged or not, and ends by naming every refusal with the command
that reproduces it. It SHALL first apply `npm run fix` and name each file that
wrote. The gate itself SHALL write nothing.

#### Scenario: A commit owes four cheap checks

- **WHEN** the working tree holds a British spelling, an unused export, an
  absence spelled `undefined` and a requirement over the validator's limit
- **THEN** one run names all four, each with its command, and exits nonzero

#### Scenario: An archive appends a requirement out of order

- **WHEN** the command runs after an archive that appended a game spec's
  requirement after a later subject
- **THEN** the spec is put in order, the file is named, and the subject check
  passes

#### Scenario: The gate meets the same refusals

- **WHEN** a commit carries those refusals
- **THEN** the gate names all four too, and writes nothing

### Requirement: The research tools' guards run in CI

The development tools under `research/` import `src/`, so a change there can
break them. Their quick guards, each file named `*.guard.test.ts`, SHALL run
in CI's gate workflow on every push, as a step of their own beside the gate,
and a source rule of the gate SHALL hold that step in the workflow. A commit
touching only `research/` keeps the documentation-only path, since the prefix's
typecheck compiles the tools before that shortcut.

#### Scenario: A compiler contract breaks a research tool

- **WHEN** a change to `src/describe/` makes the compiler refuse what a
  research tool builds
- **THEN** CI's research-guards step fails on the push that carries it

#### Scenario: The step is removed from the workflow

- **WHEN** the gate workflow no longer runs `npm run test:research-guards`
- **THEN** the gate's fast checks fail

## REMOVED Requirements

### Requirement: The gate runs the source-scan tests as a pass ahead of the rest of the suite

**Reason**: The source scans become lint rules and runner entries, which the
gate's fast prefix runs before any test; no vitest pass of scans remains.

**Migration**: A per-file rule is a Biome plugin; a cross-file one an entry
in the source-rules runner; a behavioral test runs in the one test pass.

### Requirement: Source-scan membership is derived from what the file is

**Reason**: With no scan pass, there is no membership to derive.

**Migration**: None; `scripts/checks/source-scans.ts` is deleted.

### Requirement: The scan pass and the main pass partition the suite

**Reason**: The suite is one pass again, so there is no partition to check.

**Migration**: None; the partition check is deleted with the scan pass.
