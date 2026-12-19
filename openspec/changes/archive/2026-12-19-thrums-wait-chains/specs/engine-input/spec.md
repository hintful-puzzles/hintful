## ADDED Requirements

### Requirement: A game may hold a long press

A game that declares `input.longPressHolds` SHALL receive a long press as
`LEFT_BUTTON`, whatever the button toggle, and its lift as a canceled press,
with no release, so it shows what a held mouse button shows and makes no
move. Its right button SHALL be the toggle's and a two-finger tap's.

#### Scenario: A long press in a game that holds it

- **WHEN** a finger is held still past the hold time and lifted, in a game
  that declares `input.longPressHolds`
- **THEN** the game receives `LEFT_BUTTON`, and then a canceled press
