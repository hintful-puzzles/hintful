## MODIFIED Requirements

### Requirement: Status bar: Cube's status bar reads the count of rolls

The status bar SHALL read `Moves: ` and the number of rolls that led to the
position on display.

#### Scenario: An undone roll is not counted

- **WHEN** three rolls are made and the last is undone
- **THEN** the status bar reads `Moves: 2`
