## ADDED Requirements

### Requirement: A function of the cells that part others

`cut_cells(E, S)` SHALL be the cells without which two others of the cells `S`,
joined across the edges `E`, are not joined, in reading order.

#### Scenario: A cell that cuts off none of the set

- **WHEN** a cell parts the cells `E` joins, and all of `S` but itself lies on one side
- **THEN** it is not among `cut_cells(E, S)`
