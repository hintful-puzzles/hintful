## REMOVED Requirements

### Requirement: Each checked statement's planted defect sits beside its description

**Reason**: One of its scenarios starts from a skeleton, and there is none.

**Migration**: "Each checked statement has a planted defect beside its
description", the same rule.

## ADDED Requirements

### Requirement: Each checked statement has a planted defect beside its description

Each technique a description or library states, and each dead-end claim, SHALL have its planted defect in the `<name>.plants.yaml` beside its description, keyed by the id the description states, and the soundness checks SHALL read the defects from there. The gate SHALL fail a description with a statement that has no planted defect, a planted defect that names no statement, or one that does not parse.

#### Scenario: A new technique without a plant fails in the gate

- **WHEN** a description gains a technique and its plants file does not
- **THEN** `plants.test.ts` fails, naming the description

#### Scenario: A plant outlives its technique

- **WHEN** a plants file names a technique its description no longer states
- **THEN** `plants.test.ts` fails, naming the description
