## ADDED Requirements

### Requirement: The rules of Nurikabe

Each square SHALL be sea or island. Every island, squares joined along their
sides, SHALL hold exactly one number and have that many squares. The sea SHALL be
one group joined along sides, and SHALL cover no 2×2 block. Every board dealt SHALL
have exactly one answer.

#### Scenario: A block of sea

- **WHEN** the player makes all four squares of a 2×2 block sea
- **THEN** the block is shown as an error, and the board is not solved
