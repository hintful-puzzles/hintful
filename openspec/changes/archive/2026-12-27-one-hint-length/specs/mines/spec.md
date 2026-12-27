## MODIFIED Requirements

### Requirement: Hint: Each Mines hint step names its numbers and its reason

Each step of the hint SHALL name the number or numbers it reasons from and why
the ringed squares must be safe or must be mines: one number on its own, two
numbers sharing squares, a number whose squares sit inside another's, or the
count of mines left. Where a step reads four numbers and their names would
take its sentence past the limit, it SHALL name each two as a number inside
another, outlined.

#### Scenario: A satisfied number frees its other squares

- **WHEN** an opened number already touches all its mines
- **THEN** the hint marks that number and rings its other unopened squares as safe,
  saying so
