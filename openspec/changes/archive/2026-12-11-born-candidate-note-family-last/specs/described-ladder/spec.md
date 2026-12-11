## MODIFIED Requirements

### Requirement: Map runs its compiled ladder

Map's deal, hint and answer check SHALL run the techniques its description
states, compiled, as a born game's, and SHALL keep no hand-written rung; its
Unreasonable tier SHALL be the engine's answer search over the compiled
marks.

#### Scenario: A Tricky board's hint

- **WHEN** a Tricky Map board's hint weighs a region
- **THEN** the step is a firing of the compiled `weigh`, and the board was graded at Tricky by the compiled ladder

## REMOVED Requirements

### Requirement: A board may be cells alone, its neighbors a relation it deals

**Reason**: Map, the one board that was written so, is a born board of parts,
whose neighbors are read off its partition (`described-fill-game`, "A born
board's cells may be the parts of a partition of squares"). No description
states a board of cells alone, and the compiler no longer offers one.

**Migration**: State the board as `space.parts` with the relation
`borders: sides`.
