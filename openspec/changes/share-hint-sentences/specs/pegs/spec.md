## MODIFIED Requirements

### Requirement: Hint: Pegs' hint claims about the other jumps only what the search settled

Where the step shows neither a jump that cuts a peg off nor a shape to clear,
it SHALL stripe the other jumps proved unable to finish, and draw an arrow
along each where they are several. Where every other jump was settled and
those that avoid a dead end are fewer, it SHALL draw an arrow on each of those
instead and say only they do. A step SHALL say every jump avoids a dead end
only where a finish was found after each one.

#### Scenario: The only jump that can finish

- **WHEN** every jump but one from the position leaves a board no line of jumps finishes from
- **THEN** the step for the remaining jump says every other jump leads to a dead end

#### Scenario: A jump the search could not settle

- **WHEN** some other jump was proved to lose and another was neither found to finish nor proved to lose within the allowance
- **THEN** the step stripes only the jump proved to lose, and does not say that every other one avoids a dead end
