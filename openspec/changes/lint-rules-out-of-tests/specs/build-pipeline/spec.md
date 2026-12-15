## ADDED Requirements

### Requirement: A rule about the shape of our own source is a lint rule

A rule about our own source's syntax that a pattern over one file can state
SHALL be a Biome plugin rule, so the editor reports it. A rule about syntax
across files SHALL be an entry in one node runner in the gate's fast prefix,
which reports what each rule read and is floored. A test SHALL NOT read
source as text to assert its syntax.

#### Scenario: A test file mocks a module

- **WHEN** a test file calls `vi.mock`
- **THEN** the editor's Biome diagnostics name the call, and `biome ci .` fails
  the gate

#### Scenario: A guard needs a set across files

- **WHEN** a rule holds one spelling across every game's source
- **THEN** it is an entry in the runner's table, not a vitest file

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
