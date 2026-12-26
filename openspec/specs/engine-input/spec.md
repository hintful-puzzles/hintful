# engine-input Specification

## Purpose
Pointer, keyboard and touch input: the shared button, key and digit
vocabulary, the two-button pointer and its touch gesture layer, the on-screen
key panel, the keyboard cursor, the grid drag, the declarative
targets-and-verbs form of a click game with its drag sweeps, and the rules the
collection-wide input guards hold every game to.

## Requirements

### Requirement: The engine provides shared pointer button constants

The engine SHALL export the button codes (`LEFT_BUTTON`, `RIGHT_BUTTON`, the
drags and releases, the cursor keys and the rest) from `pointer.ts`, equal to
the values of `PuzzleButton` in the engine's own `types.ts`, with the keyboard
modifier masks (`MOD_MASK`, `MOD_NUM_KEYPAD`, `MOD_SHFT`, `MOD_CTRL`) and
`stripModifiers(button)`, which clears the `MOD_MASK` bits and nothing else. A
game SHALL compare a button against these and SHALL NOT declare a button code
or a modifier mask of its own.

#### Scenario: A game imports shared button constants

- **WHEN** a game's `interpretMove` function receives a button number
- **THEN** it compares against the shared constants from `pointer.ts` instead
  of locally-declared values
- **AND** no game file contains duplicate button code declarations

#### Scenario: A game strips modifier bits from a button

- **WHEN** a game's `interpretMove` receives a button with modifier bits set
  and calls `stripModifiers(button)`
- **THEN** the result has the `MOD_MASK` bits cleared and the base button code
  and any unrelated high bits preserved

### Requirement: gridCursorMove moves a position on a bounded grid

The engine SHALL provide `gridCursorMove(button, x, y, w, h, wrap?)` in
`pointer.ts`, returning the coordinates after applying the button's delta on
an axis-aligned grid: clamped to `[0, w) × [0, h)` when `wrap` is false, the
default, and wrapped toroidally when it is true. It SHALL return `null` when
the button is not a cursor key or the move is a no-op against a clamped edge.
It SHALL be position-only: it returns coordinates and never owns or mutates a
game's `ui`.

#### Scenario: A bounded-grid cursor move clamps at the edge

- **WHEN** a game calls `gridCursorMove(CURSOR_LEFT, 0, 3, w, h)` with the
  cursor already at the left edge and `wrap` defaulting to false
- **THEN** it receives `null` (no-op at the clamped edge), and the game makes
  no cursor change
- **AND** the same call one column in (`x = 1`) returns `{ x: 0, y: 3 }`

#### Scenario: A toroidal cursor move wraps

- **WHEN** a toroidal game calls `gridCursorMove(CURSOR_LEFT, 0, 3, w, h, true)`
- **THEN** it receives `{ x: w - 1, y: 3 }`

### Requirement: A bounded-grid cursor is driven through moveCursor

A game holding an ordinary bounded-grid cursor SHALL drive it through
`moveCursor`, which owns the position, the reveal and the changed-tracking
together, and SHALL NOT carry a bounded or toroidal clamp of its own.
`gridCursorMove` is the primitive beneath the shared cursor: it and
`cursorDelta` are for a traversal that is not a bounded clamp
(obstacle-skipping, lock modes, half-cell coordinates, non-positional rolling
cursors) and for whatever a game does while the cursor moves.

#### Scenario: A positional-cursor game carries no clamp of its own

- **WHEN** a game moves a positional cursor over a bounded or toroidal grid
- **THEN** the clamp or the wrap is the engine helper's
- **AND** the game declares no clamp helper of its own

### Requirement: Games may expose on-screen key labels

The engine SHALL support an optional `Game.requestKeys(params)` hook returning
an ordered list of `KeyLabel` (`{ button, label }`): the on-screen keypad
buttons for that game. The hook SHALL depend only on `params`, not on `state`
or `ui`, because the app's key panel reloads its labels only when params
change. Each entry's `button` SHALL be the key code, processed exactly as the
equivalent physical keypress.

#### Scenario: An on-screen key enters what the physical key enters

- **WHEN** the app renders a game's key labels and the player presses one
- **THEN** the game receives that entry's `button`, as it would from the
  keyboard

### Requirement: A key label carries its resolved text

Each `KeyLabel`'s `label` SHALL be the resolved display text: the digit or
letter character, or `"Clear"` for the clear key, which the app's icon mapping
renders. The engine SHALL NOT re-derive a label from a button code.

#### Scenario: The clear key is labeled by name

- **WHEN** a game builds its keypad with `digitKeys(3)`
- **THEN** the entries are labeled `"1"`, `"2"`, `"3"` and `"Clear"`, the last
  with `CLEAR_BUTTON` as its button

### Requirement: The digit keypad has one key for each value, a letter past nine

`digitKeys(n)` SHALL build the keypad of a game that types the values 1 to
`n`: one key for each in order, the digits `1` to `9` and then the lowercase
letters from `a` for ten on, each labeled with its own character, and the
clear key last. `digitKeyCode` SHALL give the key that types a value. Which
values a board takes, and a keypad in another order, are the game's.

#### Scenario: A keypad of twelve

- **WHEN** a game builds its keypad with `digitKeys(12)`
- **THEN** its keys are `1` to `9`, `a`, `b`, `c` and Clear, and `a` types
  the value ten

#### Scenario: A game that counts past nine another way

- **WHEN** a game types its tenth value with `0` and not with `a`
- **THEN** it builds that keypad itself, and its spec states the keys

### Requirement: The midend serves a game's key labels

The `EngineCore` surface SHALL expose `requestKeys(): KeyLabel[]`. The midend
SHALL return `game.requestKeys(params)` for the current params when the hook
is present and an empty list when it is absent, in either case with the Marks
key appended for a note-taking game that does not list it. The app SHALL show the keypad
the midend returns.

#### Scenario: A keypad game's labels are served

- **WHEN** the app requests the key labels for a game that implements
  `requestKeys`
- **THEN** the midend returns that game's `KeyLabel[]` for the current params
- **AND** the app renders one on-screen button per label, each entering the
  key when pressed

#### Scenario: A game without the hook shows no keypad

- **WHEN** the app requests the key labels for a game that does not implement
  `requestKeys` and takes no notes
- **THEN** the midend returns an empty list and no keypad is shown

### Requirement: A game with no secondary meaning is not given a synthetic one

A game in which no secondary gesture does anything the primary one would not
SHALL declare `Game.ignoresSecondaryButton`. For such a game the interactive
view SHALL promote no press to the secondary button: neither a long press nor
a two-finger tap promotes it, and the press is delivered at once, not held for
the detection window. The bar SHALL offer no "Right click" toggle, which would
change nothing.

#### Scenario: A held touch press still plays a drag game

- **WHEN** a touch press is held past the long-press window and then dragged,
  in a game that declares `ignoresSecondaryButton`
- **THEN** the gesture is delivered as a left-button press, drag and release,
  and completes as it would have without the pause

### Requirement: The secondary-button declaration is held to the behavior

A guard SHALL assert for every registered game that it declares
`ignoresSecondaryButton` if and only if no secondary gesture on a real board
leaves a game different both from the sequence without it and from the
sequence on the primary button. A declaring game SHALL do nothing observable
with a right button handed to it directly. The flag is not upstream's
`REQUIRE_RBUTTON` inverted and SHALL NOT be derived from it.

#### Scenario: The declaration cannot drift from the behavior

- **WHEN** a registered game's secondary button does something of its own
- **THEN** the guard fails if that game declares `ignoresSecondaryButton`
- **AND** when it does nothing of its own, the guard fails if it does not

#### Scenario: A fold by hand is refused

- **WHEN** a game folds `RIGHT_BUTTON` onto `LEFT_BUTTON` in its own
  `interpretMove`
- **THEN** the guard fails, whether or not the game declares
  `ignoresSecondaryButton`

### Requirement: A secondary meaning is derived from what the player can perceive

What counts as a secondary action SHALL be derived, never declared, by one
question: did the secondary gesture change anything the player can perceive,
now or next, that the primary gesture would not have? A move of its own and a
change to what the next input does both count; doing what the primary gesture
does SHALL NOT. Consumption alone SHALL NOT satisfy the biconditional: a bare
repaint of `RIGHT_BUTTON` is no action.

#### Scenario: A repaint is not a secondary meaning

- **WHEN** a game answers `RIGHT_BUTTON` but the gesture leaves the same frame
  and the same save, and changes nothing about what the next input does
- **THEN** the guard demands `ignoresSecondaryButton`, even though the button
  was consumed

#### Scenario: A meaning reached through a shared helper counts

- **WHEN** a game's secondary action is supplied by `pressNoteTakingCell` or
  another shared helper, with no `RIGHT_BUTTON` branch of its own
- **THEN** the guard credits it, because the derivation reads behavior and not
  source

#### Scenario: An eraser that acts only inside a box is seen

- **WHEN** a game's secondary drag erases only what lies inside the box it
  spans, and its primary drag over the same box both draws and erases
- **THEN** the guard credits it once a primary drag has left an edge inside a
  larger box

### Requirement: The secondary-button probe observes the frame and the save

The observation SHALL be the painted frame together with the save, not the
save alone, since a game can keep a secondary meaning in UI state it does not
serialize. A change SHALL be read only as a sufficient sign that the button
means something: a game is reported meaningless only when it is invisible
under every observation, and an unchanged board SHALL NOT by itself convict
one. The guard's priming SHALL include a two-press and a drag setup.

#### Scenario: A meaning kept only in the Ui is seen

- **WHEN** a secondary press changes only what is drawn, such as a pencil-mode
  highlight or a drag highlight, and the save is unchanged
- **THEN** the guard credits the game with a secondary meaning

#### Scenario: An eraser on a fresh board is not convicted

- **WHEN** a game's secondary gesture erases and the board holds nothing yet
- **THEN** the guard reports it meaningless only if the primed boards show
  nothing either

### Requirement: An incidental secondary effect is the guard's stated bound

The guard credits a secondary press whose only effect is incidental, one
shared with the primary press such as hiding the keyboard cursor on any
mouse-down, and that is its stated bound. The bound SHALL stand until a
derivation exists that does not convict a game that deliberately folds the
secondary button onto the primary: a comparison asking whether the secondary
does something the primary does not would fail that game.

#### Scenario: A game left with only the incidental effect stays green

- **WHEN** a game's real secondary arms are removed and its secondary press
  still hides the keyboard cursor as its primary press does
- **THEN** the guard still credits it with a secondary meaning

### Requirement: The gesture layer's own decisions are tested

`detectSecondaryButton` SHALL have direct tests, separate from the per-game
sweeps: a guard that hands a game a synthetic `RIGHT_BUTTON` shows the game
copes with the decision, not that the decision was right. They SHALL cover its
timings and `unhandledEvent`, which the view replays: without it a tap faster
than the detection round trip loses its release entirely, and any state the
puzzle shows only while a press is held stays on screen.

#### Scenario: A stationary finger past the hold window is secondary

- **WHEN** a touch press stays within the drag threshold for longer than the
  hold time
- **THEN** the detector reports the secondary button

#### Scenario: A finger that moves is not secondary

- **WHEN** a touch press moves beyond the drag threshold before the hold time
- **THEN** the detector reports the primary button, and hands back the move
  event it consumed so the view can replay it

### Requirement: Keyboard reachability is a recorded decision for every game

Every registered game SHALL either handle keyboard cursor input, or appear on
an explicit exemption list whose entry states why, and the exemption's reason
SHALL be in that game's spec, not only in a comment or a test fixture. "This
game has no keyboard" is thereby a decision somebody made and wrote down, not
a condition nobody noticed.

#### Scenario: A game with no keyboard handling must be on the list

- **WHEN** a registered game handles no cursor input
- **THEN** the guard fails unless that game is on the exemption list
- **AND** the exemption names the reason, which is also stated in the game's
  spec

### Requirement: A keyboard commits a move

The keyboard-reachability guard SHALL also assert that some keyboard-only
sequence commits a move, because a cursor that goes everywhere and does
nothing is not a keyboard. That probe SHALL allow multi-step sequences, since
a game can pick a piece up with one select and put it down with a second, and
a single-keypress probe scores every such game deaf.

#### Scenario: A cursor that cannot act is not a keyboard

- **WHEN** a game moves a cursor in response to the arrow keys but no
  keyboard-only sequence changes the board
- **THEN** the guard fails

#### Scenario: A two-step game is heard

- **WHEN** a game picks a piece up with a select, moves, and puts it down with
  a second select
- **THEN** the probe finds that sequence and the game passes

### Requirement: Every on-screen key a game offers reaches that game

For every game declaring `requestKeys`, the suite SHALL assert that each
returned button is one the game's `interpretMove` consumes somewhere on a real
board: on touch the key panel is the only character-entry route, so a panel
key that reaches nothing is an input a touch player cannot make. This is the
reverse direction of the emittable-key scan and neither substitutes for the
other: that scan asks whether a code a game tests can be sent, this whether a
code the frontend sends is received.

#### Scenario: A panel key the game ignores fails the suite

- **WHEN** a game's `requestKeys` returns a button its `interpretMove` never
  consumes
- **THEN** the guard fails, naming the key and the game

### Requirement: The on-screen key probe primes the board

The on-screen key probe SHALL prime the board before convicting a key: a
"Clear" key on an already-empty cell is a legitimate no-op. A key that is
genuinely unreachable SHALL be recorded in the guard as a finding under
management, naming the change that owns it, and SHALL NOT be silently
excluded.

#### Scenario: A clear key on an empty board is not a finding

- **WHEN** the probe tests a key whose only effect is to erase
- **THEN** it first writes something for that key to erase, and does not
  report the key as unreachable

### Requirement: The on-screen key panel is a second key emitter

A guard reasoning about which button codes this frontend can deliver SHALL
account for both emitters: `puzzleKeyMap` in the interactive view, and the
buttons a game's own `requestKeys` puts on the on-screen panel, which
`puzzle-keys` sends straight to `Puzzle.processKey`. The set SHALL be computed
per game, not as a union over the collection: the clear key's button is `8`,
which `puzzleKeyMap` never sends, so it is reachable only in a game that
offers it on its keypad.

#### Scenario: The clear key is emittable only where it is offered

- **WHEN** the scan evaluates a comparison against button `8`
- **THEN** it is accepted in a game whose `requestKeys` includes the clear
  key, and reported in a game that declares no keypad

### Requirement: One keyboard-cursor vocabulary across games

A game whose keyboard cursor is a position on a grid SHALL hold it in the
engine's shared cursor shape, a position and a visibility flag, under the one
canonical `Ui` field, `cursor`, and SHALL NOT name either itself. The engine
SHALL provide that shape and the verbs for it: constructing one, moving it,
revealing it and hiding it. A game whose cursor has no row and column to be
at, standing on a dot of a tiling or a point of a graph, SHALL hold it in a
shape of its own.

#### Scenario: A game's cursor is the shared shape

- **WHEN** a game has a keyboard cursor on a grid
- **THEN** its `Ui` holds a position and a visibility flag under `cursor`,
  and under no field of the game's own naming

#### Scenario: A cursor with no row and column

- **WHEN** a game's cursor stands on a dot of a tiling and carries the edge an
  arrow chose there
- **THEN** it is held as the dot's index and that edge, in the game's own
  shape, and the shared verbs are not asked to move it

### Requirement: One arrow press reveals the cursor and moves it

A plain arrow press SHALL reveal the cursor and move it, so a keyboard player
never spends a keypress on the reveal. A pointer press SHALL hide it. An arrow
that is itself an action on the board (a modified arrow that marks, a mode in
which the arrow slides the grid) SHALL NOT be required to act on a first press
on a hidden cursor, where the player cannot see where the action would land:
it reveals instead, and the plain arrow beside it SHALL still reveal and move.

#### Scenario: One arrow press both reveals and moves

- **WHEN** a player presses an arrow key on a board whose cursor is hidden
- **THEN** the cursor becomes visible and has moved one cell

#### Scenario: An arrow that acts on the board still reveals first

- **WHEN** a player presses a modified arrow that would mark or slide, on a
  board whose cursor is hidden, in a game that reveals before acting
- **THEN** the cursor becomes visible and the board is unchanged

### Requirement: What a game does while its cursor moves stays its own

What a game does while the cursor moves (painting, filling a line, refusing a
step) SHALL remain its own, and the shared shape SHALL NOT grow to cover it. A
different traversal (half-cell coordinates, corner-skipping, a lock mode)
SHALL stay per game, and a helper for one SHALL be named apart from the shared
verb so neither shadows the other. A game SHALL carry a flag beside the cursor
only for a real distinction the shared shape does not draw: which device
revealed it, what it is armed for.

#### Scenario: A game keeps what it does while moving

- **WHEN** a game paints or fills as its cursor traverses
- **THEN** that behavior is unchanged by the shared cursor shape, which
  reports only where the cursor is and whether it is visible

### Requirement: A cursor outside the canonical field fails the build

The engine SHALL fail the build for a cursor of the shared shape held anywhere
but the canonical field. That check SHALL find it structurally, by the shape
read off the engine's own constructor, over every game's real `newUi` output,
and not by matching names, so a cursor of a game's own shape is outside it. A
game SHALL NOT re-declare an engine cursor helper, which is enforced from
`pointer.ts`'s own export list.

#### Scenario: A cursor under any other field fails the build

- **WHEN** a game holds a cursor-shaped object under a field of its own naming
- **THEN** the guard fails, naming the game and the field, without having been
  told that name in advance

### Requirement: A game declines a button it did not act on

`interpretMove` SHALL return `null` for a button it did not act on, and the
suite SHALL assert that across every registered game by sending button codes
nothing in the vocabulary can mean. The collection-wide input guards ask
whether an input was claimed, and the view raises `puzzle-key-unhandled` for a
key that was not, so a game that answers everything passes those guards
vacuously and takes the app's bare-letter shortcuts away from its own players.

#### Scenario: A game answering a meaningless code is caught

- **WHEN** a registered game returns non-`null` for a button code the
  vocabulary cannot express
- **THEN** the guard fails and names the code, unless that game is on the
  ledger

#### Scenario: The keyboard-reachability guard stays sensitive

- **WHEN** a game that declines what it does not act on has its cursor-key
  handling removed
- **THEN** the keyboard-reachability guard fails for that game

### Requirement: A press the game declines is answered with its release where it was pressed

Where a game does not consume a pointer press, the view SHALL send it that
button's release at once, at the point of the press, and SHALL follow that
pointer no further: no drag is sent, and no release where it lifts. A game
that declines a press and acts on its release SHALL thereby act where the
press landed, wherever the pointer goes before it lifts.

#### Scenario: A declined press that slides before it lifts

- **WHEN** a game declines a press on one square, and the pointer moves to
  another square and lifts
- **THEN** the game was sent the press and the release, both at the first
  square, and nothing at the second

#### Scenario: A consumed press is followed

- **WHEN** a game consumes a press, and the pointer moves and lifts
- **THEN** the game is sent the drag and the release where the pointer was
  for each

### Requirement: The collection's input guards share one behavioral probe

The questions the collection-wide input guards ask of a game SHALL live in one
shared module (`src/engine/testing/input-probe.ts`), and each guard SHALL ask
them through it and SHALL NOT carry its own copy. Every probe SHALL be
behavioral: it drives a real `Midend` over a real board through the same path
the frontend uses. No probe SHALL read a game's source, and none SHALL read a
declaration about a game: a game joins a population by having the behavior.

#### Scenario: A new guard inherits the probes

- **WHEN** a new collection-wide input guard is written
- **THEN** it obtains its board, probe points and questions from the shared
  module, and does not restate them

### Requirement: A probe sweeps what could differ

A probe whose answer depends on where a cursor happens to land SHALL walk the
cursor and SHALL NOT test one cell. A sweep of the board SHALL be dense enough
to land on a game's live targets, including targets that sit at arbitrary
points and not on a grid, and SHALL fail, not pass vacuously, when no probe
reaches one.

#### Scenario: A probe does not depend on the deal

- **WHEN** a probe's answer would differ according to which board a seed dealt
- **THEN** it sweeps the positions that could differ and does not assert from
  one

#### Scenario: Targets off the grid are reached

- **WHEN** a game's targets are vertices at arbitrary points of the board
- **THEN** the sweep's points land on them, where a coarse grid would miss
  every one

### Requirement: The engine answers which key is a digit, once

The engine SHALL provide `digitOf(button: number): number | null` in
`pointer.ts`: the digit `0`–`9` a button stands for, or `null` for any other
button. It SHALL look through the keyboard modifier bits, so a numpad digit
with Num Lock on (`MOD_NUM_KEYPAD | '7'`) reads as that digit: the keypad is a
convenience route to the same key, never a different one.

#### Scenario: A numpad digit enters the same value as the bare key

- **WHEN** a game reads `digitOf(MOD_NUM_KEYPAD | '5')`
- **THEN** it receives `5`, exactly as for the bare `'5'`

### Requirement: A game does not spell the digit keys itself

A game SHALL NOT spell the digit range itself: not as a comparison or
subtraction against the button (`48`, `0x39`, `button - 48`), not as a numeric
`case` in a `switch` on the button, and not as a local constant holding a
digit code that is then compared against the button.

#### Scenario: A hand-parsed digit fails the build

- **WHEN** a game source compares or offsets any value against a digit code,
  labels a `case` with one, or compares a character against a one-digit
  string with a relational operator
- **THEN** the guard reports the game and line, whatever the game named the
  value and wherever in its sources the line sits

### Requirement: The meaning of a digit key stays with the game

What a game does with the digit `digitOf` returns SHALL remain the game's: the
bound it accepts and the meaning it gives `0` (a clear, the value zero, ten,
sixteen, one more typed digit, a command) are answers about the puzzle,
written beside the call. A game that gives the numpad's digits another meaning
(a direction pad) SHALL resolve those before asking, as a
`MOD_NUM_KEYPAD | <digit>` binding does.

#### Scenario: The bound and the meaning of zero stay with the game

- **WHEN** two games read the same digit key
- **THEN** each applies its own bound and its own reading of `0` (Guess the
  tenth color, Bridges sixteen, Seismic a clear), with no such policy in the
  helper

### Requirement: A pointer drag over a grid has one name across the collection

A game whose `Ui` remembers where a pointer drag started and where it is now,
each as a pair of integer coordinates in one grid space of the game's own,
SHALL hold that in the engine's `GridDrag` and not in fields of its own
naming, the convention `GridCursor` carries for the keyboard cursor. The
engine SHALL own the anchor, the current position, whether a drag is running,
and the helpers that start, move and end one. A drag held any other
way is outside this rule.

#### Scenario: a game asks whether a drag is running

- **GIVEN** a game that carries a `GridDrag`
- **WHEN** it needs to know whether a drag is in progress
- **THEN** it reads one field whose meaning is the same in every game
- **AND** it does not test a coordinate against a sentinel value of its own
  choosing

#### Scenario: a dragged piece follows the pointer

- **GIVEN** a game that remembers the cell a piece was picked up from and the
  pointer's position in pixels, so the piece is drawn under the pointer
- **WHEN** its `Ui` is written
- **THEN** the two are fields of the game's own, since they are in two spaces
  and a `GridDrag` holds one

### Requirement: A drag's coordinate space and meaning stay with the game

A game carrying a `GridDrag` SHALL keep its own coordinate space, since a game
can legitimately work in cells, half-cells or any other unit, and SHALL keep
everything its drag means: what the press picked, what the release commits,
and its own `Move` type.

#### Scenario: two games with different coordinate spaces

- **GIVEN** one game whose drag is in grid cells and another whose drag is in
  half-grid coordinates
- **WHEN** both carry a `GridDrag`
- **THEN** neither is asked to change the space it works in

### Requirement: The engine cancels a drag the board changed under

The midend SHALL end every `GridDrag` on a game's `Ui` whenever it replaces the
game state, the player's own move included. Membership SHALL be derived: the
midend finds a drag by what the `Ui` carries, never by a declaration. A game
that needs a drag to survive a state change SHALL say so in its own
`changedState`, with its reason recorded; the engine's cancel runs first.

#### Scenario: an undo lands while a drag is live

- **GIVEN** a live drag on a game that declares no `changedState`
- **WHEN** the player undoes a move
- **THEN** the drag is no longer running
- **AND** the game needed to declare nothing to get that

#### Scenario: a move is made by a key while a drag is live

- **GIVEN** a live `GridDrag` on a game that declares no `changedState`
- **WHEN** a key the player presses makes a move
- **THEN** the drag is no longer running
- **AND** the game needed to declare nothing to get that

### Requirement: Every committing path of a drag is gated on drag.live

A game carrying a `GridDrag` SHALL gate every committing path on `drag.live`,
and not on a secondary flag of its own, including any click path a release
falls through to when the drag half declines it. The engine can end only the
drag it can see: a release that keys off which button started the gesture, or
whether the drag has left its anchor, does not hear the cancel and commits a
move from a board that no longer exists.

#### Scenario: a release arriving after the board changed

- **GIVEN** a game whose drag is live, and a state replacement between the
  press and the release
- **WHEN** the player releases
- **THEN** no move is committed, by any path the release can take

### Requirement: An on-screen key may name a palette color

The engine SHALL support an optional `swatch` on a `KeyLabel`: an index into
the palette of the game that returned it. The app SHALL paint such a key in
that color, resolved against the same palette the canvas is painted from, so a
key and the board cannot disagree under any color scheme. A key without a
`swatch` SHALL carry no color of its own. The `label` SHALL still carry the
character the key sends, so the swatch teaches the keyboard binding and does
not replace it.

#### Scenario: A color key is painted from the board's own palette

- **WHEN** a game returns a `KeyLabel` with a `swatch`
- **THEN** the on-screen key is painted in the color that palette index holds,
  and follows it when the color scheme changes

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

### Requirement: The engine owns the select-or-drag gesture, and the game supplies only what is about its puzzle

The note-taking cell SHALL provide the two arms a gesture ends in, so a game
whose press can become a drag writes no selection logic. A release that
committed nothing SHALL resolve through the tap arm, which maps the release
button back to its press and applies the rules a click-select game's press
applies, as the same code, not the same intent. A release that
committed a move SHALL resolve through the drag-entry arm, which moves the
highlight to the cell the pointer acted on and puts it away.

#### Scenario: Every member answers one gesture one way

- **WHEN** the collection is swept for the games carrying the mechanic's `Ui`
  fields, and each is driven through its own `interpretMove` with a pointer
  press and release
- **THEN** a repeat tap puts the highlight away in every one of them, unless
  the game answers the re-press some other way and records it, and a sticky
  right tap hides a showing highlight in none of them
- **AND** the sweep reports how many of its taps reached the sticky
  mode-switch branch, so a rule asserted over a sweep that never exercised it
  fails

### Requirement: The identity of a selection comes from the game

The identity of what is selected SHALL come from the game, as a convention
with a first-class override: the tap arm SHALL answer "is the highlight
already on the thing being tapped?" for itself when the game's selection is a
cell, and SHALL accept the game's own answer when it is not. A game whose
selection is a region SHALL NOT be a special case in the engine. Whether a
gesture committed SHALL stay the game's, as a question about the puzzle.

#### Scenario: A region selection is compared as a region

- **WHEN** two taps land on different cells of one region in a game whose
  selection is a region
- **THEN** they read as a repeat tap on one selection

#### Scenario: Two drag games decide differently whether a gesture committed

- **WHEN** Rome's drag returns to the square it grabbed, and Map's drop
  changes nothing
- **THEN** Rome reads a cancel, by direction, and Map a tap on the region it
  was released over, by effect, each by its own rule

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

### Requirement: Backspace clears wherever the panel's Clear does

Wherever a game's keypad offers the Clear key (`CLEAR_BUTTON`), the keyboard's
Backspace (`DELETE`) SHALL also reach that game.

#### Scenario: Backspace clears wherever the panel's Clear does

- **WHEN** a game's keypad offers the Clear key
- **THEN** a `DELETE` keypress is consumed by that game under the same probe
  that reaches its panel keys

### Requirement: Escape and the erase keys are the cancel keys

`isCancelKey` SHALL answer yes for Escape and for either erase code
(`isEraseKey`), which Backspace, Delete and the panel's Clear arrive as, and
no for every other button. It is the question of a game with a drag or a
held selection to put down. A game MAY cancel on Escape alone, and SHALL
where its erase keys rub something out: it tests `isEraseKey` apart. What a
cancel puts down is the game's.

#### Scenario: A held piece is put down by any of the three

- **WHEN** a game that asks `isCancelKey` holds a piece from the keyboard, and
  Escape, Backspace or Delete is pressed
- **THEN** each puts the piece down where it was picked up, with no move

#### Scenario: A game whose Backspace erases

- **WHEN** a game that erases with Backspace has a note pinned, and Escape and
  then Backspace are pressed
- **THEN** Escape unpins the note and erases nothing, and Backspace is the
  erase

### Requirement: Click-game input is declared as targets and verbs

The engine SHALL support an optional `Game.targetVerbs` declaration for a game
whose input is: aim at a target, and each button applies a verb there. It
holds a geometry (which target a press addresses, which one the cursor rests
on, how the arrows move the cursor) and a verb per button, each a function
from the state, a target and the player's `Ui` to the game's own `Move`, a
UI-only update, or nothing, with the words the help uses for it.

#### Scenario: A verb that means nothing on a target

- **WHEN** a button's verb is asked for a target it does not apply to, such as
  a clue square
- **THEN** the verb's function returns nothing, and the press makes no move

### Requirement: A declaring game hands its buttons to the engine

A game declaring `targetVerbs` SHALL hand the buttons it does not handle
itself to the engine's `interpretTargetVerbs`, and its help page SHALL carry
the Controls paragraph generated from the declaration. A game whose verbs are
all its input SHALL write no `interpretMove`: the engine's
`playedByTargetVerbs` declares the verbs and the `interpretMove` together.

#### Scenario: The help cannot describe a key the game does not bind

- **WHEN** a declaring game's help page is built
- **THEN** its Controls section carries the paragraph generated from its
  verbs, and a page carrying the placeholder for a game that declares none
  fails the build

#### Scenario: A game with no arms of its own

- **WHEN** a game's input is its verbs and nothing else
- **THEN** its `Game` literal spreads `playedByTargetVerbs(targetVerbs)` and
  declares no `interpretMove` of its own

### Requirement: A target and its cursor belong to the geometry

A target is whatever the game aims at: a square, an edge between two cells, a
clue beside the grid. Where the cursor is, and how the arrows move it, SHALL
belong to the geometry, and the engine SHALL read only whether the cursor
shows. A press at a point the geometry gives no target SHALL apply no verb,
leave the cursor as it was and make no move, unless an arm of the game's own
took the press first. The declaration SHALL also admit a verb reached only by
keys, with no button.

#### Scenario: A game aims at an edge

- **WHEN** a declaring game's target is an edge between two cells
- **THEN** its geometry says which edge a press addresses and which the cursor
  rests on, and the engine reads from the `Ui` only whether the cursor shows

#### Scenario: A press in the margin leaves a shown cursor showing

- **WHEN** a declaring game with no arm of its own for the press shows its
  cursor on a square, and the player presses in the margin outside the grid
- **THEN** no verb is applied, the cursor stays shown on that square, and undo
  offers no step for the press

### Requirement: The engine provides the geometry of a grid of squares

`squareGrid` SHALL give a declaring game whose targets are the squares of a
grid its geometry, from the grid's size and the board's border, which the
game supplies: a press addresses the square under it and nothing in the
margin, the cursor rests on the square it is at, and an arrow moves it
through `moveCursor`, stopping at the grid's edge, or wrapping where the game
declares `wrap`. The point to press for a square SHALL be its middle.

#### Scenario: An arrow at the edge

- **WHEN** a game on `squareGrid` with no `wrap` shows its cursor in the last
  column and the right arrow is pressed
- **THEN** the cursor stays where it is
- **AND** in a game that declares `wrap`, it goes to the first column of the
  same row

#### Scenario: A grid that is not the board's cells

- **WHEN** a game's targets are the top-left corners of the blocks it turns,
  one fewer a side than the cells for a block of two
- **THEN** it gives that size, and the cursor stops at the last corner and
  not at the last cell

### Requirement: The engine owns a declaring game's press and select keys

For every `targetVerbs` game the engine SHALL own that: a press of a button
with a verb parks any cursor, hidden, on its target, and where the model
applies nothing repaints only if it hid a shown one. Unless its arrows act,
Enter applies the left-click verb, Space the right-click verb or, for want of
one, the left-click, and a verb's own keys that verb, key-only verbs included;
each on a hidden cursor only shows it. Space SHALL NOT be bound to another
verb, which is given its own key.

#### Scenario: The first select only shows the cursor

- **WHEN** Enter is pressed in a declaring game whose cursor is hidden
- **THEN** the cursor shows and no verb is applied, and the next Enter applies
  the left-click verb at the cursor

#### Scenario: A verb's own key on a hidden cursor

- **WHEN** `1`, the key of a key-only verb of Clusters, is pressed while the
  cursor is hidden on an empty square
- **THEN** the cursor shows and the square stays empty, and the next `1`
  colors it

#### Scenario: A key where the shown cursor rests on no target

- **WHEN** Enter or a verb's own key is pressed while the cursor shows on a
  place the game's geometry gives no target for, as a corner of a border-grid
  board is
- **THEN** no verb is applied and nothing is repainted

### Requirement: A verb is the game's function, and other input is the game's own arm

A verb's semantics SHALL be the game's function, never a flag on the model.
Input beyond the verbs SHALL be an arm of the game's own `interpretMove`,
tried before the hand-off to `interpretTargetVerbs`. An arm that resolves a
press on its release SHALL call the same verb functions the model calls, so
the model owns no release hook.

#### Scenario: An arm that disagrees with its verb fails

- **WHEN** a declaring game handles Space in an arm of its own that applies a
  different verb from its right-click
- **THEN** the guard fails for that game

### Requirement: A declared verb is held to what its buttons and keys do

A cross-game guard SHALL hold a `targetVerbs` declaration to the behavior: for
every declaring game whose arrows move a cursor, at every position they reach
where a shown cursor rests on a target, a select key SHALL leave the board its
button leaves when pressed at that target's `pointAt`, since the generated
paragraph says a key acts on the square under the cursor. A position resting
on no target belongs to an arm and is walked through without being pressed at.

#### Scenario: Enter does what the click does

- **WHEN** a declaring game whose arrows move a cursor is probed from its
  opening position
- **THEN** at every reachable cursor position resting on a target, Enter
  leaves the board a left-click at that target's `pointAt` leaves, and Space
  that of the right-click, or of the left-click when there is no right verb

#### Scenario: A key acting beside the cursor fails

- **WHEN** a declaring game's key applies its verb to a target next to the
  one under the cursor
- **THEN** the guard fails, though a press on that neighbor leaves the same
  board

#### Scenario: A key-only verb reaches the board

- **WHEN** a declaring game has a verb reached only by keys
- **THEN** each of its keys changes some board from a primed position, and at
  every position leaves a board its pointer route, pressed at the same target,
  passes through, or the guard fails

### Requirement: A game reads one pointer with two buttons

The frontend SHALL deliver a pointer to a game as a left button and a right
button only, the same from a mouse, a finger and a pen: a click or a tap is
`LEFT_BUTTON`, a right-click or a long press is `RIGHT_BUTTON`, and a drag
from either is that button's drag and release. Nothing a game receives SHALL
say which device pressed. The frontend's tests SHALL assert this on the codes
a game receives.

#### Scenario: A tap sends what a click sends

- **WHEN** the board is pressed and released by a mouse, a finger or a pen
- **THEN** the game receives `LEFT_BUTTON` and `LEFT_RELEASE` in each case,
  with no other bits

### Requirement: The engine has no middle button

The engine SHALL NOT export middle-button codes, and the frontend SHALL drop a
middle-button press: many touchpads cannot send one and a finger has nothing
like it.

#### Scenario: The middle button does nothing

- **WHEN** the middle mouse button is pressed on the board
- **THEN** the game receives nothing

### Requirement: A key held with a press changes nothing

The frontend SHALL send a pointer press, drag and release with no modifier
bits, and SHALL NOT turn a press into another button because a key is held.
Modifiers on keys (Shift+arrow, Ctrl+arrow) are keyboard gestures and are
unaffected.

#### Scenario: A held key changes nothing

- **WHEN** a left or right press is made with Shift, Ctrl or Command held
- **THEN** the game receives exactly what it receives for the same press with
  no key held

### Requirement: No bit marks a press as a finger's

No bit SHALL mark a press as a finger's or a pen's, and `Game` SHALL carry no
flag asking for one. A game therefore cannot give touch a control scheme of
its own, and cannot compare a raw button that a finger's press would fail to
match.

#### Scenario: A touch press reaches every game as the mouse's

- **WHEN** a finger presses the board of any registered game
- **THEN** the game's `interpretMove` receives the button code a mouse press
  sends, with nothing to strip before comparing it against `LEFT_BUTTON`

### Requirement: Every action is reachable with the two buttons alone

Every action a game offers SHALL be reachable with the two buttons alone, by
clicks and drags, as well as from the keyboard. Where a game has more actions
than buttons, the extra one SHALL go into a mode the player turns on or onto
the on-screen keypad. A clear or a reset that a button cycle already passes
through needs no control of its own; a key kept for it is a keyboard
convenience.

#### Scenario: A third action has a pointer's way to it

- **WHEN** a game offers an action beyond what its two buttons do
- **THEN** a player with only a pointer reaches it through a mode they turn on
  or through a key on the on-screen keypad

### Requirement: A pointer route is a repeat, a cycle or a notes-mode press

A target-verb game's key-only verb SHALL declare how a pointer alone reaches
the same move, as a `pointer` route its type requires. The route SHALL be one
of: the verb's target pressed
with a button a stated number of times (`repeat`); pressed with a button until
its cycle reaches the verb's result (`cycle`); or pressed with a button in
notes mode, at a stated place on the target where the game reads where the
press lands (`notes`).

#### Scenario: Net declares a repeat and a notes-mode press

- **WHEN** Net declares its half turn and its lock as key-only verbs
- **THEN** the half turn's route is the left button pressed twice, and the
  lock's is a left press in notes mode on the middle of the square

### Requirement: The Controls paragraph states a key-only verb's route

The Controls paragraph generated from a `targetVerbs` declaration SHALL state
each key-only verb's route beside its keys, so the help cannot describe a key
without the pointer's way to the same move.

#### Scenario: The paragraph names the route

- **WHEN** a declaring game's Controls paragraph is generated
- **THEN** each key-only verb's sentence ends with its route, such as "or
  click it twice" for Net's half turn

### Requirement: A declared route is held to its keys

A guard SHALL hold every declared `pointer` route to its keys, comparing
boards by what the player sees and not by the state, since a state can record
what a move leaves invisible. For `repeat`, the boards the keys reach at every
cursor target SHALL equal those the route reaches at every board point; for
`cycle` and `notes`, every board the keys reach SHALL be one the route passes
through. An arm of a game's own, outside the model, is not
covered: its keys and gestures are the game's to match.

#### Scenario: A route that does not make the key's move fails

- **WHEN** Net's half turn declares three presses instead of two, or its lock
  declares a button cycle instead of a notes-mode press
- **THEN** the guard fails for Net, naming the verb

### Requirement: A target geometry can say where to press for a target

Every `TargetGeometry` SHALL provide `pointAt(state, ds, target, ui)`, a point
whose press addresses `target`, so a hint's gesture can aim at a target of the
model. A guard SHALL hold, for every declaring game and every target a press
on its default board reaches, that a press at the target's `pointAt` addresses
that same target.

#### Scenario: A point that presses a neighbor fails

- **WHEN** a geometry's `pointAt` returns a point inside a neighboring target
- **THEN** the guard fails for that game, naming the target and the point

### Requirement: A drag on from a press repeats the press

A `Game.targetVerbs` declaration SHALL admit an optional sweep: what a target
holds, as a value the engine compares. For such a game a drag on from a press
SHALL repeat that press: each further target the pointer passes over that
holds what the pressed target held before its press SHALL get the pressed
button's verb, and a target that holds anything else SHALL be passed over, so
a drag paints the press's result and never toggles along a row. A press whose verb made no move SHALL open no drag.

#### Scenario: A drag paints and does not toggle

- **WHEN** the player presses an empty square of a declaring game, which marks
  it, and drags across an empty square, a marked square and another empty
  square
- **THEN** the two empty squares take the same mark and the marked square is
  left as it was

### Requirement: A sweep honors its declared limits and skips no target

The engine SHALL honor a sweep declaration that limits the drag to some
buttons, to some targets given the first, and to targets the pointer passes
within a stated distance of the point that addresses them, which keeps a drag
along a line of edges from taking the edges that meet it at each corner. The
engine SHALL take every target between two pointer events, so a fast drag
skips none.

#### Scenario: A fast drag takes what it passed over

- **WHEN** one pointer event of a drag arrives several targets on from the
  last
- **THEN** every target between them that held what the first held gets the
  verb

### Requirement: A game whose own arm takes the press reaches the same drag

A game that declares a sweep and whose own arm takes the press SHALL reach the
same drag through the engine's helpers, and where its click acts on the
release, the pressed target's verb SHALL be applied when the drag reaches a
second target.

#### Scenario: A click that acts on the release still drags

- **WHEN** a game whose click acts on the release is pressed on a target and
  dragged to a second target holding the same thing
- **THEN** both targets get the pressed button's verb

### Requirement: One drag is one step of Undo

The midend SHALL treat the moves of one drag as one step: one Undo takes all
of them back and one Redo replays all of them. A save SHALL keep the
grouping, so a reloaded game undoes the drag in one step too. A save written
without it SHALL load, with each move its own step.

#### Scenario: One Undo takes a drag back

- **WHEN** a drag has marked four targets and the player presses Undo once
- **THEN** all four are as they were before the press
- **AND** one Redo marks all four again

#### Scenario: A reloaded drag is still one step

- **WHEN** a drag has marked four targets, the game is saved and loaded, and
  the player presses Undo once
- **THEN** all four are as they were before the drag

### Requirement: A declared sweep is held to what a drag does

The generated Controls paragraph SHALL say the drag for a game that declares a
sweep. A cross-game guard SHALL hold the declaration to the behavior: for
every game declaring a sweep, and each button it names, a drag between two
targets that hold the same thing leaves both holding the press's result, and
one Undo returns the board to where the press found it. A draggable mark
declared outside `targetVerbs` SHALL be held to the same check.

#### Scenario: A game that drops its drags fails

- **WHEN** a game declares a sweep and its `interpretMove` never hands a drag
  event to the engine
- **THEN** the guard fails for that game

#### Scenario: A drag-mark declaration that does not drag fails

- **WHEN** a mark declared with `dragMarkVerbs` is dragged between two targets
  that hold the same thing
- **THEN** the check fails unless both hold the mark and one Undo takes both
  back

### Requirement: A mark a player wants on several targets can be dragged

A button whose verb is a mark (a shade, a cross, a flag, a wall, a line, a
note, a clue marked done) SHALL be repeated by a drag wherever a drag on that
kind of target is not already another gesture of the game. A game SHALL
declare this and SHALL NOT write a drag of its own for it.

#### Scenario: A flag is dragged and a square is not opened

- **WHEN** the player right-drags across three covered squares in Mines
- **THEN** all three are flagged, and one Undo unflags all three
- **AND WHEN** the player left-drags across covered squares
- **THEN** no square is opened by the drag

### Requirement: A draggable mark is declared as a sweep or as drag-mark verbs

A game SHALL declare a draggable mark as its `targetVerbs.sweep`, or, where
its input is not target-verb or the mark exists beside it (a clue marked done
beside cells that take a keypad, a mark of notes mode, the one button a drag
game's own drag does not use), as the engine's verbs for one draggable mark
(`dragMarkVerbs`), opened and continued through the same helpers. A drag
opened on one declaration SHALL NOT be carried on with another.

#### Scenario: A clue marked done is dragged

- **WHEN** the player presses a clue beside a Towers grid, marking it done,
  and drags along the clues beside it
- **THEN** each clue passed that was not done is marked done

### Requirement: A drag does not repeat a move

A drag SHALL NOT repeat a verb that is a move (a rotation, a slide, a beam
fired, a square opened) or a mark never wanted in a row (Light Up's bulb).
Where a game's drag is its own gesture on that target (Rect's rectangle,
Bridges' bridge, Spokes' spoke, Map's color, Rome's arrow, Loopy's pair note
in notes mode, Tents' link on the left button), the click SHALL stay one mark
a press.

#### Scenario: A drag that is the game's own gesture leaves the click alone

- **WHEN** a drag on a kind of target is already a gesture of the game's own
- **THEN** a click on such a target makes one mark, and the engine repeats
  nothing along the drag

### Requirement: A canceled press leaves the game as it was before the press

The midend SHALL keep, at every pointer press, the `Ui` as it is and its place
in the history, and on `cancelPress` SHALL put both back. No move the gesture
made SHALL remain, the moves that were ahead of the press for Redo SHALL be
back, and the `Ui` SHALL be what it was just before the press, restored in
place. A cancel that takes a move back SHALL drop a stored hint plan, as Undo
does.

#### Scenario: A press is canceled where it was made

- **WHEN** a press the game claimed is canceled before the pointer moves
- **THEN** the board, the history and the `Ui` are what they were before the
  press

#### Scenario: A drag is canceled after it has moved

- **WHEN** a press the game claimed is dragged a tile away and then canceled
- **THEN** the board, the history and the `Ui` are what they were before the
  press, and no move is made toward any edge of the board

#### Scenario: A press that made its move is canceled

- **GIVEN** a game that makes its move on the press, and a board with a move
  undone and waiting for Redo
- **WHEN** a press there is canceled
- **THEN** the move it made is gone and Redo still brings back the undone one

### Requirement: A game hears nothing of a cancel

A game SHALL NOT hear of a cancel through `interpretMove`, as a drag, a release
or a button code, and SHALL write nothing for one. A `Ui` that holds an object
the engine cannot copy SHALL be refused by name at the press, never copied
wrongly.

#### Scenario: Every game is covered by being a game

- **WHEN** the cross-game guard presses and cancels across each registered
  game's board, moved and unmoved, with both buttons
- **THEN** no game is left other than it was, and the guard says how many
  presses it canceled in each

#### Scenario: A Ui holds a Date

- **WHEN** a game's `Ui` holds an object whose content is not its own
  properties, and a pointer press arrives
- **THEN** the press throws, naming the kind of object

### Requirement: A cancel with no press open changes nothing

A press SHALL stop being open at its release, and when anything other than the
gesture's own pointer events replaces the state or writes the `Ui`. A cancel
with no press open SHALL change nothing.

#### Scenario: The board changed under the press

- **WHEN** a press is open, the player undoes a move, and the press is then
  canceled
- **THEN** the cancel changes nothing

#### Scenario: The press was released

- **WHEN** a press is released and a cancel arrives after it
- **THEN** the cancel changes nothing

### Requirement: A declined key is offered again without its Shift

When a game declines a key that carries Shift, and the key is not an arrow, the
midend SHALL offer the game the same key without Shift and act on that answer.
It SHALL NOT offer again a key the game answered, an arrow, or a pointer
button, and SHALL leave Ctrl and the keypad bit on the key it offers. A capital
letter reaches the frontend with Shift held, so without this a game that
compares against the letter never sees it.

#### Scenario: A capital letter reaches a game that compares against it

- **WHEN** a game acts on the bare code of `D` and declines every other code,
  and `D` arrives with Shift
- **THEN** the game is asked about `D` with Shift and then about `D` alone, and
  the key is consumed

#### Scenario: A game that reads Shift keeps its meaning

- **WHEN** a game answers Tab with Shift differently from Tab alone, and Tab
  arrives with Shift
- **THEN** the game is asked once and its shifted answer is acted on

#### Scenario: A declined Shift+arrow stays declined

- **WHEN** a game acts on a plain arrow and declines that arrow with Shift
- **THEN** the shifted arrow is not consumed and the game is asked once

### Requirement: A drag game's press arm goes through the engine's verbs

A drag game's own press arm SHALL park the cursor through the engine's
`pressTarget`, and the release of a drag that never left its target SHALL apply
the verb the engine's `buttonVerb` names for the button, so the arm names
neither the cursor's handling nor which verb a button applies.

#### Scenario: A drag is released where it was pressed

- **WHEN** a drag game's target is pressed and released without the pointer
  leaving it
- **THEN** the move is the one `buttonVerb` names for that button

### Requirement: A board change from outside the input ends the gesture in flight

The midend SHALL end the pointer gesture in flight when the state is replaced
by anything but the player's input: Undo, Redo, a restart, a hint's move,
Solve, a load, a new board. It SHALL do so for every game, whatever the game
holds the gesture in, a declared sweep included. The drags and the release
still to come SHALL reach no game, and the next press SHALL open a gesture as
any press does.

#### Scenario: an undo lands under a drag the engine cannot see

- **GIVEN** a game that holds its drag in fields of its own and declares no
  `changedState`, a move made, and a press dragged a tile away
- **WHEN** the player undoes the move and then releases
- **THEN** the release makes no move, and Redo still brings the move back
- **AND** the game needed to declare nothing to get that

#### Scenario: a sweep is under way

- **WHEN** a declared sweep has marked two targets, the player presses Undo
  with the pointer down, and drags on over a third
- **THEN** the third target is left as it was

### Requirement: An ended gesture leaves the Ui as before its press

When a board change ends a gesture, the midend SHALL put the `Ui` back to what
it was just before the press, as a cancel does, so that no preview of the
gesture stays in the frame. It SHALL keep the moves the gesture made before
the change, and SHALL tell the restored `Ui` of them through the game's
`changedState` before it tells it of the change. A press the midend no longer
holds SHALL be ended without the `Ui` put back.

#### Scenario: a preview is on screen when the board changes

- **WHEN** a drag has painted its preview and the player presses Undo
- **THEN** the frame is the one of the undone board with no gesture on it

#### Scenario: the press had made its move

- **GIVEN** a game that makes its move on the press
- **WHEN** a press there is held and the player presses Undo
- **THEN** the move is undone as any move is, and Redo brings it back

### Requirement: A move made by a key does not end the gesture in flight

A move the player makes with a key while a pointer is down SHALL NOT end the
gesture: a press that selected a cell is what the key types into, and the
selection SHALL stay where the press put it. Such a move SHALL close the open
press, so that a later cancel changes nothing.

#### Scenario: a digit is typed into a held cell

- **WHEN** the player presses a cell of a keypad game, and with the pointer
  still down types a digit
- **THEN** the digit is entered in the pressed cell and the highlight stays on
  it

### Requirement: A gesture the board changed under is guarded in every game

A cross-game guard SHALL, for every registered game, press each probe point
with each button, held and dragged, change the board under it by an Undo and
by a Redo, and send the rest of the gesture. It SHALL fail where a move is made
after the change, where a sweep is left open, or where the `Ui` is not the one
from before the press told of the same boards, and SHALL say how many gestures
it changed the board under in each game.

#### Scenario: a game holds its drag where the engine cannot see it

- **WHEN** a game is registered whose drag is held in fields of its own
- **THEN** the guard covers it with nothing written for it

#### Scenario: no drag was reached in a game

- **WHEN** the probe changes the board under no dragged gesture in some game
- **THEN** the guard fails and names the game

### Requirement: The key decides which way a modified arrow acts

In every game, Shift or Ctrl with an arrow and the same modifier with the
opposite arrow, pressed from one position, SHALL NOT both change the board
and leave the same board and the same `Ui`. The engine SHALL hold every game
to this from every position the plain arrows walk the cursor to, in a
population it derives from which games' boards a modified arrow changes.

#### Scenario: A line slid from its far end

- **WHEN** a game slides a row for Shift with Right, and the cursor is on the
  row's last square
- **THEN** Shift with Right and Shift with Left leave different boards

#### Scenario: A game that reads the direction off the cursor

- **WHEN** a game works out which way to act from where the clamped cursor
  ended up, so that an arrow at the far edge acts as its opposite does
- **THEN** the guard names the game and the keys that reach the position

### Requirement: The engine reads a number-pad digit as a direction, once

The engine SHALL provide `numpadDirection(button)` in `pointer.ts`: the step
a number-pad digit names where a game uses the pad as a direction pad (8, 2,
4 and 6 as the arrows, 7, 9, 1 and 3 the diagonals), or `null` for the pad's
5 and 0 and for any other key. A game with such a pad SHALL take all eight
directions from it before asking `digitOf`, so that none is also a digit.

#### Scenario: A diagonal is a direction and not a digit

- **WHEN** a game whose number pad moves its cursor is sent the pad's 9
- **THEN** it reads a step up and right from `numpadDirection`, and does not
  ask `digitOf` about that key

#### Scenario: A top-row digit names no direction

- **WHEN** `numpadDirection` is asked about the top row's `7`
- **THEN** it answers `null`

### Requirement: A cursor step on a sheared hexagonal board is the engine's

The engine SHALL provide `shearedHexStep(step, y, h)` in `pointer.ts` for a
hexagonal board held as a grid whose rows each sit half a cell right of the
row above. Up and Down SHALL zigzag, taking the diagonal that keeps the
cursor in the column it is drawn in; the number pad's 7 and 3 SHALL be a
plain row step up and down, and its 9 and 1 the other two diagonals.

#### Scenario: Up from an even row

- **WHEN** the cursor is on an even row below the first and Up is pressed
- **THEN** the step is one row up and one column right in the grid

### Requirement: Only a digit carries the number-pad mark

The frontend SHALL set `MOD_NUM_KEYPAD` on a key from the number pad only
when the key is a digit. The pad's arrows, which it sends with Num Lock off,
and its Enter SHALL arrive as the keys they name, so that a game comparing a
button against a named code finds one.

#### Scenario: An arrow from the number pad

- **WHEN** the number pad's 8 is pressed with Num Lock off
- **THEN** the game receives `CURSOR_UP`, as from the arrow key

### Requirement: A placement can bring the marks it rules out

A game that declares what a placement rules out at a glance (`rulesOut`)
SHALL be offered the `auto-cross` preference in its own words, off unless the
player turns it on. With it on, every move the player makes SHALL be followed
by the marks it rules out, as one step of Undo with the move. Those marks
SHALL change no square the player has marked.

#### Scenario: One Undo takes a placement and its marks back

- **WHEN** the preference is on, the player places something that rules out
  squares, and then presses Undo once
- **THEN** the placement and the marks it brought are both gone

### Requirement: The right button reaches a game with no secondary action as the left

For a game that declares `Game.ignoresSecondaryButton`, the midend SHALL hand
the game a right-button press, drag and release as the left button's, before
the game is asked. A right click then plays as a left click in every such
game, and the game has no branch for a button it is never handed. Keys SHALL
pass through unchanged.

#### Scenario: A right click plays as a left click

- **WHEN** a mouse's right button is pressed, dragged and released in a game
  that declares `ignoresSecondaryButton`
- **THEN** the game receives a left-button press, drag and release
- **AND** a key that arrives meanwhile reaches the game unchanged

### Requirement: A verb that rules a target out is declared as one, on the right button

A target verb that marks a target as holding nothing (a cross, water, grass,
a faint line, "unused"), or a cycle whose first press makes that mark, SHALL
be declared with `rulingOut`, in the game's own words and with its own mark.
Only the secondary verb SHALL accept it, so the right button rules a target
out in every game. A game that declares `Game.rulesOut` SHALL have a
ruling-out secondary verb.

#### Scenario: A cross on the left button does not compile

- **WHEN** a game declares a `rulingOut` verb as its `primary`
- **THEN** the typecheck fails

#### Scenario: Marks a placement brings are the right button's

- **WHEN** a game declares `Game.rulesOut` and its secondary verb is not
  declared with `rulingOut`
- **THEN** the cross-game guard fails, naming the game

### Requirement: The line drawing's keys are the engine's

The engine's line drawing SHALL take Enter to start a line at the cursor, the arrows to carry it, Enter to draw it and Space or a cancel key to abandon it; Ctrl+arrow SHALL draw or take up the line on that side and move along it, Ctrl+Shift+arrow the same without moving, and Shift+arrow SHALL cross or clear that edge. A modified arrow on a hidden cursor SHALL only show it.

#### Scenario: Ctrl+Shift+arrow draws without moving

- **WHEN** Ctrl+Shift+Right is pressed on a showing cursor beside an open edge
- **THEN** the edge takes a line and the cursor stays on its square

### Requirement: A line drawn through squares is the engine's drag, taken back over its end

The engine SHALL provide the drag that draws a line along the edges between the squares it passes, a rook move at a time, stopped by a crossed edge or an over-filled square. Drawn back over its end it SHALL be cut back there. A pointer's drag onto another square it passed SHALL change nothing unless it closes a declared loop; the keyboard's SHALL be cut back. Its release SHALL keep the lines it passes, or take them up where it passes nothing else. A game drawing lines this way SHALL use it.

#### Scenario: A drag drawn back over its end takes back the step

- **WHEN** a drag passes three squares in a row and returns to the second
- **THEN** releasing it draws only the edge between the first two

#### Scenario: A drag that brushes its way off its end keeps what it drew

- **WHEN** a drag goes round three sides of a square of four squares and onto the first, where no loop is declared
- **THEN** it keeps all three edges, and carries on from the fourth square

#### Scenario: An arrow back over the line takes back the step

- **WHEN** Enter starts a line, two arrows carry it, an arrow back returns it to the second square, and Enter draws it
- **THEN** only the edge between the first two squares is drawn

#### Scenario: A drag along a line and past its end carries it on

- **WHEN** a drag starts along a line already drawn and goes on past its end
- **THEN** releasing it keeps that line and draws on along the drag

#### Scenario: A square is never given more lines than it takes

- **WHEN** a drag, a click or a Ctrl+arrow would give a square more lines than it takes
- **THEN** the drag stops before that square, and the click or key makes no move

### Requirement: A keypad may be laid out as a keyboard

A `KeyLabel` MAY carry a `row`, the keyboard row it sits on from 0, given on
every key of a keypad or on none. The app SHALL draw a keypad with rows as a
keyboard: a line a row in order, never wrapped, the keys sharing the width
they are given up to a key's usual size, and SHALL fit no columns to it.
`letterKeyboard()` SHALL build the alphabet in QWERTY rows, each key sending
its capital letter.

#### Scenario: A keyboard fits a phone

- **WHEN** a keypad of ten keys a row is shown under the board on a phone
- **THEN** each row fits the width, every key on screen

### Requirement: A key may show what the board has shown of its value

The engine SHALL support an optional `Game.keyStatus(state)` hook returning,
for keys by their button, a look (the key filled, a disc behind its label, or
its label faint), the palette index of a fill or a disc, and the words a
screen reader is told after the label. The midend SHALL send it with every
state change for a game with the hook, and the app SHALL draw each key from
the latest, resolved against the published palette; a key with no entry SHALL
be drawn plain.

#### Scenario: A key follows the board

- **WHEN** a move scores a letter in place
- **THEN** that letter's key is filled in the color the board's in-place
  square is, and is read out with the game's words for it

### Requirement: A game may draw its lines with a direction

A game drawing lines with the engine's drag MAY declare its lines directed. Each line SHALL then run from one square to the next in the order the drag passed them, and a square SHALL take at most one line in and one out. A drag from the end of a run of lines SHALL carry it on, and one that ends on a run's first square SHALL join onto its front. A game that does not declare it SHALL draw as before.

#### Scenario: A fragment drawn first, then joined at its front

- **WHEN** a directed game's drag draws I-G-N, and a second drag draws A-L-I ending on that I
- **THEN** the lines read A, L, I, G, N in that order

#### Scenario: A drag outward from a run's first square stops

- **WHEN** a directed game's drag starts on the first square of a run and leaves it by an edge the run does not take
- **THEN** the drag stops before the next square, as a drag stops where a square would take too many lines

#### Scenario: A directed line is drawn with the engine's arrow

- **WHEN** a directed game draws a line, or a game shows which way a path runs between two squares
- **THEN** it is drawn with the engine's arrow, pointing the way it reads, and a path's first square with the engine's start mark

#### Scenario: An undirected game is unchanged

- **WHEN** Pearl's or Path's lines are drawn
- **THEN** they hold no direction, and their saves read as before

### Requirement: A pointer position is mapped through the view in one place

Every press, drag, release and hover SHALL reach a game as a whole-pixel point of the whole
board, at any zoom, mapped through the view the board is drawn with. A position beside the
canvas SHALL be held to the canvas's edge on a side where the board goes on out of sight, so
that no press reaches a place the player cannot see.

#### Scenario: A press on a zoomed board

- **WHEN** the player presses a square of a zoomed and panned board
- **THEN** the game is pressed on that square

#### Scenario: A press beside a fitted board

- **WHEN** the player presses the padding beside an edge of the board itself
- **THEN** the game is given a point off the board

### Requirement: One finger is the game's and two moving fingers are the view's

A one-finger touch, a long press and a two-finger tap SHALL be the game's, except that on a
zoomed board a drag past the threshold whose every release would leave the board drawn as a
tap or no press would SHALL pan, its press canceled. Two fingers that move SHALL zoom and pan
the board together. A second finger that moves past the drag threshold SHALL cancel the stroke
in progress, whether or not its press has reached the game, and neither finger SHALL be the
game's again until both are up.

#### Scenario: A pinch interrupts a stroke

- **WHEN** a second finger lands and moves while the first is drawing a stroke
- **THEN** the game is left as it was before the stroke, and the board zooms

#### Scenario: One finger is left after a pinch

- **WHEN** one finger of a pinch is lifted and the other moves
- **THEN** the game is sent nothing

#### Scenario: One finger pans where a drag means nothing

- **WHEN** the player drags one finger from the water of a zoomed Bridges board, or from an
  island toward no island in view
- **THEN** the board pans with the finger, and no bridge is drawn

#### Scenario: One finger plays where a drag means something

- **WHEN** the player drags one finger from an island of a zoomed Bridges board to another, or
  from one Thrums thread onto another
- **THEN** the bridge is drawn, or the wait is marked, and the board does not pan

#### Scenario: A fitted board

- **WHEN** the board is fitted and the player drags one finger
- **THEN** the drag is the game's, as before

### Requirement: A wheel zooms with Ctrl or Cmd and pans a zoomed board without

Ctrl or Cmd with the wheel, as which a trackpad's pinch arrives, SHALL zoom about the
pointer. A plain wheel SHALL pan a zoomed board, and SHALL be left to the page while the
board is fitted. A drag with the middle button SHALL pan.

#### Scenario: A plain wheel over a fitted board

- **WHEN** the player turns the wheel over a fitted board with no key held
- **THEN** the board does not move and the event is not canceled

### Requirement: Zoom in, Zoom out and Fit the board are commands

Zoom in, Zoom out and Fit the board SHALL be commands with controls in the Menu, in every
game and every input mode. Their bare keys SHALL be `+`, `-` and `0`, offered to the game
first as every bare shortcut is. Ctrl or Cmd with any of the three keys SHALL stay the
browser's, whose own zoom is an accessibility tool.

#### Scenario: A game that takes the digit

- **WHEN** the player presses `0` in a game that acts on it
- **THEN** the game acts on it, and the board's zoom does not change

### Requirement: The page keeps its own zoom outside the board

The board SHALL take its touch gestures from the browser within its own wrapper only. The
page's pinch-zoom SHALL work everywhere else.

#### Scenario: A pinch beside the board

- **WHEN** the player pinches on the app's controls
- **THEN** the page zooms as the browser does

### Requirement: A declaring game's arrows may make its move

A `targetVerbs` declaration SHALL admit arrow keys that act: for each arrow, a
target the state gives, or none, with the words the help uses. An arrow SHALL
then make the left button's verb at its target, the select keys SHALL do
nothing, and the game's `Ui` SHALL hold no cursor. The generated Controls
paragraph SHALL say what the arrows do in place of moving a cursor. Only a
game whose one verb is the left button's SHALL declare them.

#### Scenario: An arrow makes the click's move

- **WHEN** an arrow is pressed in a game whose arrows act, and the state gives
  it a target
- **THEN** the move is the one a left-click on that target makes

#### Scenario: An arrow with no target

- **WHEN** the state gives the pressed arrow no target, as where it would be
  off the board
- **THEN** no move is made and nothing is repainted

### Requirement: An arrow that acts is held to a press at its target

A cross-game guard SHALL hold every game whose arrows act to its declaration.
On each board of a walk by the arrows, each arrow SHALL leave the board a
left-click at its target leaves, or the board as it was where it has none, and
no select key SHALL change the board. Every arrow SHALL act on some board of
the walk.

#### Scenario: An arrow acting on another arrow's target fails

- **WHEN** an arrow in a game whose arrows act makes the move of a press at
  the target another arrow has
- **THEN** the guard fails for that game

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

### Requirement: A key may be a piece the player lays

A key label MAY give a picture (`cells`), its squares drawn in the key's palette color
with the label beside them. The game's key status
SHALL say which such key is in hand and how each piece now lies. A keypad with a picture
SHALL lay its keys out in rows that share the panel's width, two under the board.

#### Scenario: A piece turned

- **WHEN** the game's key status gives a key another picture and says it is in hand
- **THEN** the key shows that picture and is marked as in hand

### Requirement: A piece is dragged from its key onto the board

A key label MAY give a button the key is dragged as (`drag`). Such a key SHALL be pressed
as its pointer lets go. Once the pointer has gone past a
threshold it SHALL instead be dragged: the key is pressed if it is not in hand, the
game is given a press of that button from where the pointer is, then its drags and its
release, and the key that was in hand before is pressed again.

#### Scenario: A drag from a key not in hand

- **WHEN** a key is dragged onto the board while another is in hand
- **THEN** the game is sent the key, the button's press, drags and release, and the other
  key

#### Scenario: A tap

- **WHEN** a key is pressed and let go where it was pressed
- **THEN** the game is sent that key once, and no button

### Requirement: A dragged piece is in sight all the way

A canceled pointer SHALL cancel the drag's press. A finger's piece SHALL be given to the game from clear above the finger,
and its picture SHALL go with the pointer until it is over the board.

#### Scenario: A finger on its way

- **WHEN** a finger drags a key and its piece is not over the board yet
- **THEN** the key's picture is drawn above the finger
