## MODIFIED Requirements

### Requirement: Every cataloged puzzle has a help page, and every page a cataloged game

Every cataloged `puzzleId` SHALL have a help page, and every help page SHALL
name a cataloged game. Both directions SHALL be asserted automatically.

#### Scenario: Every cataloged puzzle has a help page

- **WHEN** the help coverage is checked
- **THEN** every `puzzleId` in the catalog has a description at
  `src/games/<puzzleId>/<puzzleId>.description.yaml` that carries `help`
- **AND** every description that carries `help` names a cataloged game and
  sits at that game's path
- **AND** both directions are asserted, so a page orphaned by a rename is caught
  as well as a game with no page
