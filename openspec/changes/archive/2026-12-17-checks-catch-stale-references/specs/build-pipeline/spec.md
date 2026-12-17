## MODIFIED Requirements

### Requirement: Nothing exports a symbol no other file imports

The gate's fast prefix SHALL refuse an export under `src/`, `vite-plugins/` or
`scripts/` that no other file imports, or that only test files import while its
own file does not read it. Each of the two SHALL have a ledger of the exports
kept anyway, with the reason for each, asserted exactly equal to the findings.

#### Scenario: an export loses its last importer

- **WHEN** the only import of an exported symbol is deleted
- **THEN** the gate fails, naming the symbol and its file
- **AND** deleting the export, or importing it again, makes the gate pass

#### Scenario: an export is imported only by tests

- **WHEN** an exported engine function's every importer is a test file, and
  nothing in its own file calls it
- **THEN** the gate fails, naming the symbol, unless the test ledger keeps it
  with a reason

#### Scenario: a live export is also unit-tested

- **WHEN** an exported function is called by its own file and imported only by
  its unit test
- **THEN** the check says nothing of it
