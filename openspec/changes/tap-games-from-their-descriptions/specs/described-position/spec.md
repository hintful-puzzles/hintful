## ADDED Requirements

### Requirement: A limit the desc writes is said beside the moves

Where a planning game's `play.limit` names a size its ID writes, its status
bar SHALL say that size beside the moves made, as `Moves: 3 (limit 23)`. The
compiler SHALL refuse a `limit` that names any other size, or one beside
`left`, which counts paths in place of the moves.

#### Scenario: The fixture's limit is said

- **WHEN** a `tinting` board whose desc writes the limit 1 is loaded, and one
  press is made
- **THEN** the status bar says `Moves: 0 (limit 1)`, then `Moves: 1 (limit 1)`

### Requirement: A planning board blinks on the move that loses it

A planning game's board SHALL blink on the move the player makes that brings
it from ongoing to lost: three beats, every element in the error color on the
first and the third, as the move is made or redone. Undo SHALL NOT blink
it, and a board that cannot be lost never blinks.

#### Scenario: A snag blinks the cloth

- **WHEN** a Thrums thread is pulled while another is on its way out
- **THEN** the cloth blinks in the error color, and undoing the snag does
  not blink it
