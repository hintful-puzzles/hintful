## MODIFIED Requirements

### Requirement: Nothing exports a symbol no other file imports

The repository SHALL carry a check reporting every export under `src/`,
`vite-plugins/` and `scripts/` that no other non-test file imports. It SHALL
run in the gate's fast prefix, with one ledger naming every export kept with
no importer and another naming every export kept for tests alone, each with
its reason. Each ledger SHALL be asserted exactly equal to the check's
findings, so an entry that stops earning its place fails as loudly as a new
dead export.

#### Scenario: an export loses its last importer

- **WHEN** the only import of an exported symbol is deleted
- **THEN** the gate fails, naming the symbol and its file
- **AND** deleting the export, or importing it again, makes the gate pass

#### Scenario: an export is imported only by tests

- **WHEN** an exported engine function's every importer is a `*.test.ts` file
- **THEN** the gate fails, naming the symbol, unless the test ledger keeps it
  with a reason
