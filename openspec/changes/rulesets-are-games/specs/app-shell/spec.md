## ADDED Requirements

### Requirement: A game is listed as a ruleset of another by its catalog block alone

A description's `catalog:` SHALL either give the game a card of its own or list
it as a ruleset of a game that has one. Listing it either way SHALL change the
entries of the generated catalog and no code of any other module, and SHALL keep
the game's id, and with it its page, saves, links, favorites and preferences.
The compiler SHALL refuse a ruleset of no game or of a ruleset, one that states
rulesets of its own, and a game with others listed beside it whose own puzzle
has no name.

#### Scenario: A game becomes another's ruleset

- **WHEN** a game's `catalog:` block is changed to list it under another, whose
  block names its own puzzle
- **THEN** the modules of both games compile as they did, and what a player had of
  either opens

#### Scenario: A ruleset of a ruleset

- **WHEN** a game is listed under one that is itself listed under another
- **THEN** it does not compile, and the message names the game it is under

### Requirement: Games listed under one card are shown as one puzzle

The home screen, the quick-switch, the search, the family chips and the count of
puzzles SHALL show one card for a game and those listed as its rulesets, under
the game's name. The card SHALL be found by any of their other names and by their
rulesets' names, SHALL be a favorite or in progress where any of them is, and
SHALL open the one of them last opened or played, or its own game at first.

#### Scenario: A player had a game before it was listed under another

- **WHEN** a player with a favorite of Skein and a board of it in progress opens
  the home screen
- **THEN** Mikado's card is a favorite with a game in progress, and opens that
  board

### Requirement: A game listed under another goes by the other's name

The page of a game listed as a ruleset SHALL be headed by its card's name, and a
place that tells the games of a card apart, such as a list of saved games, SHALL
add the ruleset's. A board's type SHALL be said behind the ruleset's name unless
its words say it.

#### Scenario: A board of ropes is named

- **WHEN** a board of twenty ropes is open
- **THEN** its page is headed "Mikado", its type reads "20 ropes", and its saves are
  listed under "Mikado: Ropes"

### Requirement: The Type menu and the Custom dialog offer the rulesets listed beside a game

On the page of a game with others listed beside it, or listed beside another, the
Type menu SHALL hold each one's types under its ruleset's name, in one order on
every page, and the Custom dialog SHALL have a Game mode field that shows the
fields of the one chosen.

#### Scenario: The menu of either page

- **WHEN** the Type menu is opened on a board of Sticks, and on one of Ropes
- **THEN** both list the types of Sticks and then those of Ropes, and check the
  type of their own board alone

#### Scenario: The Game mode is changed by keyboard

- **WHEN** a player moves from Sticks to Ropes in the Custom dialog's Game mode with
  the arrow keys
- **THEN** the dialog shows the fields of Ropes, and the keyboard is still in the Game
  mode

### Requirement: A type of another ruleset opens that ruleset's page

Choosing a type of another ruleset SHALL open that game's page at the type. The
board left there SHALL be kept where it is of the type, and else replaced as that
page's own menu replaces it, and the board left behind SHALL be found again on
going back.

#### Scenario: A type of another ruleset

- **WHEN** a player on a board of Sticks chooses "20 ropes" in the Type menu
- **THEN** a board of twenty ropes opens on the page of Ropes, headed Mikado
- **AND** going back shows the board of Sticks as it was left
