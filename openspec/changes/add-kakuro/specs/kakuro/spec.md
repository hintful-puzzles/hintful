## ADDED Requirements

### Requirement: The rules of Kakuro

Each white square SHALL hold a digit from 1 to 9. The digits of each run, the white
squares in a row between walls across or down, SHALL add up to the run's number, and
no digit SHALL be in a run twice. Every white square SHALL be in a run each way.
Every board dealt SHALL have exactly one answer.

#### Scenario: A digit twice in a run

- **WHEN** the player writes one digit in two squares of a run
- **THEN** both are shown as an error, and the board is not solved
