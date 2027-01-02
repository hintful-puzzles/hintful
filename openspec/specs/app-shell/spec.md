# app-shell Specification

## Purpose

The app's chrome around the puzzles: the puzzle screen's panels and commands,
its keyboard and focus handling, the press-and-release stream it delivers to a
game, the board and params it restores and reports, the reference panel, where
a refused Solve is shown, and the home screen's navigation.

## Requirements

### Requirement: Pressing a control gives the keyboard back to the board

The puzzle screen SHALL return keyboard focus to `puzzle-view-interactive`
after a control has been pressed with a pointer. This SHALL cover both routes a control can take: the
command bus (every `data-command` control), and a pointer click anywhere in
the chrome, since a control can be both a `data-command` and a menu trigger.

#### Scenario: Enter reaches the board after a menu command

- **WHEN** the player picks a command from a menu and then presses Enter
- **THEN** the key reaches the puzzle, and does not reopen the menu

#### Scenario: The cursor keys reach the board after a click on a command

- **WHEN** the player clicks a control in the command surface (undo, hint,
  check & save, …) and then presses a cursor key
- **THEN** the key reaches the puzzle

### Requirement: A dialog a command opens returns focus to the board

A command that opens a dialog SHALL need no exception to the return of focus:
the dialog takes focus when it opens, and SHALL return it to the board, not to
the control that opened it, when it closes.

#### Scenario: A dialog opened from a control is closed

- **WHEN** the player clicks a control that opens a dialog, closes the dialog
  and presses a cursor key
- **THEN** the key reaches the puzzle

### Requirement: Focus is not taken from a player who is using the keyboard

Returning focus to the board SHALL NOT override a player who is navigating by
keyboard, in either of two cases. A click that opens a menu SHALL leave focus
alone, because the open menu needs it for its own arrow-key navigation. A
control activated from the keyboard, which arrives as a click with a `detail`
of 0, SHALL also leave focus alone, because that player is moving through the
tab order and would lose their place.

#### Scenario: A menu opened with the mouse can still be driven with the keyboard

- **WHEN** the player clicks a dropdown's trigger button
- **THEN** the menu opens with focus inside it, and the cursor keys navigate it

#### Scenario: Tabbing to a button and pressing Enter keeps the tab position

- **WHEN** the player tabs to a control in the command surface and activates it
  with Enter
- **THEN** focus stays on that control

### Requirement: Dismissing a menu returns focus to its trigger

Dismissing a menu with Escape or a click-away SHALL return focus to the menu's
trigger, and not to the board.

#### Scenario: A menu is dismissed with Escape

- **WHEN** the player opens a menu and presses Escape without choosing
- **THEN** the menu closes and focus is on the menu's trigger

### Requirement: Every press delivered to a puzzle is followed by exactly one release

The interactive puzzle view SHALL deliver a release (or cancel) event to the
puzzle for every press it has delivered, exactly once, in every game and
whatever the timing of the asynchronous round-trip that carries the press to
the engine. A pointer release that occurs while its press is still in flight
SHALL be retained and delivered once the press has been acknowledged, not
discarded. A press the puzzle declines SHALL be followed by an immediate
release.

#### Scenario: A click completed before the press is acknowledged still releases

- **WHEN** the player presses and releases a pointer faster than the press
  reaches the puzzle engine
- **THEN** the puzzle receives the press and then the release
- **AND** any state the puzzle shows only while a press is held (a drag
  highlight, a lifted piece, a drag preview) is cleared without waiting for a
  later, unrelated input

#### Scenario: A release is never delivered twice

- **WHEN** a pointer release arrives after the press has already been
  acknowledged
- **THEN** the puzzle receives exactly one release for that press

### Requirement: A puzzle page reopens on the board it was last showing

Opening a puzzle SHALL show the board that puzzle last dealt, and not a new
one, whenever nothing more specific applies. The order of preference SHALL be:
a game ID supplied in the URL, then the most recent autosave, then the last
board this puzzle dealt, then a new game. The autosave SHALL hold what
a save holds as of the page being hidden or unloaded, once the board has a move
on it.

#### Scenario: An untouched board survives a reload

- **WHEN** a puzzle is opened, no move is made, and the page is reloaded
- **THEN** the same board is shown, and no autosave record exists for that puzzle

#### Scenario: A started game still restores from its autosave

- **WHEN** a puzzle is opened, moves are made, and the page is reloaded
- **THEN** the board and the moves are restored from the autosave, not re-dealt
  from the recorded game ID

#### Scenario: A move made just before the app is closed

- **WHEN** a move is made and the page is hidden at once, and the app is
  then closed and reopened
- **THEN** the board reopens with that move made

#### Scenario: A reload made at once after a move

- **WHEN** a move is made and the page is reloaded or closed before the
  autosave's delay has passed
- **THEN** the board reopens with that move made

#### Scenario: An edit that is not a move is kept

- **WHEN** a Guess board has a guess submitted and a second row half composed,
  and the page is reloaded
- **THEN** the half-composed row is there

### Requirement: A link to a type does not remove the game in progress

A board dealt for a type named in the URL SHALL NOT remove the autosave of the
game in progress.

#### Scenario: A link to a type leaves the game in progress

- **WHEN** a game is in progress, a link naming a board type is opened and left
  without a move, and the puzzle is opened again
- **THEN** the game in progress is restored

### Requirement: The last dealt board is remembered in the settings, not as an autosave

The last dealt board SHALL be recorded as a game ID in the puzzle's settings
record, and SHALL NOT be recorded as an autosave. The autosave table is what
the home screen reads to badge a puzzle as having a game in progress, and a
row written for a board the player has not touched would badge every puzzle
they have merely opened.

#### Scenario: Browsing puzzles does not badge them as in progress

- **WHEN** a puzzle is opened and left without a move
- **THEN** the home screen does not show that puzzle as having a game in progress

### Requirement: The remembered board is its full game ID, difficulty included

The recorded game ID SHALL be the board's one game ID, which carries the full
params encoding, difficulty included, so that re-dealing a remembered board
restores the tier the player chose.

#### Scenario: A reopened board keeps the difficulty it was dealt at

- **WHEN** a tiered puzzle is dealt at a non-default difficulty, no move is made,
  and the page is reloaded
- **THEN** the same board is shown **and** the puzzle still reports that
  difficulty, so the next new game is dealt at it
- **AND** the type control names that difficulty and not the default one

### Requirement: A remembered board this build cannot deal is dropped quietly

A recorded game ID that this build can no longer deal SHALL be discarded and
replaced by a new game, without interrupting the player: they did not ask for
that board, so its loss is not a decision to put in front of them. A game ID
supplied in the URL SHALL still report its failure.

#### Scenario: A remembered board this build cannot deal is dropped quietly

- **WHEN** a puzzle is opened whose recorded game ID no longer validates
- **THEN** a new game is dealt, the recorded ID is cleared, and no alert is shown

#### Scenario: An id in the URL that cannot be dealt

- **WHEN** a puzzle is opened by a URL whose game ID does not validate
- **THEN** a warning says the id was ignored

### Requirement: Escape reaches the puzzle when there is no gesture to cancel

Escape SHALL be delivered to the running puzzle as button `27` whenever no
pointer gesture is in flight, which is what a game's `interpretMove` tests to
put a piece back down. When a pointer is down, Escape SHALL instead cancel
that gesture, as a canceled pointer does (`engine-input`, "A canceled press
leaves the game as it was before the press"), and SHALL NOT also arrive as a
keypress, so a game never sees one Escape as two events.

#### Scenario: Escape with no pointer down reaches the puzzle

- **WHEN** the player presses Escape while no pointer gesture is in flight
- **THEN** the puzzle receives button `27`

#### Scenario: Escape with a pointer down cancels the gesture only

- **WHEN** the player presses Escape while a pointer is down
- **THEN** the puzzle receives a cancel of the press, and no drag or release
- **AND** it does not additionally receive button `27`

### Requirement: Delivering Escape leaves the browser's own handling alone

The delivery of Escape to the puzzle as button `27` SHALL NOT suppress the
browser's default handling, so that Escape composes with the reference
spotlight and with any dialog above the board.

#### Scenario: Escape with a reference spotlight showing

- **WHEN** the player presses Escape at the board, with no pointer down, while
  a reference item is spotlit on it
- **THEN** the spotlight is cleared, and the puzzle receives button `27`

### Requirement: The params a puzzle reports are the full params of the board on screen

The params a puzzle reports for display SHALL be the **full** encoding of the
board currently on screen, difficulty included. They label the type control,
describe the type in the share dialog, and key the keypad and view re-renders,
and every one of those is wrong if the difficulty is missing. They SHALL be read
from the board's game ID, which carries the full encoding.

#### Scenario: A board with no seed still reports its difficulty

- **WHEN** a board is restored from a descriptive game ID
- **THEN** the params it reports carry the difficulty the board was dealt at

#### Scenario: The reported params follow a re-deal

- **WHEN** a new board is dealt at a different difficulty
- **THEN** the params reported change with it and do not keep the first value
  seen

### Requirement: The chrome follows a recorded design direction of this project's own

The app's chrome (the front page, the puzzle screen's readout row, panels,
keypad and dialogs, and the design tokens they are built on) SHALL follow a
design direction chosen by the owner and recorded in this project, and not the
layout inherited from `puzzles-web` with the shell. The recorded direction
SHALL be specific enough to implement from (palette tokens, type scale,
spacing, radius, and the layout of each surface), and a change that alters the
chrome SHALL cite it.

#### Scenario: A redesign is proposed

- **WHEN** a change proposes to alter the look or layout of the chrome
- **THEN** it cites the recorded design direction it implements or amends

### Requirement: Checking a board never costs a player their checkpoint

The combined check-and-save command SHALL remain in the chrome's most
reachable tier, SHALL verify first, and SHALL refuse to save over a mistake or
a dead end, so that a saved checkpoint is a known-good one. Where a game can
check (`canCheck`: it implements `findMistakes` or has a hint), the puzzle
screen SHALL also offer a quieter command that runs the same check and reports
the result without writing a checkpoint: the quick-save slot is one per
puzzle, and the combined command overwrites it.

#### Scenario: Checking without saving preserves an earlier checkpoint

- **GIVEN** a checkpoint saved at an earlier position
- **WHEN** the player runs the check-without-saving command at a later position
- **THEN** the mistakes are highlighted and the count reported
- **AND** returning to the checkpoint still restores the earlier position

#### Scenario: Checking a dead end without saving

- **WHEN** the player runs the check-without-saving command on a position the
  hint calls a dead end
- **THEN** the hint's sentence is reported in a toast and what it names is
  marked, and nothing is saved

### Requirement: Check without saving is offered only where the game can check

The check-without-saving command SHALL appear only where the game reports that
it can check, derived from the game and not from a list of games. Elsewhere it
SHALL be absent, not present and disabled.

#### Scenario: A game that cannot find mistakes

- **WHEN** the game neither implements `findMistakes` nor has a hint
- **THEN** the check-without-saving command is absent, not present and
  disabled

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

### Requirement: A bare letter is an app command only when the game declines it

Single-letter shortcuts SHALL be offered only behind a preference, and SHALL
NOT fire for a game that consumes that letter as input. That SHALL be derived
from the game's own behavior, not any declaration about it: the key is
offered to the game first and becomes an app command only if the game declines
it, which the midend reports by returning false exactly when `interpretMove`
returned null. No game SHALL have to declare anything, one that consumes a
letter it never puts on a keypad included.

#### Scenario: A game that takes letter input

- **WHEN** single-letter shortcuts are enabled
- **AND** the game consumes that letter as input
- **THEN** the letter reaches the game and does not trigger the app command
- **AND** the game declared nothing to bring that about

### Requirement: The key shown on a control is the key that is bound

The key shown on a control SHALL be asserted equal to the key that is bound,
so that a shortcut label cannot become decorative.

#### Scenario: The shown key is the bound key

- **WHEN** a control displays a keyboard shortcut
- **THEN** a test asserts that pressing exactly that key invokes exactly that
  command

### Requirement: Every bare shortcut letter is swept against every game

The suite SHALL sweep each bare letter in the shortcut table against every
registered game, on a fresh board and with the keyboard cursor revealed, and
SHALL fail on a game that consumes one: that shortcut does nothing in that
game, silently, while every test of the table stays green. A game that keeps
its own meaning for a letter SHALL be on a ledger whose entry says why a
player is not worse off, and the ledger SHALL be asserted exactly equal to the
set found.

#### Scenario: A game that swallows a shortcut letter is caught

- **WHEN** a registered game consumes a bare shortcut letter on a fresh board or
  with its cursor revealed
- **THEN** the sweep fails and names the letter and the command it cost, unless
  that game is on the ledger

#### Scenario: A game on the ledger stops claiming its letter

- **WHEN** a game on the ledger no longer consumes any bare shortcut letter
- **THEN** the sweep fails until its entry is deleted

### Requirement: The chrome offers the hint and never urges it

No control in the chrome SHALL be styled to recommend taking a hint. The hint
SHALL be as reachable as any other command (same surface, same label, the same
three beats of where to look, why, and apply) and SHALL NOT be given an
emphasis that sets it above the commands beside it: whether to take a hint is
the player's call. The hint's own amber is unaffected: the explanation is the
hint speaking, as loudly as it likes once asked, and the button is the chrome
offering, which it SHALL do plainly.

#### Scenario: A player opens a puzzle they have not asked for help with

- **WHEN** the puzzle screen renders its command surface
- **THEN** no control is emphasized for being the hint

### Requirement: A preference exists only while something reads it

A setting SHALL NOT be offered to a player unless the state it controls changes
something the player can observe. Where the condition a setting reveals or hides
can no longer occur, the setting and every surface built on it SHALL be removed
together and not left as an inert control: a control that cannot change what a
player sees still costs them the attention to read it and decide.

#### Scenario: The condition a setting gates can no longer arise

- **WHEN** nothing in the shipped product can put a player in the state a
  preference exists to control
- **THEN** the preference is removed, together with the filters, badges and
  dialogs that read it

### Requirement: The home screen's navigation has no layer it does not need

The home screen's header SHALL present its destinations directly and not
behind a menu, unless the number of destinations makes a menu the shorter path.
A page's own title SHALL NOT be a menu trigger. About SHALL have no menu row:
the footer links to it in prose and names what is inside it.

#### Scenario: A menu is left holding what a player could reach directly

- **WHEN** a navigation menu's contents shrink to what fits beside it
- **THEN** the menu is removed and its destinations are presented directly

### Requirement: Custom type… SHALL open its dialog from every Type menu, titled by name

Choosing "Custom type…" from a Type menu SHALL open the game's Custom dialog
wherever that menu is drawn, a component's own shadow root included, and the
dialog SHALL be titled with the game's display name, never its id. The name
belongs to the catalog, and the engine knows a game only by its id, so the
engine's form description SHALL carry no title.

#### Scenario: Custom type… opens from a menu inside a shadow root

- **WHEN** a player chooses Custom type… from Type chips drawn inside a
  component's shadow root
- **THEN** the Custom dialog opens, with no error

#### Scenario: The dialog is titled by the game's name

- **WHEN** the Custom dialog opens for Abcd
- **THEN** its title is "Custom ABCD", not "abcd"

### Requirement: Every puzzle belongs to exactly one family, and the home screen narrows by it

The compiler SHALL give each card exactly one family from the catalog's list,
read off its description's `freedom` and `produces`; a description SHALL NOT
name one, and one whose answer has no family SHALL NOT compile. The home screen
SHALL offer, beside the list, one chip per family that narrows it to its puzzles. Work
that takes a family as its population SHALL read it through `puzzlesInFamily`
and SHALL NOT type a list.

#### Scenario: A family chip narrows the list, and pressing it again releases it

- **WHEN** a player presses the "Marking squares" chip beside the list
- **THEN** the list shows exactly the puzzles of that family, still subject to
  the search box and the All / Favorites / In progress filter
- **AND** pressing the same chip again shows every family

#### Scenario: A family's name finds its puzzles

- **WHEN** a player types a family's label, or another word the family lists for
  its puzzles, such as "shading", into the home screen's search box or the
  quick-switch
- **THEN** every puzzle in that family matches, whether or not the words appear
  in the puzzle's objective

#### Scenario: The taxonomy stays well-formed

- **WHEN** the catalog is checked
- **THEN** every puzzle is in exactly one family, no family has fewer than two
  puzzles, and no two families share a label

#### Scenario: A family the code can vouch for agrees with the code

- **WHEN** a game imports the shared Latin hint vocabulary
- **THEN** its family is Latin squares
- **AND** every game whose family is Latin squares uses the shared Latin engine

### Requirement: From a puzzle, the quick-switch opens on the rest of that puzzle's family

When the quick-switch is opened from a puzzle and nothing has been typed, it
SHALL list the other puzzles of the current puzzle's family, under a heading
naming the family, after any recently played puzzles and followed by every
other puzzle. Once anything is typed, the search SHALL answer instead, and the
grouping SHALL be dropped.

#### Scenario: Opening the switcher on a Latin square
- **WHEN** a player who has played nothing else opens the quick-switch while
  playing Solo, with nothing typed
- **THEN** the list begins with the other Latin squares under "More Latin
  squares", followed by every puzzle under "All puzzles", each puzzle listed
  once
- **AND** Solo is marked as the puzzle being played

#### Scenario: Typing drops the grouping
- **WHEN** the player types into the quick-switch
- **THEN** the list shows only the matching puzzles, without family headings

### Requirement: The on-screen key panel never takes keyboard focus

A press on an on-screen key SHALL NOT move keyboard focus. The panel SHALL
suppress the focus a pointer press would otherwise give the key it lands on,
and SHALL NOT hand focus back afterwards as a command control does. The panel
is an input surface, not a control: panel and keyboard are two spellings of
the same keypress, and using one SHALL NOT switch the other off.

#### Scenario: A physical key reaches the board straight after an on-screen key

- **WHEN** the player clicks a key on the on-screen panel and then presses a key
  on the keyboard
- **THEN** the keypress reaches the puzzle, with no click on the board in
  between

#### Scenario: A mouse press on an on-screen key

- **WHEN** a mouse press lands on an on-screen key
- **THEN** the key is not focused, and the click that follows still types it

### Requirement: A new board is dealt to fit the space it is drawn in

The puzzle view SHALL report the space available to the board, measured before
any `maxScale` cap, to its `Puzzle` whenever it measures, and when it is first
given a `Puzzle`, so that the first board can fit as well. Every new game the
app deals SHALL pass that area to the engine's deal, which chooses which way
round a board that can turn is dealt. A board already on screen SHALL NOT be
turned when the space changes shape: the next new game fits the new shape.

#### Scenario: The measured area reaches the deal

- **WHEN** the view has measured a wide area and a new Magnets game is dealt from its 5×6 preset
- **THEN** the board on screen is 6×5

### Requirement: A chosen size is a size and not an orientation

The size a player chose, whether a preset or a remembered or custom size, is a
size and not an orientation: it SHALL be dealt turned to fit on a screen held
the other way round, and SHALL be remembered as chosen.

#### Scenario: A chosen size on a screen held the other way round

- **WHEN** a player who chose Magnets' 5×6 preset deals a new game in a wide
  area
- **THEN** the board is dealt 6×5, and the remembered type is still the 5×6
  preset

### Requirement: A board dealt turned keeps its preset's name

The type header SHALL name a board dealt turned on its side by the title of the
preset it was dealt from, found by matching the board's params either as they
are or turned back. The title names the kind of board chosen, and the preset
SHALL stay checked in the menu. The Custom dialog SHALL show the size the board
was dealt at.

#### Scenario: A turned board reads as its preset

- **WHEN** Magnets' "5x6 Normal" preset has been dealt as 6×5
- **THEN** the type header reads "5x6 Normal"

#### Scenario: A size no preset turns into is not given a preset's name

- **WHEN** the board's params match no preset either way round
- **THEN** the header names no preset

### Requirement: The solve timer has its own place in the chrome

While a game's timer is on, the app SHALL show the elapsed time at the end of
the readout row above the board, at every window size. It SHALL be absent, not
blank, while the timer is off. The solved message SHALL state the time, and
SHALL say beside it when help was taken on the board. The app SHALL pause the
timer while the page is hidden.

#### Scenario: The timer is off

- **WHEN** a game's timer is off
- **THEN** no timer element takes space in the readout row

#### Scenario: A helped solve

- **WHEN** a player who used a hint solves a board with the timer on
- **THEN** the solved message reads "Finished in M:SS, with help" and not "Solved in M:SS"

### Requirement: The readouts are one row, and the chips give way first

The puzzle screen SHALL hold the back link, the game's name, the type chips
and, while it is on, the timer, on one row above the board at every window
size, which SHALL NOT overflow at 320 CSS px. The row SHALL hold readouts and
the ways to another puzzle, and no command on the board. When the row is short
of space, the chips SHALL be clipped before the game's name, and no chip SHALL
draw outside its own box.

#### Scenario: A long preset title on a narrow phone

- **WHEN** a game whose preset title is "Size 9 Hexagon Hard" is open at 320 px with the timer on
- **THEN** the row does not overflow, the name is shown whole, and the chip is clipped with an ellipsis and does not run under the timer

### Requirement: The move counter is not in the readout row

The move counter SHALL NOT appear in the readout row: it is the timeline's
control, in the Menu's Board group.

#### Scenario: The readout row with moves made

- **WHEN** a player has made moves and the readout row is drawn
- **THEN** the row shows no move counter, and the Menu's Board group does

### Requirement: The game's name opens the quick-switch

The game's name in the readout row SHALL be a button inside the page's heading
that opens the quick-switch, the same one the Menu's `Switch puzzle…` row
opens, and SHALL show a mark that says it opens something.

#### Scenario: The name opens the quick-switch

- **WHEN** the player taps or clicks the game's name above the board
- **THEN** the quick-switch opens, as it does from the Menu's `Switch puzzle…` row

### Requirement: The back link shows its words where the window is wide

The readout row's back link SHALL show its words where the window is wide, and
its icon alone elsewhere, with the words as its accessible name.

#### Scenario: The back link on a phone

- **WHEN** the puzzle screen renders in a narrow window
- **THEN** the back link shows its icon alone, and its accessible name is
  "All puzzles"

### Requirement: A menu inside the Menu stays open until a choice is made in it

A menu trigger inside the Menu SHALL NOT also be a command, because a command
chosen from a Menu that is over the board closes it and takes the menu with it. A choice made
in such a menu SHALL close a Menu that is over the board, as a command chosen from it does.

#### Scenario: Jumping to a checkpoint from the sheet

- **WHEN** the player opens the Menu on a phone, taps the move counter, and picks a checkpoint
- **THEN** the timeline stays open until the pick, and the pick closes the sheet

### Requirement: A page a deploy left stale recovers instead of going blank

When a file the page needs cannot be loaded, whether a lazily imported chunk or the puzzle
worker's script, the app SHALL reload once, and SHALL report the error if a reload in the last
thirty seconds did not help. A puzzle worker that fails to start SHALL NOT leave the board
waiting indefinitely: a script that could not be loaded SHALL be treated as a stale page, and
an error thrown by the worker's own code during startup SHALL be reported.

#### Scenario: The worker's script is gone after a deploy

- **WHEN** a page from the previous build opens a puzzle and its worker script answers 404
- **THEN** the page reloads once and does not show a blank board

#### Scenario: Reloading did not help

- **WHEN** the worker's script is still missing after that reload
- **THEN** the crash dialog reports it, and the board does not stay blank

### Requirement: A remembered board type that no longer loads is replaced with a warning

When the board type remembered for a game is rejected, the app SHALL forget it, deal the
first preset unless a restored game brings its own type, and SHALL show a warning toast
saying the last board type could not be restored.

#### Scenario: A remembered type from an older version

- **WHEN** the remembered type for a game fails to validate on load
- **THEN** the board is dealt, and a warning toast says the last board type could not be restored

### Requirement: The catalog labels a draft

The home screen SHALL label each draft game's row "Draft", beside its name, and
the label SHALL say which features are still to come, by the names a player
knows them by. A draft SHALL stay listed and playable: the label says the game
is not yet complete and hides nothing. Which games are drafts SHALL be
computed from the registered games when the app is built, and SHALL NOT be a
field of the committed catalog.

#### Scenario: A hintless game is labeled

- **WHEN** the home screen lists a game that has no hint
- **THEN** its row carries a "Draft" label saying that Hints are still to come

#### Scenario: A complete game is not labeled

- **WHEN** the home screen lists Palisade
- **THEN** its row carries no draft label

#### Scenario: A draft gains its missing section

- **WHEN** a draft game implements the last section it lacked and the app is
  built
- **THEN** its row carries no draft label, and the committed catalog is
  unchanged

### Requirement: A seed ID still deals a game

A `#seed` ID arriving from a link or a paste SHALL still
deal a game, the one the current generator deals for it.

#### Scenario: A seed ID still opens

- **WHEN** a player opens a `params#seed` ID
- **THEN** the app deals the board the current generator deals for that seed

### Requirement: A command that acts on the board waits for the first board

A puzzle page holds its engine before it holds a board: the first board is
dealt, or reopened from an id or a save, after the page has its controls. A
command that reads or acts on the board in play (a hint, Auto-solve, Show
solution, a check, a save, undo, redo, restart, a key or a press sent to the
game, the board as text) SHALL NOT be sent to the engine until the first board
exists. Sent earlier, it SHALL wait and be answered about the board that
arrives.

#### Scenario: Hint is pressed by key before the first board

- **GIVEN** a page that has its controls and is still dealing its first board
- **WHEN** the player presses the hint's key
- **THEN** no error is shown
- **AND** the hint is given once the board is there

#### Scenario: The board arrives from a save

- **WHEN** the first board is a restored autosave and not a deal
- **THEN** the commands that waited are answered about it

### Requirement: The controls of board commands are unavailable until the first board

Until the first board exists, the chrome SHALL draw unavailable the controls
of the commands that read or act on the board in play. A command that needs no
board (New game, the type menu, loading a game, opening a shared one, the
puzzle switcher, preferences, help) SHALL be offered throughout.

#### Scenario: The controls while the first board is dealt

- **GIVEN** a page that has its controls and is still dealing its first board
- **THEN** Hint, Auto-solve, Show solution, Check & save, Start over, Save as…,
  Fill marks, Share and Copy image are drawn unavailable
- **AND** New game and Open saved… are not

### Requirement: Undo reaches back across a Restart and a replaced board

Start over and New game are the two commands that put a player's work away,
and the app SHALL let Undo take either back, as `ts-engine` keeps a restart as
a step of the history and the boards a new one replaces. Undo SHALL reach back
across both, in the order they were done, through moves made since.

#### Scenario: Restart, then Undo

- **WHEN** a player makes moves, chooses Start over and presses Undo
- **THEN** the moves are back, and the timeline offers the board started over
  after them

#### Scenario: A move on the new board

- **WHEN** a player chooses New game, moves on the new board and undoes that
  move
- **THEN** Undo is still available, and brings back the board left

### Requirement: A loaded save keeps the board it replaces

A loaded save replaces the board as a New game does, by `Back to last save` or
`Open saved…`, and the board left SHALL be kept the same way: it lies beyond
the loaded save's first position, past the save's own moves, and the timeline
SHALL offer it at once as *Previous board*.

#### Scenario: Back to last save, then Undo past the save's first move

- **WHEN** a player saves at move 2, plays to move 4, chooses Back to last save
  and presses Undo three times
- **THEN** the first two presses take back the save's own two moves
- **AND** the third brings back the board left, at move 4, and the app says so

### Requirement: A board's checkpoints leave and return with it

A run's checkpoints are move numbers in that run, play from a fresh board. They
SHALL leave with the run when it is left, by a New game or a Start over, so
that a fresh board starts with none, and SHALL return with it when Undo or Redo
brings it back. The app SHALL follow the run by the number the engine gives it
and not by its id, which two boards can share and one board can change.

#### Scenario: New game, then Undo

- **WHEN** a player makes moves, sets a checkpoint, chooses New game and
  presses Undo before moving
- **THEN** the old board is back with its moves, its checkpoint and its time

#### Scenario: Start over, then Undo

- **WHEN** a player sets a checkpoint, chooses Start over and presses Undo
- **THEN** the board started over has no checkpoint, and the moves brought
  back have theirs

### Requirement: The app says when Undo has brought back a board

When an Undo brings back a board, or the moves a Start over put away, the app
SHALL say so where a hint's words go, since the whole board has changed under
a control that usually takes back one move, and SHALL take the words down when
Redo returns.

#### Scenario: Undo brings back the board a New game replaced

- **WHEN** a player chooses New game and presses Undo before moving
- **THEN** the app says the board is back and that Redo returns

#### Scenario: Undo brings back the moves a Start over put away

- **WHEN** a player chooses Start over and presses Undo
- **THEN** the app says the moves are back and that Redo starts over again

### Requirement: The timeline names the runs kept either side

The timeline SHALL count the run in play, and SHALL offer the run one Undo
before its first move and the run one Redo after its last, named for how it was
left: *Previous board* and *Next board* for another board, *Before starting
over* and *Started over* for the same board either side of a Start over. The
help SHALL describe taking back both Start over and New game
(`help/features.md`, "Taking back Start over or a New game").

#### Scenario: The timeline after an Undo across a New game

- **WHEN** a player chooses New game, presses Undo and opens the timeline
- **THEN** it offers *Next board* after the last move

#### Scenario: The timeline after a Start over

- **WHEN** a player makes moves, chooses Start over and opens the timeline
- **THEN** it shows no move, and offers *Before starting over* before the start

### Requirement: The puzzle screen is three panels, and every command is in exactly one

The puzzle screen SHALL present its controls as three panels, at every window
size: a **Bar**, a **Menu**, and a **Game controls** panel where the game has
any. A command a panel offers SHALL be in exactly one place across the three.
Only the readout row above
the board and the notification that ends a game SHALL repeat a panel's
command. The way out of a deal still being looked for SHALL be beside the
words that say so, under the board, and nowhere else.

#### Scenario: A command is offered twice

- **WHEN** a command in the puzzle screen's command map is reachable from more
  than one place across the three panels and the words under the board
- **THEN** a test fails, naming the command and both places

#### Scenario: A command has no home

- **WHEN** a command in the command map is reachable from nowhere in the three
  panels, and the guard's ledger gives no reason for it
- **THEN** a test fails, naming the command

#### Scenario: A command that is deliberately in no panel

- **WHEN** a command is reached another way, as Change type is from the type
  shown in the readout row and the Marks shortcut is from the key panel
- **THEN** the guard's ledger names it with its reason, and fails when the
  command gains a control in a panel or leaves the command map

#### Scenario: A game with no controls of its own

- **WHEN** a game has no reference panel, no Mark-all and no on-screen keys
- **THEN** no Game controls panel is drawn, and the Bar and the Menu are as on
  any other game

#### Scenario: Share on a solved board

- **WHEN** a player solves a board and the notification appears over it
- **THEN** Share is offered there, and the Menu's Share row is still the one
  place the panels offer it

### Requirement: The Bar and the Menu are one ordered list, cut once

The Bar and the Menu SHALL be drawn from one ordered list of commands. The Bar
SHALL show the leading entries of that list and a button that opens the Menu,
and the Menu SHALL hold every entry the Bar does not show, in the list's
order: its contents are a suffix of the list and never a selection from it.
The Bar SHALL show Undo, Redo, Hint and Check & save at every size, and Undo,
Redo and Check & save in a game with no hint. Back to last save SHALL be the
Menu's row after the move number.

#### Scenario: The Menu on a phone

- **WHEN** a player on a phone opens the Menu
- **THEN** it does not contain Undo, Redo, Hint or Check & save
- **AND** its first rows are the entries of the list that follow the last one
  the Bar shows

#### Scenario: A game with no hint

- **WHEN** a player opens the Menu of a game that has no hint
- **THEN** the Bar shows Undo, Redo and Check & save, and Back to last save is
  in the Menu after the move number

### Requirement: Every control in a panel carries a visible label

Every control in a panel SHALL carry a visible text label, not an icon alone.
The on-screen keys that type a character are an input surface and not
controls ("The on-screen key panel never takes keyboard focus"): the character
is what they carry.

#### Scenario: A control carries no label

- **WHEN** a panel renders a control
- **THEN** it carries a visible text label, not an icon alone

### Requirement: A slot draws its icon above its caption

A control in the Bar or the Game controls SHALL draw its icon above its
caption, the same shape for every one of them, Hint included. A command's
caption SHALL name an action, and a mode's caption SHALL name the mode.

#### Scenario: The Hint slot beside its neighbors

- **WHEN** the Bar is drawn for a game with a hint
- **THEN** the Hint slot is an icon above a caption, as Undo and Check & save
  are

### Requirement: The Bar does not draw a command's key

The Bar SHALL NOT draw the key that runs a command: a slot's tooltip SHALL
carry it, with the command's full name. A Menu row SHALL write the key beside
the command only where a keyboard is likely: a pointer that is fine and can
hover.

#### Scenario: The Menu on a touch screen

- **WHEN** the Menu is drawn where the pointer is coarse or cannot hover
- **THEN** no row shows a key

### Requirement: The Menu button is beside what it opens

A bottom Bar's Menu button SHALL be at the end of the Bar nearest the side the
Menu opens on, so that the button is beside what it opens. A rule SHALL set
the Menu button apart from the Bar's commands: it opens a panel, and they act
on the board.

#### Scenario: The Menu button, by handedness

- **WHEN** the Bar is along the bottom and the Game controls are on the right
- **THEN** the Menu button is the Bar's first slot, on the left
- **AND** with the Game controls on the left, it is the last, on the right

### Requirement: Opening the Menu moves no slot of the Bar

Opening or closing the Menu SHALL move no slot of the Bar, in any layout, and
the Menu SHALL NOT cover the Bar, so that the Menu button which opened the
Menu is in view under the pointer, and a press there closes it.

#### Scenario: The same press opens and closes the Menu

- **WHEN** a player presses the Bar's Menu button, and presses the same point
  again without moving
- **THEN** the Menu opens and then closes, whether it docks beside the board,
  opens as a sheet or opens as a drawer
- **AND** every slot of the Bar is where it was throughout

### Requirement: The Bar is the same in every game, and a game's own controls are together

The Bar SHALL hold only commands every game has, so that a command keeps its
slot from one game to the next. A game with no hint has no Hint slot; no
command's slot SHALL otherwise depend on the game.

#### Scenario: The same slots in two games

- **WHEN** the Bar is drawn at one window size for Solo and for Tracks
- **THEN** it has the same commands in the same order

### Requirement: The Bar carries the button toggle

The Bar SHALL carry the button toggle: one slot, at the end away from the Menu
button and set apart by a rule, which while it is on sends a press on the
board as the right mouse button and a long press as the left. Every game
shares it, so it SHALL be on the Bar and not in the Game controls. It SHALL be
shown by default, and a player can turn it off in Preferences. It SHALL be
absent in a game that ignores the secondary button. A swap SHALL NOT outlast
the puzzle it was made in.

#### Scenario: A run of second actions by tapping

- **WHEN** a player in Tracks presses the Bar's `Right click` slot
- **THEN** no slot of the Bar has moved, and a tap on the board does what a
  right click does
- **AND** in a game that ignores the secondary button the Bar has no such
  slot

### Requirement: The button toggle is a mode that is on or off

The button toggle SHALL be a mode that is on or off: its caption and icon
SHALL name the mode and SHALL NOT change with its state, and being on SHALL be
shown by the slot being filled and reported as a pressed button.

#### Scenario: The toggle is turned on

- **WHEN** a player presses the Bar's `Right click` slot
- **THEN** the slot is filled and reported as pressed, and its caption is
  unchanged

### Requirement: Everything that depends on the game is in the Game controls

Everything that depends on the game in play SHALL be in the Game controls
panel and nowhere else, in this order in every game: its keys, the note
toggle, and its own commands (Fill or Update marks, the reference). Each SHALL
be present by what the game is, so that no game is listed: the keys and the
note toggle by the keys the game asks for, mark-all by a `markAll` hook, the
reference by a reference aid. A player does not know to look in a menu for
something only one game has.

#### Scenario: A game with mark-all

- **WHEN** the screen renders for a game that has a `markAll` hook
- **THEN** the Game controls panel contains the mark-all command
- **AND** neither the Bar nor the Menu does

#### Scenario: A game with a reference

- **WHEN** the screen renders for Dominosa
- **THEN** the Dominoes toggle is in the Game controls panel and not in the
  Menu

### Requirement: The Menu holds nothing that depends on the game

The Menu SHALL hold nothing that depends on the game, apart from the game's
name in the help row and the commands a game cannot run at all, which SHALL be
absent. A game that brings no keys, no note toggle and no commands of its own
SHALL have no Game controls panel, and the board takes the room.

#### Scenario: A game with nothing of its own

- **WHEN** the screen renders for a game with no keys, no mark-all and no
  reference
- **THEN** no Game controls panel is drawn

### Requirement: Only the Menu scrolls

No panel other than the Menu SHALL scroll, and the Menu SHALL be the screen's
only overflow: there is no second menu of commands inside it and no scrolling
column beside it. The Bar SHALL fit its window by showing fewer of the list's
leading entries, the rest moving to the head of the Menu. Game controls beside
the board SHALL fit their height by laying the keys out in more columns. The
timeline is in the Menu and opens a list of its own: it is a list of moves and
not of commands.

#### Scenario: A short desktop window

- **WHEN** the puzzle screen renders at 1280 by 600 CSS pixels
- **THEN** the Bar and the Game controls panel are wholly visible without
  scrolling
- **AND** every command not on the Bar is in the Menu

#### Scenario: The Bar at a phone width

- **WHEN** the puzzle screen renders at 360 CSS pixels wide with the hint
  reading "Explain the hint", its widest caption
- **THEN** the Bar does not overflow horizontally, and no caption runs over a
  neighboring button

### Requirement: A hint's words sit under the board

The hint's explanation, and a game's status line, SHALL be shown under the
board, and under the Game controls where they are under it, at every window
size, and in no panel. Showing or clearing either, or the Hint control's
caption changing, SHALL NOT move the board or any control in a panel. The room
the longest hint takes at the window's width SHALL be kept while no hint
shows, in every game with a hint, and a status line's room while it is empty.

#### Scenario: A hint is shown on a desktop

- **WHEN** a player presses Hint in a wide window
- **THEN** the explanation appears under the board
- **AND** every control in the Bar, the Game controls and the Menu is where it
  was before the press

#### Scenario: A hint is shown on a phone with a keypad

- **WHEN** a player presses Hint at 412 by 915 CSS pixels in a game with keys
- **THEN** the explanation appears between the keys and the Bar
- **AND** the board and every key are where they were before the press

#### Scenario: A short hint leaves the board as it was

- **WHEN** a player presses Hint in any game at any window size, and the
  explanation is within the engine's length limit
- **THEN** the board is the same size as before the press, and stays so when
  the hint is cleared

#### Scenario: A long hint is not cut off

- **WHEN** the explanation needs more lines than the room keeps
- **THEN** it is shown whole, and the board gives up the height beyond the room

#### Scenario: A status line that speaks only during a drag leaves the board as it was

- **WHEN** a player drags a rectangle in Rectangles, whose status line gives
  the dragged rectangle's size and is empty otherwise
- **THEN** the board is the same size and in the same place before, during
  and after the drag

### Requirement: A player can choose where the panels dock

The app SHALL let a player choose, in Preferences, which side the Game controls
are on, whether the Bar is along the bottom or on a side, whether the Game
controls are on a side or under the board, and whether the Menu stays open when
there is room. The Menu SHALL take the side opposite the Game controls, so that
no choice can put all three panels on one side.

#### Scenario: A left-handed player

- **WHEN** a player sets the Game controls to the left
- **THEN** the Game controls are on the left and the Menu on the right, in
  every window shape

### Requirement: Layout choices are kept for each window shape

The side the Game controls are on SHALL be kept once for the device. The other
layout choices SHALL be kept separately for each window shape (tall; wide;
wide and short), so that a layout chosen on a wide screen does not follow a
player to a tall one. Where a player has made no choice, the default SHALL
depend on the window shape.

#### Scenario: The default in a wide window

- **WHEN** a player who has changed nothing opens a puzzle in a wide window
- **THEN** the Menu is open on the left, the Bar is along the bottom and the
  Game controls are on the right

#### Scenario: The default in a tall window

- **WHEN** a player who has changed nothing opens a puzzle on an upright phone
- **THEN** the Bar is along the bottom, the Game controls are under the board,
  and the Menu opens as a sheet

#### Scenario: A choice made in one shape

- **WHEN** a player moves the Bar to the side in a wide window, and later opens
  the app in a tall one
- **THEN** the tall window shows its own layout, and the wide window's choice
  is still in force when they return to it

### Requirement: A layout choice the window cannot honor falls back and is kept

A layout choice that cannot be honored in the current window SHALL fall back
without being overwritten: a Menu that cannot dock without squeezing the board
is closed, and the Bar's Menu button opens it over the board, as a sheet in a
tall window and a drawer on the Menu's side in a wide one, in either case
clear of the Bar.

#### Scenario: A window narrowed until the Menu cannot dock

- **WHEN** a wide window with the Menu docked is narrowed until the Menu would
  squeeze the board, and then widened again
- **THEN** the Menu leaves the layout while it cannot dock, and is docked open
  again when it can

### Requirement: A command closes a Menu that is over the board

A command chosen from a Menu that is over the board SHALL close it; a docked
Menu SHALL stay. Closing or opening the Menu from the Bar is for the visit and
SHALL NOT change the stored choice.

#### Scenario: A command chosen from the sheet

- **WHEN** a player on a phone opens the Menu and chooses Start over
- **THEN** the sheet closes
- **AND** the same choice from a docked Menu leaves it open

### Requirement: The window's shape chooses the layout

The window's shape SHALL choose the layout, and not its width alone: tall is
portrait, and a landscape window is wide, or wide and short below 34rem of
height. Where a panel docks SHALL be decided in one place, from the player's
layout choices and that shape, and no panel SHALL carry a rule of its own
about the window's size.

#### Scenario: Two tall windows of different widths

- **WHEN** the puzzle screen renders at 768 by 1024 and at 800 by 1000 CSS
  pixels
- **THEN** both are tall, and the board is the window's width in each, less
  the same margin

### Requirement: The reference panel is a region of the same layout

The reference panel, where a game has one and it is open, SHALL be a region of
the puzzle screen's layout: beside the board, beyond the Game controls, in a
landscape window, and under the board in a tall one.

#### Scenario: The reference is opened on an upright phone

- **WHEN** a player opens Dominosa's reference in a tall window
- **THEN** the reference panel is under the board

### Requirement: The family chips give way to a search

While the home screen's search box holds text, the list SHALL have no
family chip other than the pressed one, and SHALL have every family chip again
once the box is empty. A family's label is in what the search matches, so
nothing is out of reach while the chips are away. The pressed chip stays
because it is still narrowing the list, and a narrowing with no control on
screen cannot be undone.

#### Scenario: Typing lifts the list to the box

- **WHEN** a player with no family chip pressed types "solo" into the home
  screen's search box
- **THEN** no family chip is shown, and the list follows the search box and
  the All / Favorites / In progress filter directly

#### Scenario: The pressed chip stays beside a search, and can be released

- **WHEN** a player presses the "Marking squares" chip and then types into the search
  box
- **THEN** the "Marking squares" chip is the only family chip shown, still pressed,
  and the list is narrowed by both
- **AND** pressing it releases the family, removes the chip, and leaves the
  focus in the search box

#### Scenario: Clearing the box brings the chips back

- **WHEN** the player empties the search box
- **THEN** every family chip is shown again

### Requirement: The notification that ends a game offers what comes next

When a game ends, and unless the player has switched it off in the
preferences, a notification over the board SHALL offer New game. On a solved
board it SHALL also offer Share, Change type and the way back to all puzzles,
and on a lost board Start over and, where a move can be taken back, Undo. It
SHALL offer no command that has no home elsewhere on the screen.

#### Scenario: A board finished by Solve

- **WHEN** Solve finishes a board
- **THEN** the notification offers New game, Share, Change type and the way
  back to all puzzles, as it does on a board the player solved

### Requirement: A canceled pointer cancels its press

When the browser cancels a pointer whose press a puzzle claimed, the
interactive puzzle view SHALL tell the puzzle the press is canceled, once, and
SHALL NOT send a drag or a release for it at any position. A cancel that
arrives while its press is still in flight SHALL be retained and delivered once
the press has been acknowledged.

#### Scenario: A touch is taken over mid-press

- **WHEN** a finger is down on the board and the browser reports
  `pointercancel` for it
- **THEN** the puzzle receives the press and then its cancel, and nothing else

### Requirement: The app shell shows a non-blocking, responsive reference panel

The app shell SHALL render a reference control only when `referenceTitle` is
not null, where "Everything that depends on the game is in the Game controls"
puts it, labeled with that title, and "Hide" and the title while the panel
is open. Activating it SHALL toggle a `<reference-panel>` open and closed like
a disclosure, not a one-shot modal. The panel SHALL be non-blocking and SHALL
keep the board visible and interactive while open, in both of its layouts.

#### Scenario: The control appears only for a reference-bearing game

- **WHEN** the active game reports `referenceTitle` "Dictionary"
- **THEN** a toggle labeled "Dictionary" is shown in the Game controls panel,
  reading "Hide dictionary" while the panel is open; for a game reporting
  null, no such control is shown

#### Scenario: The panel keeps the board interactive and updates live

- **WHEN** the panel is open and the player places or removes a piece on the
  board
- **THEN** the board input is unaffected by the panel, and the panel's
  checklist status reflects the new board without being reopened

### Requirement: The reference panel renders each item and selects on a click

The panel SHALL show the aid's title, the model's instructions, and its
sections in order under their headings. It SHALL render each item with
status-distinct styling, drawing `pips` as piece faces when present and
`label` otherwise, mark the hint's items in the hint's color, and follow the
board live. A click SHALL toggle the item's selection and call
`selectReference` with its key, or `null` when deselecting, its feedback not
waiting on the model's refresh.

#### Scenario: Clicking an item spotlights it on the still-visible board

- **WHEN** the player clicks an outstanding item in the open panel
- **THEN** the item shows as selected immediately, and the board, still visible
  beside or above the panel, highlights that item's occurrences
- **AND** clicking it again clears the highlight

#### Scenario: A hint names words in an open dictionary

- **WHEN** Wordtrail's dictionary is open and a hint step reasoning from four
  words is shown
- **THEN** those four words are marked in the hint's color until the step is
  gone

### Requirement: The board spotlight persists when the reference panel is closed

Closing the panel SHALL NOT clear the board spotlight. Acting on the board
SHALL clear it: a game clears it in `interpretMove` on any board tap. The
Escape key SHALL clear it whether the panel is open, which stays open, or
closed, and clicking the selected item again SHALL clear it.

#### Scenario: The spotlight persists after close

- **WHEN** a reference item is spotlighted and the player closes the panel
- **THEN** the board spotlight remains, so the player can act on it with the
  panel out of the way

#### Scenario: Escape clears the spotlight

- **WHEN** a reference item is spotlighted and the player presses Escape, with
  the panel open or closed
- **THEN** the spotlight is cleared, and an open panel deselects its item and
  stays open

### Requirement: A refused Solve is shown in the help banner

A Solve the engine refuses SHALL show the refusal's own text in the same
transient banner a refused Hint uses, whichever control asked for it, in every
game that offers Solve, including a game with no hint: the banner SHALL NOT
depend on the hint controls being rendered. A Solve that lands SHALL add no
message of its own. The app SHALL NOT rewrite the refusal's wording, which is
the collection's (`ts-engine`, "Solve failures are worded once for the whole collection").

#### Scenario: Solve on an unstarted Mines board

- **WHEN** the player presses Solve on a fresh Mines board, before the first
  click
- **THEN** the banner says there is nothing to solve until the first move lays
  the board out, and the board is unchanged

#### Scenario: A Solve that lands shows no banner

- **WHEN** the player presses Solve and the game's solver solves the board
- **THEN** the board shows the solution and no banner message is added

### Requirement: Solve is ordered with the other queued input

Solve applies a move, so it SHALL be ordered with the other queued input: a
Solve pressed while an Auto-Hint step is being applied SHALL land after that
step, never inside it.

#### Scenario: Solve waits behind a step in flight

- **WHEN** Solve is pressed while a hint step is still being applied
- **THEN** the worker receives the solve only after that step has finished

### Requirement: The chrome does not overflow at a phone width

The puzzle screen's chrome SHALL lay out without horizontal overflow at 390 CSS
pixels.

#### Scenario: A narrow viewport

- **WHEN** the puzzle screen renders at 390 CSS pixels wide
- **THEN** no chrome element overlaps another, and no control's label is
  truncated to fewer characters than it needs

### Requirement: A refused link says why first, and no alert's text leaves its dialog

An alert for a game ID or a type in the URL that was refused SHALL give the
reason as its message and the refused string after it. The text of every
alert SHALL wrap inside the dialog, a string with no space in it included.

#### Scenario: A link whose game ID is refused

- **WHEN** a puzzle page is opened with a game ID the game refuses
- **THEN** the alert's message is the game's reason, and the ID follows it

#### Scenario: An ID longer than the dialog is wide

- **WHEN** the refused ID has no space in it and is wider than the dialog, at
  a phone's width or a desktop's
- **THEN** it wraps onto further lines and no part of it is outside the dialog

### Requirement: The hint rises out of the panel under it, and the board stands on it

The hint SHALL stand on the Bar, or the window's edge where the Bar is not
under it, with no rule between them, and SHALL rise out of it when it appears,
except where the player asks for reduced motion. It SHALL be as tall as its
words, and the room a short hint leaves SHALL be above it. The board SHALL stand at the foot of its area, over what is under it
with a gap of no more than 12px, and SHALL NOT touch it.

#### Scenario: A one-line hint on a desktop

- **WHEN** a player presses Hint at 1000 by 686 CSS pixels and the explanation
  takes one line
- **THEN** the hint stands on the Bar, and no more than 12px lies between the
  board and the hint

#### Scenario: A phone

- **WHEN** the puzzle screen renders at 412 by 915 CSS pixels
- **THEN** the board stands just over the Game controls, the hint's room is
  between them and the Bar, and the height the board does not use is above it

### Requirement: A hint's references show what they name

Each reference in a displayed hint's words SHALL be a control, reachable by
keyboard. Pressing one, or a mouse coming over it, SHALL turn every mark that reference draws white on a
dark board and black on a light one, once, with a line from the reference to
them, and fade both within a second, while every other mark of the step stays
as it is. A flash SHALL end when the step changes.

#### Scenario: A player presses "this cell"

- **WHEN** a hint says "the outlined cells … this cell must be A" and the
  player presses "this cell"
- **THEN** the ring on that cell turns white on a dark board and fades back,
  and the outline and stripes stay as they are throughout
- **AND** within a second of the press, every mark of the step is as it was

### Requirement: Each of a hint's references has a color of its own

While a hint shows, each reference in its words SHALL take a color of its own
from a family of colors for its role, and its marks on the board and its words
SHALL be drawn in that color. References that name the same marks SHALL share
one. Which marks a reference names SHALL decide its color, and not which of
them show, so that it is the same at any zoom and pan.

#### Scenario: Two outlined clues

- **WHEN** a hint names two outlined clues and a ringed square
- **THEN** each clue's outline and words take a different color from the
  outline family, and the ring and its words one from the ring family

#### Scenario: A hint's marks are panned out of sight

- **WHEN** the player zooms and pans a board until none of a hint's marks show
- **THEN** each reference's words keep the color they had on the fitted board

### Requirement: A repainted mark reads on the content under it

A hint reference's marks, repainted in the reference's color, SHALL read on
every color a game draws under them, in both schemes, by one treatment the
app applies to every game. No game SHALL choose its references' colors.

#### Scenario: An outlined group of Samegame pieces

- **WHEN** a Samegame hint outlines a group of green pieces
- **THEN** the outline is told from the pieces it surrounds, in light and in
  dark

#### Scenario: Stripes under a game's content

- **WHEN** a hint stripes a row whose squares hold glyphs
- **THEN** the stripes' edge lies within their bands, and no glyph is
  painted over

### Requirement: The engine colors every hint mark

A hint mark's color and edge SHALL be the engine's, the same on the screen
and in an exported image. A game SHALL draw a ring with the engine's ring, an
outline in `HINT_OUTLINE` and stripes with the engine's hatch, and a mark in
no other hint color; the ring's and the stripes' inks SHALL be the engine's,
in no game's palette. The app SHALL find a mark drawn in an ink on content of
any color, and SHALL keep the ink's own coverage when it repaints it.

#### Scenario: Copy image while a hint shows

- **WHEN** a player copies the board's image while a hint is displayed
- **THEN** the image shows each reference's marks in the colors the screen
  shows them in

#### Scenario: A ring on content of its own color

- **WHEN** a step rings a piece drawn in the ring ink's own color
- **THEN** the ring is repainted whole, in its reference's color and edged

#### Scenario: Stripes keep the hatch's weight

- **WHEN** a step stripes a line
- **THEN** its reference's color is laid only as far as the hatch covers, and
  the content drawn over the hatch keeps its own color

#### Scenario: A game draws a mark in a color of its own

- **WHEN** a game draws a hint mark in any color but its role's ink, other
  than a mark that restyles the content in the content's own color
- **THEN** the cross-game ink guard fails and names the game and the role

#### Scenario: A game cannot hold the ring's ink

- **WHEN** a game's source names the ring's ink
- **THEN** the cross-game source guard fails and names the game's file

### Requirement: The move counter counts from the fresh board

The move counter SHALL count the moves made since the board in play was last
drawn fresh: by a New game, a type change, a shared or loaded game, or a Start
over. A Start over SHALL NOT be shown as a move.

#### Scenario: Start over after thirteen moves

- **WHEN** a player makes thirteen moves and chooses Start over
- **THEN** the counter reads move 0 of 0
- **AND** Undo brings back the moves, and the counter reads move 13 of 13

### Requirement: A game's first open shows its rules once

The first time a player opens a game, the puzzle screen SHALL show a card
over the board holding the game's name and its help page's rules, with a
**Play** button that has the focus, an **Examine a solved example** button
that shows the example view, and a **Full rules and controls** button
that opens the How to play drawer. The card SHALL close on Play, its close
button, Escape and a tap outside it, and the tap that closes it SHALL NOT
reach the board.

#### Scenario: A newcomer opens a game

- **WHEN** a player opens a game they have never opened here
- **THEN** the card shows that game's rules over the board, with Play focused

#### Scenario: Closing the card by tapping the board

- **WHEN** the player taps the board outside the card
- **THEN** the card closes and the board is unchanged

### Requirement: A game shows its first-open card once, whoever opens it

The card SHALL be shown once for each game, and only its having been shown
SHALL keep it from showing: a game a player had played before the card
existed, or has a game in progress in, SHALL show it on its next open. Once
shown it SHALL NOT show again unless the game's settings are cleared, and
whether it has been shown SHALL never be counted or shown.

#### Scenario: The second open

- **WHEN** the player closes the card and opens the same game again
- **THEN** no card is shown

#### Scenario: A game played before the card existed

- **WHEN** a player opens a game whose remembered board was recorded before
  the card existed
- **THEN** the card is shown once, over that board

#### Scenario: A shared link to a board

- **WHEN** a player opens a link to a board of a game they have never opened
- **THEN** the card is shown over that board

### Requirement: The first-open card reads the rules from the served help page

The card SHALL take its words from the game's served help page, the part
between its title and its first section heading, so that its words have one
source and it works offline wherever the help does. A page that cannot be
read SHALL show no card and SHALL NOT record it as shown.

#### Scenario: The card offline

- **WHEN** a player with the app installed opens a game for the first time
  while offline
- **THEN** the card shows that game's rules

### Requirement: Back closes an open dialog or drawer

While a dialog or drawer is open over a page, the browser's Back, or a
phone's, SHALL close it and leave the player on the page. Once it has been
closed some other way, Back SHALL leave the page as it would have with none
opened, and a dialog that hands over to another, as the first-open card does
to the help, SHALL leave one Back to close the second.

#### Scenario: Back over the help

- **WHEN** a player has the How to play drawer open over a game and presses
  Back
- **THEN** the drawer closes and the same game is on screen

#### Scenario: Back after closing the card

- **WHEN** a player closes the first-open card with Play and presses Back
- **THEN** the page before the game is shown, with no Back press spent first

### Requirement: From a puzzle, the quick-switch opens on the games played last

A puzzle SHALL count as played on a visit once its board holds a move, and the app SHALL remember when, never showing or counting it. When the quick-switch is opened from a puzzle and nothing has been typed, it SHALL begin with the three other puzzles played most recently, the latest first, under "Recently played". A puzzle listed there SHALL NOT be listed again.

#### Scenario: The games played last head the list
- **WHEN** a player who played Net, Mines, Keen and Pearl, in that order, opens the quick-switch while playing Solo
- **THEN** the list begins with Pearl, Keen and Mines under "Recently played", then the other Latin squares without Keen, then every other puzzle

#### Scenario: A game only looked at is not played
- **WHEN** a player opens a puzzle and leaves it without a move
- **THEN** it is not counted as played on that visit

### Requirement: The type is one chip

The readout row SHALL show the board's type as one chip holding its whole
label, qualifiers after a comma included. The chip is the trigger of one
menu whose presets set every field at once, so the label SHALL NOT be split
into boxes that read as choices to be made apart.

#### Scenario: A type with a qualifier

- **WHEN** a Mines board of "9x9, 10 mines" is open
- **THEN** the row shows one chip reading "9x9, 10 mines"

### Requirement: The Custom dialog says a limit the player meets

A numeric field whose max is a limit of the game a player meets, such as
the colors it has, SHALL be labeled in the Custom dialog with that max,
written from the declared bound; a refusal SHALL still name the field alone.

#### Scenario: Ball Sort's colors

- **WHEN** a player opens Ball Sort's Custom dialog
- **THEN** the colors field reads "Colors (up to 10)"
- **AND** asking for 11 is refused with "Colors must be at most 10."

### Requirement: The reference panel searches and filters as its model asks

Where the model asks, the panel SHALL show a search box, which keeps the
items whose label contains its text, case ignored. Where the model declares
filters, the panel SHALL show "All" and each filter as buttons, one pressed,
and keep the items the pressed one shows. A section left empty SHALL be
hidden. The search, the pressed group and the pressed filter SHALL be kept
while the panel is open and reset for another game.

#### Scenario: Narrowing a dictionary

- **WHEN** a Wordguess player with one row scored presses "Fits" and types
  "ci" in the search box
- **THEN** the panel lists only the words that fit every score and contain
  "ci", under their letters' headings

### Requirement: The reference panel shows one group at a time, and its rows compose

Where the model puts its sections in groups, the panel SHALL show each
group as a button, the first pressed, and only the pressed group's
sections. Each button of the group row and of the filter row SHALL count the
items it would show under the search and the other row's pressed button.

#### Scenario: Two rows that compose

- **WHEN** a Wordtrail player on a board asking for three- and five-letter
  words presses "5 letters" and then "Fits"
- **THEN** the panel lists only the five-letter words that fit, "Fits"
  counts five-letter words, and "3 letters" counts the three-letter words
  that fit

### Requirement: The example view shows a solved board with its parts named

The example view SHALL show, in the board's place, a solved example board of the game at the size being opened, with the game's callouts: each names a part of the board, and picking one, by touch, mouse or keyboard, SHALL mark that part on the board as a hint marks what it names. The view SHALL have a Play button that has the focus.

#### Scenario: A newcomer examines Mines

- **WHEN** a player opens Mines for the first time and picks Examine a solved example
- **THEN** a solved Mines board is shown in the board's place with its callouts, and picking the callout for a number marks one number on the board

### Requirement: The example is never the player's board

The example SHALL NOT flash a win, set the game's status or timer, or be remembered as the player's board. It SHALL NOT use a board kept for the player's next New game. Leaving the example view SHALL show the board that was behind the card, as it was, and the time spent on the example SHALL NOT count on that board's timer.

#### Scenario: A shared link to a board

- **WHEN** a player opens a link to a board of a game they have never opened, examines the example and picks Play
- **THEN** the linked board is in front of them, unsolved, as the link gave it

#### Scenario: Reopening after the example

- **WHEN** a player examines the example, picks Play, and later opens the game again
- **THEN** the board shown is the one they played, never the example

#### Scenario: Back over the example

- **WHEN** a player examines the example and presses Back
- **THEN** the example closes and their board of the same game is on screen

### Requirement: The example is played to its end by the game's hint

The example SHALL be dealt at the size being opened and played to its solved end with the game's own hint, so that a game of questions shows the questions that found its answer. Solve SHALL finish what the hint refuses. A size that cannot be dealt or finished SHALL give way to the game's first preset.

#### Scenario: A solved Guess

- **WHEN** a player examines the example of Guess
- **THEN** the board shows the code and the scored guesses that found it

### Requirement: A dialog's keys are its own

While a dialog or drawer other than the Menu and the end-of-game notice is open over the puzzle screen, a keyboard shortcut SHALL NOT act on the board or the app under it, and a text field in the dialog SHALL keep its own use of the keys.

#### Scenario: Undo pressed over the example

- **WHEN** a player who has made a move has the example open and presses Ctrl+Z
- **THEN** their move is still on their board when the example closes

#### Scenario: Undo in a dialog's text field

- **WHEN** a player typing a game ID in Open a shared game presses Ctrl+Z
- **THEN** the text field undoes the typing, and the board is unchanged

### Requirement: A mark a move carries off is not shown where it was

While a move animates, the app SHALL NOT repaint or flash a hint reference's
marks, or draw a line to them, where they were measured at rest, if the game
draws them elsewhere during the move or not at all. Those the game does draw
in a hint ink SHALL be in the color of their words. Every other mark SHALL
keep its repaint, and the words SHALL keep their colors. Which marks these are
SHALL be read from what the game draws, and no game SHALL declare them.

#### Scenario: A hinted slide in Sixteen

- **WHEN** a hint rings a tile and the square it goes to, and is applied
- **THEN** one ring goes with the tile, in the color of its words
- **AND** the square's ring stays where it is, in the color of its own words

#### Scenario: A hinted move of Untangle

- **WHEN** a hint rings a point and, as a later reference, its new spot, and
  is applied
- **THEN** each ring and what is drawn inside it, its end of the move's line
  too, stays the color of its own words as the point moves

#### Scenario: A mark the game takes down

- **WHEN** a game draws a step's marks at rest and not during its move
- **THEN** none of them shows until the move lands

#### Scenario: A reference pressed during the move

- **WHEN** the player presses the words for a ring that rides its tile while
  the tile slides
- **THEN** no flash or line shows where the tile was

### Requirement: A preference cleared or changed outside the open puzzle reaches it

The open puzzle SHALL follow its stored preferences: one reset, restored from
a backup or changed in another tab SHALL take effect on the board on screen,
and an open preference form SHALL show the values then in force.

#### Scenario: Preferences are reset with a puzzle open

- **WHEN** the player has switched a preference off, and resets preferences
- **THEN** the open puzzle behaves by the default, and the form shows it

#### Scenario: A preference is changed in a second tab

- **WHEN** a preference of a puzzle open in two tabs is changed in one
- **THEN** the board in the other follows it

### Requirement: The board has an accessible name

The board SHALL be exposed to assistive technology as an image named for
the game, and described by the puzzle's status line.

#### Scenario: A screen reader reaches the board

- **WHEN** a screen reader moves to the board of a Net game
- **THEN** it announces the board as Net's, followed by the status line's
  text

### Requirement: The offline download fetches files concurrently and falls back per file

The service worker SHALL fetch an install's files with a bounded number in flight, ahead of Workbox's own install, and SHALL let only Workbox write the precache, apart from a file rebuilt from the cache. A file whose early fetch failed, or whose copy the browser no longer holds, SHALL be fetched by Workbox from the network as if there had been no early fetch, so an install either completes with every file verified or fails and leaves the installed version untouched.

#### Scenario: An early fetch fails

- **WHEN** the early fetch of one file during an update returns an error status or a network error
- **THEN** that file is downloaded again by Workbox's install, and the update completes as long as that download succeeds

#### Scenario: The update cannot complete

- **WHEN** a file cannot be fetched by either path
- **THEN** the install fails, the player keeps the version they had, offline included, and Preferences says "couldn’t download the update" with a "try again" button in place of the download's progress

### Requirement: An update rebuilds from the cache what differs only in the names it cites

An update SHALL make each file it lacks from the copy of the same file the precache holds, where the two differ only in the hashed file names they cite, and SHALL store the result, under its new precache key, only when it matches the new build's digest of that file; any other file SHALL be downloaded. The download's size and progress SHALL count only the files downloaded.

#### Scenario: An engine change renames the chunks that import it

- **WHEN** an update changes one chunk of the game worker, and with it the hashed name every chunk importing it cites
- **THEN** the update downloads the changed chunk and rebuilds its importers from the cache, and Preferences gives the size of the changed chunk alone

#### Scenario: A rebuilt file does not match

- **WHEN** a file rebuilt from the cache does not match its digest, because its cached copy was altered or its own code changed
- **THEN** the file is downloaded, and the update completes as it would have without the rebuild

### Requirement: Preferences shows what the offline downloads did

The service worker SHALL record each offline download it runs (its plan, the files it rebuilt from the cache, and each file it fetched with its bytes, time and outcome) where the record outlives the worker, and Preferences SHALL show the latest downloads' record, kept current while one runs, with a control that copies it as text.

#### Scenario: An update stops moving

- **WHEN** an update's meter has not moved for a while and the player opens the download log
- **THEN** the log names each file still being fetched, how long it has waited and how much of it has arrived

#### Scenario: The worker was stopped partway

- **WHEN** a download ended because the app was closed during it
- **THEN** the log shows that download as stopped without finishing, with the files that were in flight

### Requirement: A stalled file ends the wait

A file of an offline download that receives nothing for 30 seconds SHALL be abandoned. A stalled early fetch SHALL leave the file to Workbox's own fetch, and a stalled Workbox fetch SHALL fail the install, so the update is reported as failed with a way to try again, never left waiting without end.

#### Scenario: The network stops sending one file

- **WHEN** both fetches of one file during an update receive nothing for 30 seconds
- **THEN** the update fails, Preferences says "couldn’t download the update" with "try again", the installed version keeps working, and the log names the file as stalled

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

### Requirement: The solved example is always in the Menu

The Menu SHALL offer **Solved example** beside How to play, for every game, whether
or not the first-open card has been shown. It SHALL open the same example view as the
card, over the player's board.

#### Scenario: The card dismissed by accident

- **WHEN** a player closes the first-open card and then picks Solved example in the
  Menu
- **THEN** a solved board of the game is shown, and Play gives back their own board as
  it was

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

### Requirement: The home screen shows the catalog as a map or as a list

The home screen SHALL offer the catalog as a map and as a list, both under the
same filters, and SHALL keep the view a player chooses. The map SHALL
have no family chips, since its countries show the families. Until
they choose, it SHALL show the map.
On the map each puzzle SHALL be a link in its family's country, and one the
controls leave out SHALL be dimmed in its place.

#### Scenario: Favorites on the map

- **WHEN** a player whose one favorite is Sudoku presses Favorites with the map shown
- **THEN** Sudoku keeps its color and every other puzzle is dimmed, none moved

#### Scenario: A chip was pressed on the list

- **WHEN** a player presses "Regions" beside the list and changes to the map
- **THEN** the map shows every family's puzzles, and the list is still narrowed
  when they change back

### Requirement: A search from the map is answered with a list

While the search box holds text, the home screen SHALL show what it finds as a
list, whichever view the player keeps, and SHALL show the kept view again once
the box is empty. Choosing the map during a search SHALL empty the box.

#### Scenario: A player searches from the map

- **WHEN** a player types "sudoku" with the map shown, and then empties the box
- **THEN** Sudoku is listed, and then the map is shown again

### Requirement: A window too narrow for the map opens it on the families alone

Where the map would be too small to read, it SHALL open as the countries and
their names. Pressing one SHALL show the map with that country as wide as the
window, or wider where its names would be too small to read, the rest reached by
scrolling the map sideways. Back, and a control that stays in reach, SHALL show
the countries again.

#### Scenario: A family is opened on a phone

- **WHEN** a player presses "Regions" and then the browser's Back
- **THEN** its puzzles are shown as wide as the window, and then the countries

#### Scenario: Back from a puzzle

- **WHEN** a player opens a puzzle from a country and goes back
- **THEN** the map shows that country

#### Scenario: Favorites over the countries

- **WHEN** the Favorites filter leaves some of a family's puzzles and none of another's
- **THEN** the first country says how many, and the second is dimmed

### Requirement: The map shows what puzzles share

The map SHALL show, among a family's puzzles, each capability, and each trait of
the rules, that more than one card has and that has a player's word. Pressing one
SHALL name the puzzles that have it, in any country, and dim the rest; pressing
it again SHALL let go.

#### Scenario: Something shared across countries

- **WHEN** a player presses a pale cell whose puzzles are in two countries
- **THEN** the puzzles of both keep their color, and the line above the map
  names them

#### Scenario: Two puzzles that play alike in different families

- **WHEN** a player presses "Numbers that add up"
- **THEN** Kakuro and Calcudoku are both lit, each in its own country

### Requirement: The map is made from the descriptions

`npm run describe` SHALL lay out the map from the games' descriptions, with no
list of games written by hand, and SHALL name each capability more than one card
has that is neither given a player's word nor listed as left out.

#### Scenario: A new game gives a capability its second card

- **WHEN** a description is added that uses a capability one card had
- **THEN** the game is on the map, and `npm run describe` names the capability
  until it is given a word or left out

### Requirement: A game's address is its name

A game's page and its help page SHALL be at the game's name in plain lowercase
letters and digits, computed from the catalog and stated nowhere else. A game
SHALL also open at its id, with everything a link there carries, and its address
bar SHALL then show the name. No two games SHALL share an address.

#### Scenario: A link made before a game had its name

- **WHEN** a player opens a link to a board at `/solo`, whose game is called Sudoku
- **THEN** that board opens, and the address bar shows `/sudoku`

#### Scenario: What a player kept under the earlier name

- **WHEN** a game is given another name
- **THEN** its saves, favorite and preferences are as they were

#### Scenario: A search for the earlier name

- **WHEN** a player types "solo" in the search box
- **THEN** Sudoku is listed

### Requirement: The home screen's list has an order the player chooses

The home screen's list SHALL offer a choice of its order: by name, newest first
or recently played. It SHALL be by name until the player chooses, and SHALL keep
what they choose. A change of order SHALL leave no game out. The map SHALL NOT
offer the choice. While the search box holds text, the results SHALL be ranked by
how well they match, and the choice SHALL be away until the box is empty.

#### Scenario: The order is kept

- **WHEN** a player who chose recently played opens the home screen again
- **THEN** the list is first drawn in that order, the game played last at the top

#### Scenario: A search in a sorted list

- **WHEN** a player with newest first chosen types a game's name
- **THEN** that game is the first listed, and the choice of order is not shown

### Requirement: Newest first goes by the date a game's catalog entry states

Newest first SHALL put the game added last at the top, by the date its catalog
entry states, and games of one date by name. A game listed as a ruleset of
another SHALL have no date, and SHALL NOT move the other.

#### Scenario: Newest first

- **WHEN** the player chooses newest first on the list
- **THEN** the game added last is at the top, and every game listed by name is
  still listed

### Requirement: Recently played lists the unplayed games after the played

Recently played SHALL put the game played last at the top, and the games never
played on this device after the rest, by name.

#### Scenario: One game has been played

- **WHEN** a player who has played only Net chooses recently played
- **THEN** Net is at the top, and every other game follows by name

### Requirement: A puzzle pressed on the map shows what it shares

Pressing a puzzle on the map SHALL choose it: what it shares keeps its color, in
any country, the rest is dimmed, and the line above the map names each shared
thing. Each name in that line SHALL press what it names. What is pressed SHALL
still be pressed when the player comes back from a puzzle.

#### Scenario: From one puzzle to another like it

- **WHEN** a player presses Kakuro, then "Numbers that add up", then Calcudoku
- **THEN** each press lights what it names and what goes with it, and nothing is
  opened until Calcudoku is pressed again

#### Scenario: A new tab

- **WHEN** a player presses a puzzle with Ctrl or Command held
- **THEN** the puzzle opens in a new tab, and nothing on the map changes

### Requirement: A puzzle pressed on the map becomes its Play button

The cell of a pressed puzzle SHALL keep its picture and say **Play**, or **Resume** where a game of it
is in progress, and pressing it SHALL open the puzzle; the line above the map
SHALL offer the same. Escape, a press on the map where nothing can be pressed,
and a control in that line SHALL let go of whatever is pressed.

#### Scenario: A player who only wants to play

- **WHEN** a player presses Kakuro on the map
- **THEN** its cell turns into a Play button with Kakuro's name on it, in its
  place, and pressing it opens Kakuro

#### Scenario: Letting go

- **WHEN** a player has pressed a puzzle and presses **Show all** or Escape
- **THEN** every puzzle has its color again

### Requirement: A puzzle on the map stands near what it shares

Within its country, a puzzle SHALL be placed to shorten the distance to what it
shares, whether that is in its own country or another.

#### Scenario: What it shares is next door

- **WHEN** most of what Kakuro shares is among the Latin squares
- **THEN** Kakuro stands on the Latin squares' side of its own country
