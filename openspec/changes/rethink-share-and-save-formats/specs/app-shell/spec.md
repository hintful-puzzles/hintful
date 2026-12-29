## ADDED Requirements

### Requirement: Nothing in the app sends a game to another app

No dialog and no help page SHALL say that a game, a game ID or a saved file
works in another app, or link a game to another site. Saying where a puzzle
came from, how it differs, and whose work it stands on is not such a mention.

#### Scenario: What the Share dialog offers

- **WHEN** the Share dialog is shown for any puzzle
- **THEN** it offers the link to this game, the link to its type and, where the game has one, its text, and links to no other site

#### Scenario: Exporting a saved game

- **WHEN** a player opens the help of the dialog that saves or opens a game
- **THEN** it speaks of files this app exported and of importing them into this app

### Requirement: A link is short, and survives the message it is sent in

A link to a game or a type SHALL write the `:`, `,` and `/` of its ID as they
are, and SHALL end in a letter or a digit, any other last character being
escaped. A link that escapes them, as earlier builds wrote, SHALL open the same
game.

#### Scenario: A board of comma-separated clues

- **WHEN** a Same Game board `3x1c3s2:1,2,3` is shared
- **THEN** its link ends in `?id=3x1c3s2:1,2,3`

#### Scenario: An ID that ends in a comma

- **WHEN** an Adjacent board is shared, whose ID ends in a comma
- **THEN** the link's last comma is escaped, and the link opens that board

### Requirement: A player's own save asks the browser to keep it

When a player saves a game themselves, by name or by the quick save, the app
SHALL ask the browser to keep its storage, at most once a visit. An autosave
SHALL NOT ask. The save SHALL NOT wait for the answer or depend on it.

#### Scenario: The browser refuses

- **WHEN** a player saves a game and the browser declines to keep the storage
- **THEN** the game is saved, and nothing is said

### Requirement: An exported file holds a game with its checkpoints

An exported file SHALL state its format's version and hold a list of games,
each its save and its checkpoints. Importing it SHALL restore both. A file from
before the format, one bare save, SHALL still be read. A file that is neither
SHALL be refused in a sentence, a later version's as such.

#### Scenario: A game with checkpoints goes to another device

- **WHEN** a game with two checkpoints is exported, and the file is imported on another device
- **THEN** the game opens with its moves and both checkpoints

#### Scenario: A file exported by an earlier build

- **WHEN** a file holding one bare save is imported
- **THEN** the game opens, with no checkpoints

### Requirement: A saved game opens with its checkpoints

A game opened from a named save, the quick save, an autosave or a file SHALL
have the checkpoints it was saved with, whichever of the engine's answer and
its word of the new board reaches the page first.

#### Scenario: The board arrives after the answer

- **WHEN** a game saved with a checkpoint is opened over another, and the engine's notice of the new board comes after its answer
- **THEN** the opened game has the checkpoint, and the game it replaced keeps its own for Undo

### Requirement: A game opened without its moves is said to be, and kept

Where a save opens at its position alone, the app SHALL say, where a hint's
words go and until the board next changes, that the board is as it was left and
its earlier moves cannot be undone. It SHALL drop the checkpoints, which number
those moves, and SHALL keep the autosave of such a board before any move is
made on it.

#### Scenario: An autosave whose moves are gone

- **WHEN** a player returns to a puzzle whose autosave no longer replays, and leaves without a move
- **THEN** the board is shown as they left it, with the words, and is there on the next visit

## REMOVED Requirements

### Requirement: The app speaks of no other app a game could be taken to

**Reason**: Its scenario described the Share dialog's game ID, which is gone.

**Migration**: "Nothing in the app sends a game to another app".
