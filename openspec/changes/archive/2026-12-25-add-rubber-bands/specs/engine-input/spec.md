## ADDED Requirements

### Requirement: A target is selected and then given its value

Where a target takes one of several values, the player SHALL select the target
and then press the value's key, and SHALL never pick a value first. A click SHALL
select a target, or let go the one selected; a key SHALL give the selected target
its value, and an erase key SHALL empty it.

#### Scenario: A value's key with nothing selected

- **WHEN** no target is selected and a value's key is pressed
- **THEN** nothing changes

### Requirement: A game declares its targets' values and the engine plays them

A game SHALL declare the values its targets take (`TargetVerbs.values`), and the
engine SHALL own the selecting click, the keys, the keypad of a key a value and
one that clears, and the Controls paragraph's words. A value given to a clicked
target SHALL end the selection, and one given at the keyboard's cursor SHALL keep
it.

#### Scenario: Two values from the keyboard

- **WHEN** the arrows move the cursor to a target, and a value's key, an arrow and
  another value's key are pressed
- **THEN** each of the two targets has its own value

### Requirement: A color's key wears the color's symbol

Where the board marks a color with a symbol, the color's `KeyLabel` SHALL name it
(`symbol`), and the key SHALL draw it, the character the key sends small beside it.

#### Scenario: A press on the symbol

- **WHEN** a key shows a triangle and the player presses the triangle itself
- **THEN** the game receives the key

## MODIFIED Requirements

### Requirement: A swatch key is painted from the published palette

The resolved palette SHALL be published from the single point that hands it to
the drawing, and SHALL NOT be recomputed for the panel: a second derivation
fails silently, as a key in the last scheme's color. The label's ink on a
swatch key SHALL be the ink the board writes on that color, black unless black
reads under 3:1, and SHALL NOT be fixed, since a fill light enough to take black
text in one scheme is not in the other.

#### Scenario: A swatch key stays legible in both schemes

- **WHEN** a palette index holds a light fill in one color scheme and a dark
  fill in the other
- **THEN** the key's label is inked to contrast with whichever fill it has

### Requirement: A game offers a keypad exactly when touch play needs one to type

A game whose board carries a `pencil` array (`hasPencilArray`) SHALL offer a
non-empty `requestKeys`: on touch the keypad is the only way to type. A game whose targets take values (`TargetVerbs.values`) SHALL offer one too.
Any other game that offers a keypad without such an array SHALL be named, with
the reason, in the input-parity guard's ledger. The guard SHALL check this per
game, as a biconditional, and SHALL NOT rely on a floor under the number of
keypad games.

#### Scenario: A keypad without a pencil array must be ledgered

- **WHEN** a game with no `pencil` array offers a keypad and is not on the
  ledger
- **THEN** that game's input-parity case fails and asks for a ledger entry
  with the reason

#### Scenario: A note-taking game that loses its keypad fails its own case

- **WHEN** a game whose board has a `pencil` array stops implementing
  `requestKeys`
- **THEN** that game's input-parity case fails, naming the pencil array as the
  reason it needs a keypad
