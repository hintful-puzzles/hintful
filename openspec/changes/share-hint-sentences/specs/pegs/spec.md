## MODIFIED Requirements

### Requirement: Hint: Pegs' hint claims about the other jumps only what the search settled

Where the step shows neither a jump that cuts a peg off nor a shape to clear,
and some other jump was proved unable to finish, the step SHALL draw an arrow
on each other jump a finish was found after, and SHALL say only these avoid a
dead end only when no other jump was left unsettled. A step SHALL say every
jump avoids a dead end only where a finish was found after each one.

#### Scenario: The only jump that can finish

- **WHEN** every jump but one from the position leaves a board no line of jumps finishes from
- **THEN** the step for the remaining jump says every other jump leads to a dead end

#### Scenario: A jump the search could not settle

- **WHEN** some other jump was proved to lose and another was neither found to finish nor proved to lose within the allowance
- **THEN** the step draws arrows only on jumps a finish was found after, and does not say that only those can finish
