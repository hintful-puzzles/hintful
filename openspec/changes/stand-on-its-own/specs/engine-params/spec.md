## ADDED Requirements

### Requirement: A game ID names its board on every build

A game ID the app hands out SHALL name its board, as `params:desc`, and never a
seed, and SHALL open the same board on every later build.

#### Scenario: A shared game ID reproduces its board

- **WHEN** a game ID the app handed out is entered on another build
- **THEN** the same board is produced
