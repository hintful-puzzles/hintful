## MODIFIED Requirements

### Requirement: Undo and redo have keyboard shortcuts

The app SHALL bind `Ctrl/Cmd+Z` to undo and `Ctrl/Cmd+Shift+Z` and `Ctrl+Y` to
redo, in every game, and `Ctrl/Cmd+S` SHALL stay bound to the combined
check-and-save. A control whose command has a chord SHALL show the first one,
where "The Bar does not draw a command's key" puts it. A letter pressed with Ctrl or
Command held SHALL reach no game, whether or not a command is bound to it.

#### Scenario: Undo from the keyboard

- **WHEN** a player presses `Ctrl/Cmd+Z` with moves to undo
- **THEN** the last move is undone

#### Scenario: Undo in a game that takes the letter Z

- **WHEN** a player of Pentominoes, whose Z is a shape, presses `Ctrl/Cmd+Z`
- **THEN** a move is undone and no shape is picked

#### Scenario: Check & save shows its key

- **WHEN** a player hovers the Bar's Check & save slot
- **THEN** its tooltip names `Ctrl/Cmd+S`
