## MODIFIED Requirements

### Requirement: Hint explanation surfaces independent of the status bar

The displayed step's explanation SHALL reach the UI's hint banner whenever a
hint is displayed, whether or not the game has a status bar (provides
`statusParts`). It SHALL ride the `status-bar-change` notification beside the
status-bar text, and the `Midend` SHALL emit that notification for a game that
has either a status bar or a `hint`.

#### Scenario: A no-status-bar game shows and clears the hint banner

- **WHEN** a game with a `hint` method and no `statusParts` is sent a
  hint request, and then the player makes a move
- **THEN** the midend emits the hint explanation while the hint is displayed
- **AND** the explanation is cleared (emitted empty) once a move hides the hint
