## MODIFIED Requirements

### Requirement: The gate runs the source-scan tests as a pass ahead of the rest of the suite

The gate SHALL run the source-scan test files as a vitest pass of their own,
after the node guards of the fail-fast prefix and before the rest of the suite
and `vite build` start. When a scan fails, the gate SHALL fail without starting
either, except that a shard of CI's suite SHALL run its main pass and then
fail, since a second failure there would otherwise wait for another run.

#### Scenario: A commit breaks a source scan

- **WHEN** a staged change fails a source-scan test, such as a palette slot that
  departs from its shared role without a reason
- **THEN** the gate fails in the scan pass, before the main vitest pass or `vite
  build` start

#### Scenario: A push breaks a source scan and another test of one shard

- **WHEN** a shard of CI's suite holds a failing source scan and a failing test
  of the main pass
- **THEN** that shard's one run reports both failures, and fails

#### Scenario: A shard's only failure is a source scan

- **WHEN** a source scan fails in a shard whose main pass succeeds
- **THEN** the shard fails

### Requirement: A hook's run is held to a ceiling

The commit hook and the push hook SHALL each price their plan, before running any test, from the CPU time its files cost in the last runs recorded on that machine, and SHALL run only what fits the hook's ceiling, naming what they leave out. What a commit leaves out SHALL be CI's, and a push's that is asked to run tests; what a push leaves out SHALL be CI's.

#### Scenario: A commit selects most of the suite

- **WHEN** a commit stages a path that selects every test file outside the games, and their recorded cost exceeds the commit hook's ceiling
- **THEN** the hook runs the cheapest of them that fit and names the dearest it left out
- **BECAUSE** a commit that waits minutes on tests it did not ask for is the cadence this budget exists to protect, and a plan that cannot be split must still be committable without bypassing the gate

#### Scenario: A commit stages dear test files of its own

- **WHEN** a game's commit stages test files whose cost exceeds the ceiling, and a cheap cross-game guard records that game's capabilities
- **THEN** the guard still runs, with the game's cases
- **BECAUSE** charged with the staged files the ceiling left nothing for the guards, and a capability the commit removed was found by CI on `main`

#### Scenario: A commit left files to the push

- **WHEN** a commit hook left files out, every commit of the push was a game's own, and the push was asked to run tests
- **THEN** the push runs its whole plan rather than nothing
- **BECAUSE** the commits' plans no longer show what they ran

## ADDED Requirements

### Requirement: Some test files run in a hook whatever they cost

A selected file SHALL run whatever it costs, and SHALL NOT count against the hook's ceiling,
when no run has recorded it or the commit stages it. So SHALL a test that imports the list of
`Game`'s optional members, in a commit that changes more than comments where `Game` is
declared. These files SHALL be derived from the commit and from what each test imports, never
listed.

#### Scenario: A commit adds a member to `Game`

- **WHEN** a commit adds an optional member to `Game` that no help page accounts for, and the
  files it selects cost more than the ceiling
- **THEN** the commit hook fails on that member
