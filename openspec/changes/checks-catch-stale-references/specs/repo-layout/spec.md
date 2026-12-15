## ADDED Requirements

### Requirement: A name a guide cites resolves in the tree

A backticked identifier-shaped name in `docs/`, `README.md` or `AGENTS.md`
SHALL occur in a tracked file outside the archive, the guides and `metrics/`,
unless a ledger names it with its reason, and the gate SHALL fail in its fast
prefix on one that does not. The ledger SHALL equal what does not resolve.

#### Scenario: A game's code is replaced by its description

- **WHEN** a commit deletes the last occurrence of a function that a guide
  cites as an exemplar
- **THEN** the gate fails, naming the guide and the name
- **AND** it passes once the sentence is deleted or names the capability that
  now carries the rule

#### Scenario: A guide gives an example name

- **WHEN** a guide writes a name only as an illustration, with no code behind it
- **THEN** that name is in the ledger with its reason, and a ledger entry that
  starts resolving fails the gate as an entry that no longer earns its place
