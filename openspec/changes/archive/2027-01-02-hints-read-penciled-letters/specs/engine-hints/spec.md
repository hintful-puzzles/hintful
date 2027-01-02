## ADDED Requirements

### Requirement: A hint SHALL tell the player something their marks do not

A step SHALL NOT make only what right marks on the board already say, whichever kind of
mark a player can make they are.

#### Scenario: Marks the hint itself never makes

- **WHEN** a hint is asked for on a board that holds right marks of a kind no hint makes
- **THEN** its first step makes something those marks do not say

#### Scenario: A kind of mark no hint reads

- **WHEN** a game keeps a kind of mark that bounds the answer, and taking such marks
  off a board never changes the hint's plan
- **THEN** a guard over every game with a hint fails and names the kind
