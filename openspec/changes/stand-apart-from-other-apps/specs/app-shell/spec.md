## ADDED Requirements

### Requirement: The app speaks of no other app a game could be taken to

No dialog and no help page SHALL say that a game, a game ID or a saved file
works in another app, or link a game to another site. Saying where a puzzle
came from, how it differs, and whose work it stands on is not such a mention.

#### Scenario: The Share dialog's game ID

- **WHEN** the Share dialog is shown for any puzzle
- **THEN** the game ID's hint says where this app takes it, and the dialog links to no other site

#### Scenario: Exporting a saved game

- **WHEN** a player opens the help of the dialog that saves or opens a game
- **THEN** it speaks of files this app exported and of importing them into this app

### Requirement: Every game the app names is named by its board

Everything the app shows a player as naming a game, or lets them copy or
share, SHALL name the board itself as its game ID (`params:desc`, full params),
never a random seed. A seed names a board only through a generator, and this
project's generators change, so a seed handed out today can name a different
board tomorrow. The same ID SHALL serve showing, sharing, saving and reopening
the board.

#### Scenario: The link to this specific game

- **WHEN** the Share dialog is shown for a board dealt by New Game
- **THEN** its "This specific game" link carries the board's game ID
- **AND** the dialog shows no random seed

## MODIFIED Requirements

### Requirement: A seed ID still deals a game

A `#seed` ID arriving from a link or a paste SHALL still
deal a game, the one the current generator deals for it.

#### Scenario: A seed ID still opens

- **WHEN** a player opens a `params#seed` ID
- **THEN** the app deals the board the current generator deals for that seed

## REMOVED Requirements

### Requirement: The app hands out boards, never seeds

**Reason**: It offered links to Simon Tatham's site, which are gone.

**Migration**: "Every game the app names is named by its board".
