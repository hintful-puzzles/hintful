# undead Specification

## Purpose
Undead, the puzzle of filling a mirrored grid with ghosts, vampires and zombies
to given totals so that each edge count matches the monsters visible along its
sightline, a ghost counting only after a reflection and a vampire only before
one. Every cell is a fixed diagonal mirror or a monster cell, and the player
places one monster in every monster cell. This capability specifies what is the
game's own: its params and description formats, the sightline rule, what the
generator promises of a board at each tier, its controls, its live legality
errors and mistake check, how it looks, and an explained deduction hint that
stops, rather than searches, where deduction runs out.

## Requirements

### Requirement: Rules: Undead traces sightlines through the mirror maze

A sightline SHALL start from each of the `2·(w + h)` edge positions (clockwise
from the top-left) and follow a straight path that reflects at each `\` or `/`
mirror until it exits at another edge position. Each line SHALL carry a
sighting clue at both of its ends.

#### Scenario: A column with no mirror

- **WHEN** the line entering at the top of a column that holds no mirror is
  traced
- **THEN** it ends at the bottom edge position of that column, with every cell
  of the column as its monster cells in order

### Requirement: Rules: A monster's visibility depends on its type and the reflections before it

A monster's contribution to a sighting count SHALL depend on its type and the
line segment it stands on: a vampire SHALL count only on the segment before any
reflection, a ghost only on a segment after at least one reflection, and a
zombie always.

#### Scenario: Reflected and direct visibility

- **WHEN** a sightline passes a vampire before any mirror and a ghost after a mirror
- **THEN** the sighting count entering at that end includes both
- **AND** the sighting count entering from the opposite end (where the vampire is
  now post-reflection and the ghost pre-reflection) excludes both

### Requirement: Rules: Undead is solved when the grid is full and every count holds

The game SHALL be solved when every monster cell is filled and all counts and
sightings are satisfied.

#### Scenario: The last monster goes in

- **WHEN** a move fills the last monster cell so that the three totals and
  every sighting clue hold
- **THEN** the game's status is solved

### Requirement: Rules: Undead shows live legality errors

Undead SHALL draw in the error color, as soon as the board makes it certain
and with no mistake check asked for (`Game.rules`), a monster's total that
the board can no longer meet: more of that monster placed than it shows, or
too few squares left open to make it up. It SHALL draw in the error color a
sightline clue that the line can no longer show: more monsters already
visible than it says, or too few even with every blank on it counted. The
squares themselves are not marked.

#### Scenario: A sightline that can no longer reach its clue

- **WHEN** the monsters placed on a line leave fewer visible, even with every
  blank on it counted, than a clue at one end asks for
- **THEN** that clue is drawn in the error color

#### Scenario: A total too many

- **WHEN** one more zombie is placed than the zombie total shows
- **THEN** the zombie total is drawn in the error color, with squares still
  empty

#### Scenario: A total with no room left

- **WHEN** fewer squares are left empty than the ghosts still to place
- **THEN** the ghost total is drawn in the error color

### Requirement: Rules: Undead's findMistakes compares the board with its unique solution

Undead's `findMistakes` SHALL report what the collection's check reports
(`engine-hints`, "Check & Save names a wrong entry in every game", and
`ts-engine`, "A candidate note that excludes the answer is a mistake"), pencil
marks included, against the answer it re-solves from the description alone:
the totals, the mirrors, the sighting clues and any monster the puzzle fixed.

#### Scenario: A wrong monster that breaks no count

- **WHEN** the player places a monster that is not the answer's, and no total
  or sighting clue is flagged by the live legality check
- **THEN** `findMistakes` reports that cell

### Requirement: Rules: Undead's pencilStrike clears candidate bits atomically

The game's move set SHALL include a `pencilStrike` move that atomically clears
a list of candidate bits across cells, idempotent and resume-safe, used by the
hint for a multi-strike firing. The single-bit `pencil` toggle and the fill-all
`markAll` move SHALL stay beside it.

#### Scenario: A strike applied twice

- **WHEN** the same `pencilStrike` is executed on a board and then again on the
  result
- **THEN** the second leaves the notes as the first left them, re-adding none

### Requirement: Rules: Undead refuses edits to fixed cells

Fixed cells SHALL reject monster, clear and pencil edits.

#### Scenario: A given monster cannot be edited

- **WHEN** the player tries to place a monster in, or clear, a fixed (given)
  monster cell
- **THEN** both edits are rejected

### Requirement: Params: An Undead params string is its declared codec's

Undead's params (a width, a height and a difficulty), their bounds and their
encoding SHALL be those its `paramConfig` and its declared codec give
(`engine-params`, "A game declares its params encoding once, and both codec
halves are derived"), with no departure from the codec grammar. A params
string that carries no difficulty SHALL decode as Normal, at every size.

#### Scenario: A string with no difficulty

- **WHEN** `4x4` is decoded
- **THEN** it is a 4×4 board at Normal, whose full form is `4x4dn`

#### Scenario: A grid of 54 squares and one of 60

- **WHEN** a 6×9 board and a 6×10 board go through the engine's params check
- **THEN** both are accepted: Undead's area is the engine's

### Requirement: Params: Undead's top tier is Unreasonable and keeps the letter t

The top tier SHALL be named `Unreasonable`, because its boards may need a
search by trial and error over the deductions, which is what the name is
reserved for; it SHALL be the board one answer the search proves and Normal
cannot finish. Its difficulty character SHALL stay `t`, so an existing game
ID names the same tier. The two lower tiers SHALL be plain deduction.

#### Scenario: A game ID with the letter t

- **WHEN** the params string `5x5dt` is decoded
- **THEN** it names the top tier, which the difficulty choice shows as
  `Unreasonable`

### Requirement: Description: Undead descriptions encode totals, the mirror grid, and sightline clues

The desc SHALL consist of the three monster totals, a comma and the grid,
and `2·(w + h)` comma-prefixed sighting clues, clockwise round the grid
from the top left. The grid SHALL encode the `w·h` cells in reading order:
a run of empty cells as one letter (`a`–`z` for 1–26), and a mirror as `L`
(`\`) or `R` (`/`); a monster fixed in the grid SHALL be refused. An empty sighting SHALL be read as a clue the board does not show.

#### Scenario: Description round-trips through generate and decode

- **WHEN** a board is dealt and its desc read back
- **THEN** the mirror layout, monster totals, and sighting clues match what was
  encoded, and it writes back as the same desc

#### Scenario: A fixed monster

- **WHEN** a desc whose grid holds a `G` is read
- **THEN** it is refused, naming the `G`

### Requirement: Description: A malformed Undead description is refused

Reading a description SHALL refuse one with fewer than three leading counts,
an invalid grid character, a grid that does not fill exactly `w·h` cells, a
sighting out of range, the wrong number of sightings, or trailing data; and
one whose totals or sightings no filling of its monster cells meets SHALL be
refused as contradictory.

#### Scenario: Malformed description is rejected

- **WHEN** a description with an invalid grid character, an under- or
  over-full grid, totals that do not sum to its monster cells, or the wrong
  number of sightings is read
- **THEN** the engine's description verdict is a non-null error

### Requirement: Generation: Undead solves and generates uniquely-solvable graded boards

The deal SHALL place mirrors at random, rejecting a grid too sparse or too
dense in monster cells, fill the sightlines first and keep the clues its tier
needs. Every dealt board SHALL have one answer, proved by the engine's search
independently of the grading ladder.

#### Scenario: Generated board is unique

- **WHEN** a board is dealt for a given size and difficulty
- **THEN** the search confirms exactly one answer

### Requirement: Generation: Undead grades a board by the rung of the ladder it requires

A board SHALL be graded by the techniques `undead.description.yaml` states,
and then by the search. A board's tier SHALL be the highest the ladder
needed: Easy where `single` and `sightline` solve it within the passes
Easy's `most` allows; Normal where it needs more passes or a monster's count
(`total`); and `Unreasonable` where Normal cannot finish it and the search
proves one answer. The order sightlines are tried in SHALL be fixed, since
the passes an Easy board takes depend on it.

#### Scenario: Generated board is on-difficulty

- **WHEN** a board is dealt at Easy or Normal
- **THEN** the ladder capped at that tier solves it with no search
- **AND** the ladder capped one tier lower does not

#### Scenario: Sightlines are tried in a fixed order

- **WHEN** a sightline pass runs
- **THEN** it tries the sightlines from the one with the fewest monster cells up
- **AND** those of one length in clockwise order round the grid from the top left

### Requirement: Generation: Every Undead board is solved by the ladder without recursion

Every Easy and Normal board SHALL be solvable by the ladder alone, with no
search. An `Unreasonable` board SHALL be one the ladder capped at Normal
leaves unfinished and the search proves has one answer.

#### Scenario: Every tier is free of nested recursion

- **WHEN** any board is accepted for Easy or Normal
- **THEN** the ladder solves it to completion without invoking the search
- **AND** a board accepted for `Unreasonable` is one the search proves has
  one answer

### Requirement: Solver: Undead's solver is a certified deduction ladder

Undead's rungs SHALL be the ladder `undead.description.yaml` states, its
hint's and its grading's alike. Each technique SHALL be checked sound, and a
planted defect of each found unsound. Above the ladder SHALL be the engine's
search, the same as every born game's.

#### Scenario: A silenced technique fails

- **WHEN** every solve of the census is capped at Easy
- **THEN** the census reports `total` as never fired

### Requirement: Controls: Undead supports monster, pencil, and clue moves with a cursor

The keyboard and mouse highlight cursor SHALL select a monster cell. In the
highlighted cell a key SHALL place a Ghost, Vampire or Zombie (`G`/`V`/`Z` or
`1`/`2`/`3`, or a click on the monster's count beneath the grid) and clear
the cell (`0`, Backspace, Space or Delete); typing the monster a cell
already holds SHALL leave it. In pencil mode it SHALL toggle a pencil note.
Shift or Ctrl with an arrow SHALL mark done the clue at that end of the
cursor's row or column.

#### Scenario: Place and clear a monster

- **WHEN** the player highlights an empty monster cell and places a Zombie,
  then clears it
- **THEN** the cell holds a Zombie after the first move and is undecided
  after the second

### Requirement: Controls: Undead's Mark-all fills the cells that have no notes

Undead's Mark-all SHALL be the collection's fill-only press (`engine-notes`,
"A game with no obvious-candidate rule keeps a fill-only Mark-all"), from its
`markAll` hook: a monster placed in one cell rules nothing out of another, so
there is no note to strike.

#### Scenario: Mark-all fills candidate notes

- **WHEN** the player invokes mark-all on a board with some empty cells, one of
  them already narrowed to two notes
- **THEN** every undecided cell without notes gains all three candidate notes
- **AND** the narrowed cell and already-placed cells are unchanged

### Requirement: Controls: A click on a sighting clue strikes it through

A click on an edge sighting clue SHALL toggle a strike-through "done" mark on
that clue.

#### Scenario: A clue is struck and restored

- **WHEN** the player clicks an edge clue, and then clicks it again
- **THEN** the clue is marked done after the first click and not after the
  second

### Requirement: Controls: Undead provides on-screen key labels

Undead SHALL implement `requestKeys()` returning four keys in this order: its
three monster-entry keys, `G` labeled `"Ghost"`, `V` labeled `"Vampire"` and
`Z` labeled `"Zombie"`, followed by a clear key (button code `8`, labeled
`"Clear"`). The keys SHALL carry the monster letters whichever of the pictures
and letters displays is selected.

#### Scenario: The keypad is the three monsters plus clear

- **WHEN** the key labels are requested for any Undead board
- **THEN** the result is exactly the buttons `G` ("Ghost"), `V` ("Vampire"),
  `Z` ("Zombie"), and a clear key

### Requirement: Controls: Undead's first arrow selects the top-left square

While no square has yet been selected, an arrow key SHALL show the highlight on
the top-left square of the grid, whichever arrow it is. After that the
highlight SHALL stop at the grid's edge. It SHALL rest on a mirror or a given
monster as on any square, where no key places or clears.

#### Scenario: Down on a board just opened

- **WHEN** Down is pressed on a board just opened, and then Right
- **THEN** the highlight shows on the top-left square after the first press,
  not on the square below it, and on the second square of the top row after
  the second

### Requirement: Controls: Space and Delete clear an Undead cell

With a cell highlighted for an entry, Space and Delete SHALL clear it as `0`
and Backspace do. A clear SHALL take the cell's pencil marks with its
monster. In pencil mode the same keys SHALL clear a cell that has pencil
marks and do nothing to one that has none, and a count click SHALL toggle
that monster's mark like its letter.

#### Scenario: Space on a zombie

- **WHEN** a cell holding a zombie is highlighted for an entry and Space is
  pressed
- **THEN** the cell is empty

#### Scenario: Space in pencil mode on a monster with no marks

- **WHEN** pencil mode is on, the highlight is on a cell that holds a zombie
  and no pencil marks, and Space is pressed
- **THEN** the zombie stays and no move is made

### Requirement: Preferences: Undead's count blocks follow the selected count style

A count's number SHALL follow the selected count-display style: Total,
Remaining, Placed/Total, or Left/Total (remaining to place over total, e.g.
`3/8`), which SHALL be the default. The number SHALL be gray when every
monster of its kind is placed and red on error.

#### Scenario: The default style dims a finished type

- **WHEN** a board is opened with no preference set and every ghost is placed
- **THEN** the ghost count reads in the Left/Total style and is gray, 0
  remaining to place

### Requirement: Preferences: Undead's count style and monster display are preferences

A monster-count display style and a pictures-or-letters monster display SHALL
both be available as preferences, under the keys `count-style` and `monsters`.
The monster display SHALL also be an in-play toggle, the `A` key; the count
style has no in-play toggle.

#### Scenario: Count-style and letters toggles

- **WHEN** the player chooses another count-display style in the preferences
  dialog and toggles the letters display in play
- **THEN** the count blocks re-render in the new style and monsters render as letters
- **AND** the letters option is also available through the preferences dialog

### Requirement: Hint: Undead's hint is a plan of the game's own

Undead's hint SHALL be the candidate walk of the collection's boards of
notes, over the techniques its description states: the singles, the
monster counts (`total`) and the sightlines (`sightline`), run on the
player's pencil marks.

#### Scenario: Naked single is surfaced first as a placement

- **WHEN** an undecided cell's surviving candidates have collapsed to a
  single monster
- **THEN** the hint places that monster before any elimination step, saying
  every other monster has been ruled out there

#### Scenario: Total exhaustion is narrated honestly, not as a sightline

- **WHEN** every monster of one type permitted by the totals is already
  placed and an undecided cell still lists that monster as a candidate
- **THEN** the hint strikes that monster from every still-undecided cell,
  saying none of them are left to place
- **AND** the narration does not claim a sightline forced the elimination

### Requirement: Hint: A sightline step speaks of the line and its two clues

A sightline step's words SHALL name the sightline and its clues and say
which monsters they leave no room for in the cell, the sightline striped and
its clues outlined. They SHALL read correctly at the degenerate clue values,
from a count of zero up to the line's full monster count, and where one of
its two clues is not shown. The sighting rule itself is taught by the game's
help page and is not restated in the step.

#### Scenario: A sightline elimination is taught as one journey

- **WHEN** a player asks for a hint on a mistake-free Undead board where a
  sightline's clues rule a monster out of one or more of its cells, and no
  single or count applies
- **THEN** the hint returns a journey whose legs strike that monster from
  those cells, every struck mark lying on the striped sightline
- **AND** the first leg's explanation names the sightline and its clues

### Requirement: Hint: Undead's hint conclusions use the necessity voice

A hint's conclusions SHALL use the necessity voice: struck monsters "must
go", a placement "can only be" the monster, with its article.

#### Scenario: A strike and a placement

- **WHEN** one hint step strikes a vampire and another places a ghost
- **THEN** the first says the struck vampire must go and the second that the
  square can only be a ghost

### Requirement: Hint: Undead's hint takes no auto-pencil preference

The hint SHALL NOT add an auto-pencil preference and SHALL ignore the optional
`ui` argument, because Undead has no trivial (non-teachable) elimination to
fold away.

#### Scenario: The same board under two Ui states

- **WHEN** a hint is asked for one board with pencil mode off and again with it
  on
- **THEN** the two plans are the same

### Requirement: Hint: A ringed Undead cell shows no monster ahead of the move

What the ring, the stripes and the outline of a step stand for SHALL be the
legend's (`hint.marks`). The cell a step places in SHALL be ringed with no
pre-rendered monster glyph.

#### Scenario: A sightline step on screen

- **WHEN** a leg of a sightline journey is shown
- **THEN** the sightline's squares are striped and its clues outlined, while
  the leg targets a single cell, which is ringed and still shows its notes

### Requirement: Hint: Undead's hint fills a cell when a monster has exactly the cells it needs

When the empty cells that can still hold a monster number exactly those of
it left to place, the hint SHALL place it, ringing the square, with the
words "Exactly as many squares can still hold a ghost as there are ghosts
left to place" and "this square can only be a ghost", in the monster's name.
What a cell can hold SHALL be read off the board: the monsters its pencil
marks list.

#### Scenario: Two cells left for two vampires

- **WHEN** the total is three vampires, one is placed, and exactly two empty
  cells have a vampire among their pencil marks, every other empty cell being
  marked without one
- **THEN** a step places a vampire in one of the two, and a later one places
  one in the other

#### Scenario: A count the board does not show yet

- **WHEN** a hint is asked on a board as dealt, with no pencil marks, where
  the clues leave a monster exactly the cells it needs
- **THEN** no step places by that count until the strikes that leave those
  cells have each been shown and made

### Requirement: Hint: Undead's hint pencils every monster in before its first strike

A strike crosses out pencil marks, so before the first strike of a plan the
hint SHALL give one step that pencils all three monsters into every empty
cell with no marks, by the Mark-all move, saying "Start by penciling every
candidate monster into each empty square." It SHALL give that step only when
some empty cell has no marks, and a cell the player has narrowed SHALL keep
its marks.

#### Scenario: A board already marked

- **WHEN** a hint is asked on a board whose every empty cell carries a
  pencil mark
- **THEN** no step of the plan is the fill, and the first strike crosses out
  only marks that are on the board

### Requirement: Hint: Undead's hint tries a single, then a counted placement, then a strike

At each step the plan SHALL take the first that applies of: a cell whose
pencil marks are down to one monster, placed; then the description's
techniques in the order its ladder states them, the monster counts before
the sightlines, starting again from the singles after each one found.

#### Scenario: A count and a sightline both strike

- **WHEN** nothing can be placed, every ghost is on the board while an empty
  cell still lists a ghost, and a sightline's clues also rule a vampire out
  of a cell
- **THEN** the ghost is crossed out first, for the count, and the sightline's
  strike follows

### Requirement: Hint: The search never reaches an Undead hint

The search is no deduction a person can follow. The hint SHALL NOT read it
on any tier: where the ladder stalls, it says that the board allows
positions that need trial and error.

#### Scenario: The search never reaches a narration

- **WHEN** hint plans are walked across every tier and many seeds
- **THEN** no step is the search's, and an Unreasonable plan the ladder
  cannot finish ends on the words for trial and error

### Requirement: Status bar: Undead counts the clues left

The status bar SHALL read `Clues left: {n}`, n being the numbers round the
edge not yet met. A number is met once every square its line of sight passes
is filled and it sees that many monsters. The totals are not counted. It SHALL
say nothing once none is left or the board is solved.

#### Scenario: A board as dealt, played and solved

- **WHEN** the board `3x3dn:1,1,1,LRLRLRc,0,,0,0,1,2,1,2,0,2,0,0` is opened
- **THEN** the status bar reads "Clues left: 6", then "Clues left: 4" once
  the first two are met, and nothing of its own once the board is solved

### Requirement: Look: Undead paints a flagged count and a flagged clue red

`redraw` SHALL paint a flagged count block and a flagged sighting clue in the
error color. A flagged cell is not recolored: upstream computes that flag and never draws it, and neither does Undead.

#### Scenario: Over-placing a monster type reddens it live

- **WHEN** the player places more zombies than the zombie total
- **THEN** the zombie count renders in the error color

### Requirement: Look: Undead renders monsters, mirrors, counts, and sightline hints

The board SHALL draw the monster-count row beneath the grid, each count a
monster's picture and its number; the sighting clue numbers around the grid
edge, dimmed when struck through and red on error; and each interior cell
as a mirror (a thick diagonal), a placed monster (a drawn ghost, vampire or
zombie shape, or the letter G, V or Z when the letters display is
selected), or the cell's pencil notes.

#### Scenario: A struck clue that is also in error

- **WHEN** a clue the player struck through is flagged by the live legality
  check
- **THEN** it is drawn red, not dimmed

### Requirement: Look: Undead draws its cells on a quiet surface and lifts what is fixed

`redraw` SHALL draw every cell the player fills on the collection's cell
surface, with the collection's surface grid line between cells and a frame
round the grid no heavier than that line. A cell holding a mirror, and a cell
holding a monster the puzzle fixed, SHALL sit on the collection's lifted
surface of a given. A monster SHALL be the same drawing on either surface, and
a mirror SHALL stay in ink.

#### Scenario: A mirror is told by the cell under it

- **WHEN** the opening frame of a generated board is drawn
- **THEN** every mirror's cell is the lifted surface and every empty cell is
  the plain cell surface

#### Scenario: The frame is a grid line

- **WHEN** the opening frame is drawn
- **THEN** the line round the grid is one pixel of the surface's grid line, as
  the line between two cells is
