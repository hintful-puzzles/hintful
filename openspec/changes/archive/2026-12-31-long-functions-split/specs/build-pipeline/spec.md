## MODIFIED Requirements

### Requirement: Function length and parameter count are held by the same ratchet

Biome's `noExcessiveLinesPerFunction` and `useMaxParams` SHALL run in the gate with caps that, like the complexity ceiling, equal the tree's highest unsuppressed value and are lowered in the commit that lowers it. Their targets are 70 lines and 6 parameters. Test files are outside the length rule: a `describe` callback is a list of cases, and its length says nothing about a function's shape.

#### Scenario: a function gains a seventh parameter after the target is reached

- **WHEN** the parameter cap is at its target and a function is given a
  seventh parameter
- **THEN** the gate fails, and the parameters are gathered into an options
  object or the function is split
