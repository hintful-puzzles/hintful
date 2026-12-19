## ADDED Requirements

### Requirement: Rules: A pull takes a thread that can come out before one that would snag

Of the threads a pull's marks let go next, it SHALL take one whose way out is
clear before one that would snag, and a thread SHALL snag only where none of
them can come out.

#### Scenario: Marks that name the nearest thread only

- **WHEN** A and B both wait only on C, B is also on A's way out, and the
  player pulls the chain
- **THEN** C, B and A come out in that order, and none snags
