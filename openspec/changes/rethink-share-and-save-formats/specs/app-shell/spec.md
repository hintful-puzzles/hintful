## ADDED Requirements

### Requirement: Nothing in the app sends a game to another app

No dialog and no help page SHALL say that a game, a game ID or a saved file
works in another app, or link a game to another site. Saying where a puzzle
came from, how it differs, and whose work it stands on is not such a mention.

#### Scenario: What the Share dialog offers

- **WHEN** the Share dialog is shown for any puzzle
- **THEN** it offers links to this game and to its type, a code of a link and, where the game has one, its text, and links to no other site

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

### Requirement: One file holds everything a device keeps

Preferences SHALL export to one file every saved game, the last save and the
latest game in progress of each puzzle, their checkpoints, and the preferences
and favorites; or the preferences alone. Preferences exported by an earlier
build SHALL still be read. A damaged file SHALL be refused before anything is
replaced.

#### Scenario: A new device

- **WHEN** a file of everything is imported on a device with no games
- **THEN** each game is there under its name with its checkpoints, and the preferences and favorites are in force

#### Scenario: A file from a newer version

- **WHEN** the file holds games of a puzzle this build does not have
- **THEN** the player is told how many are left out, and the rest can be imported

### Requirement: Importing everything says first what it replaces

Importing such a file SHALL first list what on this device it replaces, and do
nothing where the player cancels. It SHALL replace that and nothing else, all
of it or none, and SHALL leave whether the app is kept for offline use as it
is. A game in progress of the puzzle on screen SHALL go on its board, where
Undo brings back the one it replaced.

#### Scenario: A device with games of its own

- **WHEN** the file holds a game under a name this device has given to another
- **THEN** the player is shown that name before anything changes, and a saved game under any other name stays

### Requirement: An imported game opens on its own puzzle's page

Importing one game SHALL open it whichever page the player is on, going to its
puzzle's page where that is another. There it SHALL open over the game that
page resumes, so that Undo brings that one back. A game that does not open
SHALL be said not to, and the page SHALL have a board.

#### Scenario: A Solo game imported from Net

- **WHEN** a player on Net's page imports a file holding a Solo game
- **THEN** Solo's page opens with that game, its moves and its checkpoints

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

### Requirement: A link can hold what is played on its board

Where anything is played on a board, the Share dialog SHALL offer, beside the
link to the board, one that holds the marks too. Opening it SHALL give the
board with those marks, nothing to undo and its clock at zero, or resume the
game begun from that link on this device, and SHALL leave any other game of the
board there as it is. Marks that do not read SHALL leave the board as dealt,
and the app SHALL say so. A link sent by one build SHALL open in later ones.

#### Scenario: Going on with a game on another device

- **WHEN** a player opens on a phone the link their computer offers to the game as they have it
- **THEN** the board has the same marks and notes, and can be played on

#### Scenario: The same link tapped twice

- **WHEN** a player opens such a link, makes a move and opens the link again
- **THEN** the board has their move on it

#### Scenario: A link cut short by a messenger

- **WHEN** a link has lost the end of its marks
- **THEN** its board opens as dealt, and the app says the marks could not be read

### Requirement: A link is offered as a code a camera reads

The Share dialog SHALL show a QR code of the link to the game as it is, or to
the board where nothing is played or that link is too long to be read off a
screen, and SHALL say which. The code SHALL be dark on light with a margin, in
every color scheme, and SHALL fit the narrowest screen.

#### Scenario: On a phone in the dark scheme

- **WHEN** the code is shown on a 390-pixel-wide screen in the dark scheme
- **THEN** all of it is in sight, black on white

#### Scenario: A board whose marks make a long link

- **WHEN** the link with the marks is longer than a camera reads
- **THEN** the code is of the board, and the words under it say it is as dealt

## REMOVED Requirements

### Requirement: The app speaks of no other app a game could be taken to

**Reason**: Its scenario described the Share dialog's game ID, which is gone.

**Migration**: "Nothing in the app sends a game to another app".
