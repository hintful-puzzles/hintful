# engine-params Specification

## Purpose
A game's params and the boards they describe: the declared fields the Custom
dialog, the validity check, the codec, the labels and the help are built from;
rulesets, modifiers and what one setting leaves of another; the shape of the
preset menu; which way round a board is dealt; the description in play; and
which game IDs and descriptions load, and what a refusal says.

## Requirements

### Requirement: The engine provides a shared dimension param parser

The engine SHALL provide `parseDimensions(s, start?)` in
`src/engine/game-id/params.ts`, returning `{ w, h, next }`: a width, then an
optional `"x"` and a height, or a square (`h = w`) with no `"x"`; `next` is
the index of the first character after the dimensions. A game whose `decodeParams` opens with a `WxH`-or-square prefix
SHALL use it and SHALL NOT parse the prefix itself, assigning `w` and `h` into
its own params fields and parsing any suffix from `next`.

#### Scenario: A rectangular param decodes

- **WHEN** a game calls `parseDimensions("10x7")`
- **THEN** it receives `{ w: 10, h: 7, next: 4 }`

#### Scenario: A bare square param decodes via the fallback

- **WHEN** a game calls `parseDimensions("4")` (no `"x"`)
- **THEN** it receives `{ w: 4, h: 4, next: 1 }`
- **AND** `parseDimensions("4x4m10")` yields `next` pointing at the `"m"`

### Requirement: The engine exposes each game's custom-params configuration UI

The `Game` interface SHALL define a declarative `paramConfig` from which the
app's "Custom type…" dialog is built: an ordered list of field descriptors
over the game's `Params`. A shared width/height helper SHALL supply the
dimension fields, so a plain width-by-height game declares them in one line.

#### Scenario: A width/height game's custom dialog is populated

- **WHEN** the "Custom type…" dialog is opened for a game that declares
  `paramConfig` (for example width and height)
- **THEN** the form shows a field per descriptor, initialized from the current
  params

### Requirement: The midend builds the Custom form from paramConfig and applies it

The `Midend` SHALL build the app's `ConfigDescription` and initial
`ConfigValues` from `paramConfig` and the current params, leaving out a
field whose bounds allow one value. It SHALL apply a submitted form to a
copy of the params checked with `paramsError`: on success it adopts them,
so the app generates a new game at them, and on failure it returns the
refusal and applies nothing. `paramConfig` is required of every game; for
one with no fields the form SHALL be empty.

#### Scenario: Valid values are applied

- **WHEN** the dialog submits values that pass `paramsError`
- **THEN** a new game is generated at those params

#### Scenario: An invalid custom value is rejected with the game's message

- **WHEN** the submitted values fail the game's `validateParams`
- **THEN** the engine returns the refusal and does not change the current
  params

#### Scenario: A game with no custom fields has an empty form

- **WHEN** a game's `paramConfig` is empty
- **THEN** its form has no fields and a submission changes nothing

#### Scenario: A field with one value is left out

- **WHEN** the Custom dialog is opened for Subsets, whose width, height and
  letters are each bounded to 4
- **THEN** it holds the difficulty alone, and Normal submitted deals a
  `4x4n4dt` board

### Requirement: No game ships an empty custom-params dialog

The app offers "Custom type…" for every game, so every registered game SHALL
declare a non-empty `paramConfig`, and a check SHALL assert it across the
registry. A preset-only game SHALL be a deliberate decision about what its
menu says, never an omission.

#### Scenario: A game with no custom-params form is reported

- **WHEN** a registered game declares an empty `paramConfig`
- **THEN** the check reports it by name, and does not skip it

### Requirement: A game can supersede its game description mid-play

The engine SHALL let a game whose board is not settled until play begins say
which description names the board a state is on, through
`Game.supersededDesc`, without games holding a midend back-reference and
without `executeMove` losing purity. The answer SHALL be a function of the
state alone, and `null` SHALL mean the description the board started from.

#### Scenario: A board not settled yet

- **WHEN** Mines' `supersededDesc` is asked of a state before the first click
- **THEN** it returns `null`, and the game ID names the description the board
  started from

### Requirement: The description in play follows the position

The midend SHALL ask `supersededDesc` of the state in play, and SHALL emit its
id-change notification whenever a step, forward or back, moves the board onto
another description, so that the shareable game ID always names the board on
screen. Undoing past the move that settled the board SHALL return the starting
description.

#### Scenario: Mines' first click generates the real layout

- **WHEN** a game's first move lays out the actual board
- **THEN** the id-change notification fires, and the shareable game ID names
  the real board

#### Scenario: Undoing the settling move

- **WHEN** the player undoes the move that settled the board
- **THEN** the id-change notification fires with the description the board
  started from
- **AND** Redo fires it again with the settled board's

### Requirement: Restart enters the board the description in play opens

Restart SHALL enter the board the description in play opens, which for a
settled board is not the state its history began from.

#### Scenario: Restart after supersession

- **WHEN** the player restarts on a board whose description was superseded
- **THEN** the game restarts as the superseded description opens, not on the
  placeholder the board started from

### Requirement: A save carries the description in play and the one the board started from

A save SHALL carry the description in play and, beside it as its private
description, the one the board started from wherever the two differ. Restoring
SHALL build the first state from the private description when there is one and
replay the move log onto it, and SHALL ask the description in play, not the
private one, whether its board can be finished. The move that settles a board
SHALL carry what it settled, so that a replay derives nothing again.

#### Scenario: Save and restore mid-game

- **WHEN** the player saves after supersession and later restores
- **THEN** the restored game is built from the description the board started
  from, replays cleanly to the saved position, and names the settled board

#### Scenario: A replay settles nothing again

- **WHEN** a save's settling move carries a board other than the one the game
  would settle today
- **THEN** the restored game is on the board the move carries

### Requirement: Param validation distinguishes generating a board from loading one

The midend SHALL pass `full: true` to `paramsError`, and through it to
`Game.validateParams`, only when the params are about to generate a board, and
`full: false` when a description is already in hand. A `<params>#<seed>` game
ID regenerates and SHALL be checked with `full: true`; a `<params>:<desc>` game
ID carries its finished board and SHALL be checked with `full: false`, so a
bound only generation is subject to never retires a game ID shared before the
bound existed.

#### Scenario: A generation-only bound refuses the seed form

- **WHEN** a `<params>#<seed>` id names params outside a game's
  generation-only bound
- **THEN** the midend refuses it with the game's reason, because the board
  would have to be generated

#### Scenario: A generation-only bound does not refuse the descriptive form

- **WHEN** a `<params>:<desc>` id names the same params, with its description
  present
- **THEN** the midend accepts it and the board loads, because nothing is
  generated

#### Scenario: A bound that is not generation-only still applies to both

- **WHEN** params fail a check the game applies regardless of `full`
- **THEN** the midend refuses them on the descriptive form as well as the
  seed form

### Requirement: A generation-only bound is gated on full

A game SHALL express a bound that holds only when generating, such as a size
with no board at the tier asked for or a difficulty that produces no distinct
boards, by gating it on `full` in its `validateParams`. The engine SHALL NOT
make that gate vacuous by passing a constant. A generation-only limit SHALL
NOT move into `bounds`, because a bound applies whatever the `full` flag says
and would refuse a description-carrying game ID that loads today.

#### Scenario: A size only generation refuses

- **WHEN** a game refuses a size only because its generator cannot deal it
- **THEN** the refusal is in `validateParams` behind `full`, the field's
  `bounds` admit the size, and a `<params>:<desc>` id at that size loads

### Requirement: Every default and preset passes validation for generation

A game's default params and every leaf of its preset menu SHALL pass
`paramsError(game, p, true)`: no item's `bounds`, no choice's list and no rule
of the game's `validateParams`, generation-only or not, SHALL refuse a board
the game itself offers.

#### Scenario: A generation-only bound is tightened past a preset

- **WHEN** a game lowers the largest area its `validateParams` will generate
  below the area of one of its presets
- **THEN** the guard fails, naming the game, and the preset or the bound is
  changed before a player can choose a board the game refuses to deal

### Requirement: Params validity is the engine's check

Whether params can be played SHALL be decided by the engine's
`paramsError(game, p, full)`: each item's `bounds`, each choice inside its
list, then the game's own `validateParams`, which is optional and holds only
what the items cannot state: a limit depending on another field, or one that
applies only when generating. The midend, and every test asking whether params
are valid, SHALL call it. A bound's refusal SHALL name the field by the label
its Custom dialog shows.

#### Scenario: A value outside its range

- **WHEN** the Custom dialog submits a width below its declared minimum
- **THEN** the engine refuses it with "Width must be at least N.", and the
  game's own `validateParams` is not asked

#### Scenario: A choice outside its list

- **WHEN** a decoded game ID carries a difficulty index past the tier list
- **THEN** the engine refuses it, naming the field and its choices

### Requirement: A rule that a game rejects params is met by the engine's check

Where a requirement elsewhere in the specs says a game's `validateParams`
SHALL reject some params, that requirement SHALL be read as met by
`paramsError`, whether the refusal comes from an item's `bounds`, from a
choice's list or from the game's own `validateParams`.

#### Scenario: A minimum width a game's spec states

- **WHEN** a game's spec says its `validateParams` rejects a width below a
  minimum, and the game declares that minimum as the width item's `bounds`
- **THEN** the requirement is met, because `paramsError` refuses the width

### Requirement: A params refusal is a sentence

Every refusal `paramsError` returns SHALL be one sentence with its full stop:
the bounds and choice messages it generates, and every string a game's
`validateParams` can return. The Custom dialog and the Enter Game ID dialog
SHALL show a refusal as it comes, adding no punctuation of their own. Which
refusals a game has SHALL stay the game's own; only the form is the
collection's, and a guard SHALL read, and fail where it cannot read, every string a `validateParams` can
return.

#### Scenario: A game's refusal reaches the Enter Game ID dialog

- **WHEN** a player opens a game ID whose params the game refuses
- **THEN** the dialog shows the game's sentence after "That game won’t open.",
  with the full stop the game wrote

#### Scenario: A fragment is refused at commit

- **WHEN** a game's `validateParams` returns "Too many mines for grid size"
- **THEN** the guard fails, naming the file and line

### Requirement: A game declares its params encoding once, and both codec halves are derived

A game whose params encoding fits the collection's grammar SHALL declare it as
an ordered list of segments and obtain `encodeParams` and `decodeParams` from
`paramsCodec` in `engine/game-id/params-codec.ts`, and SHALL NOT hand-write two
functions that must be exact inverses of each other.

#### Scenario: A declared codec round-trips

- **WHEN** a game declares its encoding as a segment list
- **THEN** `decodeParams(encodeParams(p, true))` re-encodes to the same string,
  for every params object the game can reach

### Requirement: The codec grammar is a prefix, tagged segments, flags and letters

The grammar of a declared codec SHALL be a `dims` prefix (`WxH`, square when
decoding a bare `W`) or a `size` (one untagged integer), then tagged segments,
`num` (`n12`) and `choice` (a tag and a letter from a table), `flag` letters,
`letters`, a choices field as one bare letter per choice, and `unusedLetter`.
Segments SHALL be read in the order declared, but those declared as of any order
SHALL be read last, in any, one given again as its last. A remainder SHALL be
refused.

#### Scenario: A square board's params

- **WHEN** a codec with a `dims` prefix decodes `9`
- **THEN** the width and the height are both 9
- **AND** encoding those params writes `9x9`

#### Scenario: A remainder

- **WHEN** a declared codec has read its last segment and characters are left
- **THEN** the string is refused

#### Scenario: Segments of any order

- **WHEN** a codec declares `a` and `b`, each with a digit, as of any order, and
  decodes `a3b2a1`
- **THEN** `a` is 1 and `b` is 2, and encoding them writes `a1b2`

### Requirement: A codec segment names a paramConfig field by its kw

A segment SHALL name a `paramConfig` field by its `kw` and reuse its `get` and
`set`, so a field cannot be in the Custom dialog and dropped from the game ID,
or the reverse, and a field's stored representation stays the game's own. A
segment naming a `kw` no item declares SHALL throw. An integer that is not a
text field's value, a choices field written as its stored number (Bridges'
`i30`) or a field the dialog does not offer, SHALL be encoded by a `num` given
an accessor pair, not a `kw`.

#### Scenario: A choices field written as its stored number

- **WHEN** a game ID writes a choices field as the number the game stores
- **THEN** its segment is a `num` given an accessor pair, and the Custom dialog
  still offers the field as choices

#### Scenario: A segment naming an undeclared field is refused

- **WHEN** a segment names a `kw` that the game's `paramConfig` does not
  declare
- **THEN** building the codec throws, naming the missing `kw`

### Requirement: A params encoding the grammar does not fit grows the grammar

A game whose params encoding the segment grammar cannot express SHALL be met by a new segment or option, which another game could adopt: it is stated in terms of the encoding's shape, such as a float-valued param or a letter before the dimensions, and never in terms of the game. An option with one user is allowed. A hand-written codec is a game not yet moved to the grammar, not a form a game keeps.

#### Scenario: A bespoke codec is held to the same guarantee

- **WHEN** a game still has a hand-written codec
- **THEN** its encodings are asserted by the same byte-stability guard as every
  declared one, so the two shapes differ in how they are written and not in
  what is promised

#### Scenario: A shape only one game has

- **WHEN** a game's params put a letter before the dimensions, and no other game's do
- **THEN** the grammar gains an option for a leading letter, which a later game's declaration can name

### Requirement: The engine provides the two desc value alphabets

The engine SHALL provide, in `src/engine/game-id/desc-alphabet.ts`, two frozen value
alphabets: `n2c`/`c2n` over `0`–`9`, `a`–`z`, `A`–`Z` (62 values), for a desc
in which every character is a value, and `n2cUpper`/`c2nUpper` over `0`–`9`,
`A`–`Z` (36 values), for a run-length desc, which has spent the lowercase
letters on blank runs. Neither order SHALL change, because both are baked into
shipped game IDs.

#### Scenario: The two alphabets agree where they overlap and nowhere else

- **WHEN** a digit `0`–`9` is written through either alphabet
- **THEN** both write the same character
- **AND** `c2nUpper("a")` is `null` while `c2n("a")` is `10`

### Requirement: An alphabet's writer throws and its reader returns null

Each writer of a desc value alphabet SHALL throw on a value it cannot write
and SHALL NOT walk into punctuation. Each reader SHALL return `null` for a
character outside its alphabet, a lowercase letter included for the run-length
alphabet. A game whose desc writes a value
above nine SHALL use the alphabet its grammar implies and SHALL keep its own
bound beside the call.

#### Scenario: A run-length desc writes and reads a value above nine

- **WHEN** Loopy encodes a clue of 12 and Bridges an island of 16
- **THEN** the desc carries `C` and `G` respectively, `c2nUpper` reads them
  back, and Bridges' own parse still rejects `H`

### Requirement: The engine provides the dot-run description grammar

`writeDotRuns` SHALL write, and `readDotRuns` read, blank cells and marks of
two kinds, which the game assigns: a letter for each mark in cell order, its
offset from `a` or `A` the blanks before it that no skip counted, lowercase
for the first kind and uppercase for the second. A `z` or `Z` SHALL stand for
twenty-five blanks and no mark, in the case of the mark that ends its run. A
lowercase letter SHALL close the description, for the blanks after the last
mark.

#### Scenario: A long run is chunked in its mark's case

- **WHEN** sixty cells holding one mark of the second kind, on the
  thirty-first cell, are written
- **THEN** the description is `ZFze`: a `Z` skip and `F` for the thirty blanks
  before the mark, a `z` skip and `e` for the twenty-nine after it

#### Scenario: Twenty-five blank cells and nothing else

- **WHEN** a board of twenty-five blank cells is written
- **THEN** the description is `za`, a skip and a closing letter for no blanks

### Requirement: The dot-run reader refuses what its writer never writes

`readDotRuns` SHALL read to the end of the description and refuse, in the
collection's description error kinds: as too short, one that ends before its
closing letter; as too long, one whose runs pass the last cell or that goes on
after its closing letter; and as a character that cannot appear, naming it, a
character that is not a letter, a skip followed by a letter of the other case,
and an uppercase closing letter.

#### Scenario: Six cells read four ways

- **WHEN** `bCb` is read for six cells
- **THEN** it places a first-kind mark on the second cell and a second-kind
  mark on the fifth
- **AND** `bCB` is refused naming `B`, `bCc` and `bCbx` are refused as too
  long, and `bC` as too short

#### Scenario: A skip that changes case before its mark

- **WHEN** `Zfd` is read for sixty cells
- **THEN** it is refused naming `f`, since an uppercase skip is followed by an
  uppercase letter

### Requirement: The dot-run reader reads back what its writer wrote

For every number of cells and every placing of marks on them, `readDotRuns`
given what `writeDotRuns` wrote for those cells SHALL place each mark on its
cell with its kind, SHALL place no other, and SHALL read to the end with no
refusal. A game whose description is this grammar alone SHALL thereby read
back every description it writes.

#### Scenario: A mark on the last cell

- **WHEN** three cells with a mark of the second kind on the third are written
- **THEN** the description is `Ca`, and reading it for three cells places that
  one mark and takes the closing `a` as no blanks

#### Scenario: Twenty-five blanks before a mark

- **WHEN** twenty-six cells with a mark of the first kind on the last are
  written
- **THEN** the description is `zaa`: a skip, `a` for the mark with no further
  blanks before it, and the closing letter, and reading it for twenty-six
  cells places the mark on the last

#### Scenario: A board of no cells

- **WHEN** no cells are written
- **THEN** the description is `a`, and reading it for no cells places nothing

### Requirement: The engine provides the run-letter description grammar

`encodeRunLength` SHALL write cells as one value character for each that
holds a value and a lowercase letter for each run of blanks, `a` for one up
to `z` for twenty-six, a longer run as a `z` for every twenty-six and a
letter for the rest. `scanRunLength` SHALL read a letter as its blanks and
hand back any other character unread. The value characters, their bounds, the
refusals, and whether a run reaching the last cell is written
(`keepTrailingBlanks`) are the game's.

#### Scenario: Thirty blanks before a value

- **WHEN** thirty blank cells, a cell the game writes as `3` and one more
  blank cell are written
- **THEN** the description is `zd3`, and `zd3a` where the game keeps the
  trailing run
- **AND** scanning `zd3a` gives 26 blanks, 4 blanks, the character `3` and 1
  blank

#### Scenario: A character the game will refuse

- **WHEN** `b?` is scanned
- **THEN** the scanner gives 2 blanks and hands back `?`, and refusing it is
  the game's

### Requirement: The engine provides the wall-list description grammar

`encodeRegionWalls` SHALL write, and `readRegionWalls` read, a grid's regions
as a list of the borders between orthogonally adjacent cells: those between
side-by-side cells first, row by row, then those between rows, each in
reading order. A decimal number SHALL be that many walls in a row; a letter
`a` to `y` one to twenty-five open borders and the wall that ends them; `z`
twenty-six open borders and no wall. A last letter's wall MAY fall past the
end of the list.

#### Scenario: A 2 by 2 grid split into its two columns

- **WHEN** a 2 by 2 grid whose regions are its left and right columns is
  written
- **THEN** the list is `2b`: a wall inside each row, then the two open borders
  between the rows, whose letter's wall falls past the end
- **AND** reading `2b` for a 2 by 2 grid gives those two regions

#### Scenario: Twenty-six open borders and a wall

- **WHEN** `encodeWallRuns` writes twenty-six open borders and then a wall
- **THEN** it writes `z1`, where twenty-five and then a wall is `y` alone

### Requirement: The wall-list reader refuses a run that passes the last border

`readRegionWalls` SHALL read exactly the borders of its grid and refuse, in
the collection's description error kinds: a number of walls that is zero or
more than the borders left, as out of range; a letter whose open borders pass
the last one, as too long; a character that is neither a digit nor a
lowercase letter, naming it; and a list that ends early, as too short. What
follows the list is the game's to read.

#### Scenario: Four borders read four ways

- **WHEN** a wall list is read for a 2 by 2 grid, which has four borders
- **THEN** `5` is refused as out of range, `e` as too long, `2B` naming `B`,
  and `2` as too short
- **AND** `c` is read as three open borders and a wall on the fourth

### Requirement: Choosing params changes the next board, not the one on screen

The midend SHALL keep the params of the board on screen apart from the params
the next new game is dealt at. `setParams` and `setCustomParams` SHALL change
only the latter. The save envelope, a restart, the emitted game ids, the
hint's tier check, the requested keys and the computed size SHALL read the
params of the board on screen, which SHALL change only when a board is
started, because the app sets the params and then deals.

#### Scenario: A save taken between choosing a type and dealing keeps the board's tier

- **WHEN** a board is on screen, params at a different tier are set, and the
  game is saved before a new game is dealt
- **THEN** the save records the tier of the board on screen
- **AND** the next new game is dealt at the params that were set

### Requirement: Every default and preset draws no wider than tall

Every registered game's default params and every preset leaf SHALL draw no
wider than tall (within 2%), judged by the game's own `computeSize` and never
by its params' field names, because a phone held upright is the main way the
app is played. A board whose shape is the puzzle's own SHALL be recorded, with
its reason, in a ledger the guard holds exactly right, so an entry nothing
needs also fails.

#### Scenario: A landscape preset is refused

- **WHEN** a game offers a preset whose `computeSize` is wider than tall by
  more than 2%
- **AND** the ledger does not name that game and encoding
- **THEN** the guard fails, naming it

#### Scenario: A board wide by nature is excused by name

- **WHEN** Cube's non-cube solids or Ascent's hexagon mode draw wider than tall
- **THEN** the guard accepts them because the ledger names each with its reason

### Requirement: A game may turn its params, says why not, or is a draft

A game turns its board by declaring `transposeParams(p)`, which SHALL return
the same board turned on its side (width and height exchanged, together with
anything laid out on the grid) or `null` for params that cannot turn.
`transposeParams` SHALL be a contract section: a game that leaves it out SHALL
give the reason in `notApplicable`, that a tall board of it is a different
game or that the board is the same shape either way round, or be a draft.

#### Scenario: A game that neither turns nor says why is a draft

- **WHEN** a game declares no `transposeParams` and gives no `transposeParams`
  reason
- **THEN** it is a draft, and the catalog labels it so

### Requirement: A deal turns the chosen params when the turned board fits better

When a game declares `transposeParams`, the midend's `newGame(fitTo)` SHALL
deal the chosen params turned whenever the turned board draws at a strictly
larger tile size in `fitTo`, the board area, and the turned params are ones
the game deals; otherwise it SHALL deal them as chosen, so a square board and
a tie keep the chosen orientation. Without `fitTo`, the chosen params SHALL be
dealt as they stand.

#### Scenario: A portrait preset is dealt turned on a wide screen

- **WHEN** Magnets' 5×6 preset is chosen and a new game is dealt to fit a
  1200×700 area
- **THEN** the board on screen is 6×5
- **AND** `getParams` still reports 5×6, and a deal to fit a 390×640 area is
  5×6

#### Scenario: A game that cannot turn is dealt as chosen

- **WHEN** a Same Game board is dealt to fit a wide area
- **THEN** it is dealt at the size chosen

#### Scenario: A size the game refuses is never turned to

- **WHEN** the turned params fail `paramsError` for a deal
- **THEN** the board is dealt as chosen, however wide the area

### Requirement: A turn is decided at deal time only

The decision to turn a board SHALL be made at deal time only. The params
chosen for the next game SHALL stay as chosen, so the next deal on a screen
held the other way round turns back, and a board started from an id, a save or
an autosave SHALL never be turned. The Custom dialog SHALL show the chosen
params turned the way the board on screen was dealt.

#### Scenario: A board loaded from an id is never turned

- **WHEN** a game id is loaded after a deal to fit a wide area
- **THEN** the board has exactly the id's params

### Requirement: Every transposeParams turns back exactly and exchanges the drawn size

Every `transposeParams` SHALL turn valid params into valid params, turn them
back exactly, and draw the turned board with its width and height exchanged,
checked on non-square boards built through the game's own width item. A game
that draws something along one side only SHALL be named in the guard's ledger
of uneven frames and is not held to the last of the three. A game whose reason
for not turning is that its grid is square (`SQUARE_GRID`) SHALL draw every
default and preset board square.

#### Scenario: A square-grid reason is held to the drawn board

- **WHEN** a game gives `SQUARE_GRID` as its reason and a preset of it draws
  wider than tall
- **THEN** the guard fails, naming the game and the preset

### Requirement: A params field declares what it means, its range and its words

Every `paramConfig` item SHALL carry a `doc` saying what the field means, as
the help's Parameters section states it; an item documented together with the
one before it (Height with Width) SHALL say so with `{ with: kw }` naming that
item. A choices field's `doc` SHALL name each of its word choices. A numeric
text field SHALL declare its unconditional range as `bounds`. A field whose
words a params label says SHALL declare a `label` saying which slot of the
label they fill.

#### Scenario: A field without a doc

- **WHEN** a registered game declares an item with an empty `doc`, or a
  `{ with }` doc not naming the item before it
- **THEN** the guard fails, naming the game and the field

#### Scenario: A mode the help never names

- **WHEN** a choices field offers a word its doc does not mention
- **THEN** the guard fails, listing the missing words

### Requirement: The paramConfig item is the one place a field's facts are read from

The Custom dialog, the preset titles, the type header, the bounds check and
the help SHALL each consume a field's meaning, range and label words from its
`paramConfig` item, and none SHALL keep a copy of its own.

#### Scenario: A field's minimum is changed

- **WHEN** a game changes the `bounds` of a width item
- **THEN** the refusal the Custom dialog shows and the range the help states
  both say the new minimum

### Requirement: A tiered game declares its difficulty field with difficultyItem

A tiered game SHALL declare its difficulty field with the engine's
`difficultyItem(tiers, field)` and SHALL NOT write the item itself, and the
tier accessors `tierOf(game, p)` and `withTier(game, p, tier)` SHALL be derived
from that item.

#### Scenario: A tiered game writes its own difficulty item

- **WHEN** a game's difficulty field is not labeled as the tier slot the
  engine's item fills
- **THEN** the guard fails, so the field is built by `difficultyItem` and the
  accessors read the one declaration

### Requirement: One describer labels every params set

A set of params SHALL be named for a player by one engine function,
`describeParams(game, p)`, composing the items' label words in the order
`[ruleset: ]size[ kind…][ tier][, tail…]`, the ruleset being the name of the
game's declared ruleset when it has them. The slot order SHALL be the same in
every game, and the words SHALL be each game's own. The preset menu's titles,
the type header of a board matching no preset, and every test reading a title
SHALL go through it.

#### Scenario: A tier renders as its declared name

- **WHEN** a label is composed for params at any tier of any tiered game
- **THEN** the text contains that tier's declared name

#### Scenario: The menu and the header name one board one way

- **WHEN** a player opens a preset, and later reaches the same params through
  the Custom dialog
- **THEN** the type header reads the same both times, because both are the one
  label

### Requirement: A preset leaf carries a label and a title

A preset leaf is its params, and its name is their label. A leaf of
`presetMenu(game)` SHALL carry that name as its `label`, and the menu's line
as its `title`. The two SHALL be the same except under a ruleset's heading,
where the title SHALL be the label without the ruleset's name. The type header
of a board dealt from a preset SHALL read the label.

#### Scenario: A line under a ruleset's heading

- **WHEN** a game's presets hold more than one ruleset
- **THEN** each line under a ruleset's heading reads as its label without that
  ruleset's name, and the header of a board dealt from it reads the whole label

#### Scenario: A menu of one ruleset

- **WHEN** every preset of a game with rulesets belongs to one of them
- **THEN** the menu has no headings and each line reads as its whole label

### Requirement: A preset keeps a declared title only for a name no field says

A leaf SHALL keep a declared title only for a name upstream gave it that no
field says (Guess's "Standard"), and that title SHALL then be its label and
its line. Such a name SHALL differ from the label its params compose, no two
presets of a game SHALL share a label, and no two lines under one heading
SHALL read the same.

#### Scenario: Two presets read the same

- **WHEN** two leaves of a game's preset menu get one label, or a named leaf's
  title is the label its params compose
- **THEN** the guard fails, naming the game and the title

### Requirement: The preset menu is a grid

A game's preset menu SHALL list its boards in the game's order, each at the
tiers it is offered at, and after them one board for each thing that is
neither a size nor a tier. The engine SHALL build every game's menu from the
boards the game names, so that no game writes its menu out by hand, and a
guard SHALL hold every registered game's menu to this shape, read off the
menu itself. A game whose params have a size SHALL offer at least three
boards.

#### Scenario: A game builds its menu from its boards

- **WHEN** a tiered game names three boards and no options
- **THEN** its menu is those three boards, each at every tier of its difficulty
  item, easiest first

### Requirement: A preset menu is short enough to choose from

A whole menu SHALL hold at most `MENU_LINES` (eighteen) lines, whatever its
sections, in every game. A section SHALL hold at most `MENU_SECTION_LINES`
(twelve) lines, except a section with one line for each choice of a kind of
board.

#### Scenario: A menu past twelve lines

- **WHEN** a game lists thirteen boards under one heading, and they are not one
  line for each kind of board
- **THEN** the guard fails, naming the game and the count

#### Scenario: A menu of many short sections

- **WHEN** a game's menu holds four sections of five lines each
- **THEN** the guard fails, naming the game

### Requirement: A board's tiers are one run of lines, and every tier is offered

The lines of one board SHALL be consecutive and run from its first tier to its
last with none left out of the tiers its ruleset's lines offer, since one
ruleset may offer tiers another does not. Every tier of a tiered game SHALL be
on the menu, unless every board of the menu refuses the tier, or the guard's
ledger gives the game's reason for leaving it off.

#### Scenario: A board with a tier missing from its run

- **WHEN** a board is offered at Easy, Normal and Hard and not at Tricky, and
  another board of its ruleset is offered at Tricky, or its Hard line stands
  apart from its other lines
- **THEN** the guard fails, naming the board and the tiers it is offered at

#### Scenario: A ruleset that offers fewer tiers

- **WHEN** a game's boards of one ruleset are offered at Easy and Unreasonable,
  and only another ruleset's at Normal
- **THEN** the guard passes

#### Scenario: A tier no line offers

- **WHEN** a tiered game's menu holds no board at one of its tiers, and some
  board of the menu would accept that tier
- **THEN** the guard fails unless its ledger names the game and the tier, and
  it fails for a ledger entry the menu does offer

### Requirement: A checkbox rule modifier has one line of the menu

A checkbox rule modifier SHALL apply on exactly one line of the menu.

#### Scenario: A modifier on several lines

- **WHEN** a game's menu holds two boards with one checkbox modifier applied,
  or none
- **THEN** the guard fails, naming the modifier by its words

### Requirement: A game declares its rulesets with rulesetItem

A game whose params choose between different puzzles on the same board SHALL
declare them with `rulesetItem(rulesets, field)` in its `paramConfig`
(`engine/game-id/ruleset.ts`), each ruleset a `name` and the `rule` that sets it apart.
The item SHALL be a `"choices"` field with the keyword `ruleset`, labeled
"Game mode" in every game, offering each ruleset by its name. No label slot
SHALL put a word in front of a params label: only a declared ruleset does.

#### Scenario: A game gains a ruleset

- **WHEN** a game adds an entry to the list it passes `rulesetItem`
- **THEN** the Custom dialog offers it, a params label holding it starts with
  its name, and its presets get a section of the Type menu

#### Scenario: A field asks to lead a label

- **WHEN** a `paramConfig` item declares the label slot `lead`
- **THEN** the typechecker refuses it

### Requirement: The preset menu gives each ruleset a section

From a game's ruleset declaration the engine SHALL build the name in front of
a params label and the sections of the preset menu. `presetMenu` SHALL place
the presets of each ruleset in a section of their own, titled with the
ruleset's name and ordered as declared, keeping each ruleset's presets in the
order the game wrote them. A game with rulesets SHALL list its presets flat,
and a menu whose presets all hold one ruleset SHALL stay flat.

#### Scenario: Presets of two rulesets are written interleaved

- **WHEN** a game's flat preset list alternates between two rulesets
- **THEN** its Type menu shows one section per ruleset, each holding only that
  ruleset's presets

#### Scenario: A ruleset game writes a section of its own

- **WHEN** a game with rulesets returns a preset menu containing a submenu
- **THEN** `presetMenu` throws

### Requirement: A game declares its rule modifiers with modifierItem

A params field that adds, removes or bounds one rule of the game, and that
holds together with the game's other such fields, SHALL be declared with
`modifierItem` in `paramConfig` (`engine/game-id/modifier.ts`): the words a params
label says for a board the rule applies to, the rule as a sentence, and, for a
checkbox, the value at which its rule applies. A choices modifier bounds its
rule at every value, and SHALL declare label words of its own.

#### Scenario: A rule is reworded

- **WHEN** a game changes a modifier's `rule`
- **THEN** the field's entry in the Parameters section and its line of the
  page's list of modifiers both say the new words

### Requirement: The engine builds a modifier's help entry and label words

From a modifier's declaration the engine SHALL build the field's entry in the
help's Parameters section, which for a checkbox SHALL state the value the rule
applies at, and a checkbox's label words, said exactly when the rule applies
and left out where the declaration gives them no slot because another field's
words already say them.

#### Scenario: A modifier's rule applies

- **WHEN** a params label is composed for a board at the value a checkbox
  modifier's rule applies
- **THEN** the label carries the modifier's words, and at the other value it
  does not

### Requirement: A ruleset declares what it offers of the other settings

A ruleset that does not take every value of another setting SHALL say so in
`Ruleset.only`, by the setting's keyword: the choices it offers of a choices
field, or the one value a checkbox has in it. Any other field that takes
values of another setting away SHALL say so the same way in its item's
`only`, by its own value; a modifier through `modifierItem`. A setting left
out SHALL be taken whole.

#### Scenario: A ruleset names one setting

- **WHEN** a ruleset's `only` names the difficulty field and no other
- **THEN** every other setting of the game is offered whole in that ruleset

### Requirement: A declaration of what a setting leaves throws when it cannot hold

An `only` declaration that names no other field of the game, names one of the
wrong kind, offers none of its choices, narrows a field that itself decides
others unless the declaration is a ruleset's, or leaves nothing of a field
between two deciding fields SHALL throw wherever the declaration is read.

#### Scenario: A declaration names a field the game does not have

- **WHEN** a ruleset's `only` names a keyword no item of the game's
  `paramConfig` has
- **THEN** reading the declaration throws

#### Scenario: A field other than the ruleset narrows a deciding field

- **WHEN** a checkbox's `only` names a field whose own `only` narrows another
- **THEN** reading the declaration throws

### Requirement: The engine refuses a deal that asks for what a deciding field does not leave

From an `only` declaration the engine SHALL build (`engine/game-id/only.ts`), and no
game SHALL write, the
refusal in `paramsError` of a params set about to deal a board that holds a
value the deciding field does not leave, naming the field by its dialog label,
what it must be, and the ruleset by name or the modifier by its label and
value. A board that arrives already written (a `:desc` game ID, a save) SHALL
NOT be held to it.

#### Scenario: A game ID asks a ruleset for what it does not offer

- **WHEN** a `#seed` game ID names a ruleset and a tier that ruleset's `only`
  leaves out
- **THEN** it is refused with a sentence naming the field, the tiers it may be,
  and the ruleset

### Requirement: The engine refuses a submitted form that holds what a deciding field does not leave

The engine SHALL refuse a submission of the Custom dialog's values that holds
what a deciding field does not leave, with the same sentence as the params
refusal, whether or not the game's params can hold the pair.

#### Scenario: A pair the game's params cannot hold

- **WHEN** a form is submitted with a ruleset and a value its `only` leaves
  out, in a game that stores both fields in one param
- **THEN** the submission is refused with the sentence a deal at that pair
  would be refused with

### Requirement: The Custom dialog offers only what the deciding fields leave

From an `only` declaration the engine SHALL build, and no game SHALL write,
what the Custom dialog offers: while a deciding value is chosen, a choice it
does not leave and a checkbox it fixes SHALL be disabled, a choices field left
one choice SHALL be disabled whole, and each SHALL show a value it is offered.
A field two deciding fields narrow SHALL offer what both leave, and one the
ruleset narrows SHALL decide at the value it is shown.

#### Scenario: A ruleset is chosen that fixes a setting the player had changed

- **WHEN** the player ticks a checkbox, then chooses a ruleset whose `only`
  holds that checkbox off, and presses OK
- **THEN** the checkbox is shown disabled and unticked, and the board is dealt
  with no refusal

#### Scenario: A ruleset fixes off a checkbox that narrows a third field

- **WHEN** a checkbox that takes Easy away is ticked, and the player chooses
  a ruleset whose `only` holds it off
- **THEN** Easy is offered again

### Requirement: A narrowed field keeps the value the player set

While a deciding value narrows a field, the Custom form SHALL submit the field
at the value it shows, and SHALL keep the value the player set, so that
leaving the deciding value returns to it.

#### Scenario: The player goes back to the first ruleset

- **WHEN** the player, having chosen a ruleset that holds a ticked checkbox
  off, chooses the first ruleset again before pressing OK
- **THEN** the checkbox is enabled and ticked as they left it

#### Scenario: A checkbox modifier takes the chosen tier away

- **WHEN** the player changes a checkbox to the value at which its modifier's
  `only` leaves out the tier that is chosen
- **THEN** that tier is disabled and the difficulty shows the nearest tier
  left, and changing the checkbox back returns the tier the player chose

#### Scenario: A form stops moving a narrowed field

- **WHEN** the function that moves a form's values to what is offered leaves a
  choice where the player put it, or ignores a deciding field that is a
  checkbox
- **THEN** the guard fails for every game that declares an `only` of that kind

### Requirement: A narrowed field's help entry says what is left of it

From an `only` declaration the engine SHALL build, and no game SHALL write, a
sentence in the narrowed field's entry of the help's Parameters section.

#### Scenario: A ruleset offers some tiers

- **WHEN** a ruleset's `only` leaves some of the difficulty field's tiers
- **THEN** the difficulty field's entry in the Parameters section says which
  tiers that ruleset offers

### Requirement: A limit on a typed number stays in validateParams

A limit on a typed number that depends on another field (a size a tier needs)
SHALL NOT be declared with `only` and SHALL stay in the game's
`validateParams`: a text field cannot show it before OK is pressed, so there is
no second copy for a declaration to remove.

#### Scenario: A ruleset allows a smaller area

- **WHEN** one ruleset of a game allows a smaller board area than another
- **THEN** the game's `validateParams` refuses the larger area in that ruleset,
  and the Custom dialog disables nothing for it

### Requirement: A game ID that will not load says why in the collection's words

The engine's verdict on a description (`validateDesc(game, p, desc)`, derived
from the game's own parse) SHALL be a description error made by the engine's
description-error module: a kind, or a sentence about the puzzle's own rules
passed through the module's named escape. Its type SHALL admit no other
string.

#### Scenario: A truncated ID says it may have been cut off

- **WHEN** a player enters a game ID whose description ends early, in any game
- **THEN** the dialog says the ID is too short for its board and may have been
  cut off when it was copied

### Requirement: A description error kind says what went wrong for the player

A description error kind SHALL be one of: too short, too long, a number out of
range, a value repeated, clues that contradict each other, a layout this
puzzle's IDs do not have, none or several of a thing a board has exactly one
of, or a character that cannot appear, naming the character where the parser
has it.

#### Scenario: A bad character is named

- **WHEN** a description contains a character its game never writes
- **THEN** the message names that character

### Requirement: A game's own description sentence belongs to one game

A sentence passed through the description-error module's escape SHALL be used
by one game only, since a reason two games give is a situation the collection
has and SHALL be a kind. It SHALL NOT repeat a kind's words, and it SHALL be
one sentence about "this game ID". A guard SHALL assert these by reading every
call of the escape by its shape, in the games and the engine alike.

#### Scenario: A reason two games share becomes a kind

- **WHEN** two games pass the same sentence to the escape
- **THEN** the guard fails, naming the sentence and both games

### Requirement: A game reads its description once

Every game SHALL read its description with one parser returning a `DescParse`
(`engine/contract/desc-error.ts`), and `newState` SHALL build from that parse's value
through `descValue`. A check that needs the parsed board (a count, a region, a
rule of the puzzle's own) SHALL run inside that parse. A parser SHALL accept
what the game's own encoder writes, and SHALL refuse what the grammar has no
place for and SHALL NOT skip it.

#### Scenario: A description the generator wrote

- **WHEN** a game's own generator writes a description for any preset the
  near-miss test reaches
- **THEN** the description loads

### Requirement: The engine derives a description's verdict from newState

A game SHALL declare no validator: the engine SHALL derive the verdict from
`newState` itself (`loadDesc`), taking the refusal `descValue` raises for a
failed parse as the verdict and letting any other throw propagate as a bug, so
the verdict and the board are one reading. The midend SHALL build state 0 from
the same load that judged a pasted or saved description.

#### Scenario: A save whose board no longer loads

- **WHEN** a player restores a save whose description the game's parser now
  refuses
- **THEN** the save is refused with the parse's reason, and nothing throws

### Requirement: The engine provides a cursor over a description

The engine SHALL provide a cursor over a description
(`engine/game-id/desc-reader.ts`) whose reads fail with the collection's `DescError`
kinds: a character or number missing because the description ended is too
short, one with another character in its place names that character, a number
outside the bounds its caller states is out of range, and text after the board
is too long. The cursor SHALL offer no way to read a number without bounds.

#### Scenario: A description that ends early

- **WHEN** a description ends where the cursor expected a separator or a
  number
- **THEN** the parse fails as too short, never as a bad character or as
  malformed

#### Scenario: A number too large for its board

- **WHEN** a description gives a number larger than its caller's bound,
  however many digits it has
- **THEN** the parse fails as out of range, and no value a typed array would
  wrap is stored

### Requirement: A pasted game ID is refused or opened, never thrown

Every game SHALL answer a description a player enters with a refusal or a
board that builds and draws; neither loading the description nor the first
`redraw` SHALL throw. A cross-game test SHALL hold this over two populations:
descriptions no generator writes, and near misses made by breaking each game's
real descriptions with one edit (truncated, a character dropped, doubled, or
replaced by a neighbor).

#### Scenario: A parse that accepts what its board cannot hold

- **WHEN** a game's parse accepts a near miss and its `newState` or first
  `redraw` then throws
- **THEN** the test fails, naming the game ID that threw

#### Scenario: Garbage is refused, not thrown

- **WHEN** any game is given an empty string, punctuation, or an overlong run
  of one character as its description
- **THEN** nothing throws, and the game refuses at least one of them

### Requirement: A board with a mistake check loads only with exactly one answer

The engine SHALL refuse a description, whoever wrote it, when the game
implements `findMistakes` and its own `solve`, asked about the board it
builds, proves more than one solution (`DESC_NOT_UNIQUE`) or none
(`DESC_CONTRADICTORY`, or `DESC_NO_SOLUTION` with no difficulty contract).
The verdict
SHALL be part of `loadDesc`, so a pasted game ID, a shared link and a save are
judged alike. A solver that gives up without proving either SHALL leave this
verdict passing.

#### Scenario: A game ID with two answers

- **WHEN** a player opens a Black Box game ID whose lasers allow two layouts
- **THEN** it is refused with `DESC_NOT_UNIQUE`, and nothing throws

#### Scenario: A game with marks and no clues

- **WHEN** a game ID holds two paths that face each other, in a game with no
  difficulty contract whose player marks paths
- **THEN** it is refused with `DESC_NO_SOLUTION`, which speaks of no clues

#### Scenario: A game ID upstream's generator wrote

- **WHEN** a desc in `src/guards/__fixtures__/upstream-descs.json` is loaded
  under the params string it is listed under
- **THEN** it loads

### Requirement: A board loads only if the game's own solver solves it

The engine SHALL refuse to load a description, whoever wrote it, when the
game's own solver does not solve its board, and the verdict SHALL be part of
`loadDesc`. For a game with a difficulty contract, the board SHALL load exactly
when the contract's solver solves it at some cap, whatever tier its params
state; a tier named Unreasonable is a cap like any other. Where a save carries
a private description, the midend SHALL ask the public one.

#### Scenario: A board harder than its ID says

- **WHEN** a board that solves only at a tiered game's third cap is loaded
  under params stating its first tier
- **THEN** it loads

### Requirement: A board no cap solves is refused in the words its game's tiers allow

A board of a game with a difficulty contract that no cap solves SHALL be
refused with `DESC_NO_SINGLE_ANSWER` in a game that has a tier named
Unreasonable, and with `DESC_NOT_DEDUCIBLE` in a game that has none.

#### Scenario: A board no tier solves

- **WHEN** a Pearl game ID names a board neither tier's rules finish
- **THEN** it is refused with `DESC_NOT_DEDUCIBLE` under either tier's params,
  and nothing throws

#### Scenario: A board with several solutions under an Unreasonable ID

- **WHEN** the board upstream's Dominosa dealt at its Ambiguous tier is loaded
  under params stating Unreasonable
- **THEN** it is refused with `DESC_NO_SINGLE_ANSWER`

### Requirement: Encoded params are byte-stable, and the guard is derived

A game's params encoding appears inside every shared game ID, so it SHALL be
held byte-stable by an assertion rather than by policy alone, and the corpus
that assertion runs over SHALL be derived from each game's own declarations
rather than authored. The corpus SHALL carry a vacuity guard on both the
number of games and the number of cases.

#### Scenario: A changed encoding is reported before it ships

- **WHEN** a change alters the string any game encodes for reachable params
- **THEN** the byte-stability snapshot fails, naming the game and the case

#### Scenario: The guard cannot pass over an empty corpus

- **WHEN** the registry is unpopulated, or a game contributes no cases
- **THEN** the vacuity guard fails rather than every downstream assertion
  passing over nothing

### Requirement: Encode and decode are mutual inverses over the corpus

Encode and decode SHALL be mutual inverses for every case in the corpus,
compared through the encoded string, and for the params the menu offers
(the default, every preset and every tier) the decoded record SHALL equal
the one encoded. This SHALL be asserted as a property and not a fixture, for
every registered game with no exemption roster: it survives a preset being
added and cannot be re-baselined.

#### Scenario: A codec that stops being invertible is reported

- **WHEN** a decoder stops recovering a field its encoder writes
- **THEN** the mutual-inverse assertion fails for that game, independently of
  the snapshot

#### Scenario: A preset that its own game ID does not reproduce is reported

- **WHEN** a preset carries a value in a field the codec does not write, and
  the decoder's default for that field differs
- **THEN** the menu's round-trip assertion fails for that game and preset

### Requirement: The recorded params encodings do not move

The recorded encodings SHALL NOT move, held as a per-game snapshot.
Re-baselining the snapshot is a compatibility decision that SHALL go to the
owner beforehand with the cost stated, and SHALL NOT be applied as a
formatting fix with `vitest -u`.

#### Scenario: A change would move a recorded encoding

- **WHEN** a change makes a game encode a recorded case as a different string
- **THEN** the snapshot is not re-baselined until the owner has agreed to the
  break with its cost stated

### Requirement: A preset title that names a difficulty names its own tier

A preset title that uses one of the collection's difficulty words SHALL use the
word for that preset's own tier, and SHALL derive it from the game's tier list
rather than restate it. A title that names no difficulty is permitted.

#### Scenario: A preset named for something else

- **WHEN** a preset's title names a symbol range or a mode and no difficulty,
  as Salad's and Solo's Killer preset do
- **THEN** it passes, with no exemption list

### Requirement: An untiered game says whether deduction finishes a board

Every game without a difficulty contract SHALL implement `finishesByDeduction`,
and `registerGame` SHALL throw for one that does not. A description of such a
game SHALL load exactly when `finishesByDeduction` answers yes for the board's
opening state, and SHALL otherwise be refused with `DESC_NOT_DEDUCIBLE`.

#### Scenario: An untiered game's board that needs a guess

- **WHEN** a Mines game ID names a layout and first click from which the
  numbers do not determine every square
- **THEN** it is refused with `DESC_NOT_DEDUCIBLE`, as is a save of that board

#### Scenario: A board with no clues

- **WHEN** the Palisade game ID `5x5n5:a`, a board with no clues, is opened
- **THEN** it is refused with `DESC_NOT_DEDUCIBLE`, and no hint is asked of it

#### Scenario: A game that does not answer

- **WHEN** a game with no difficulty contract and no `finishesByDeduction` is
  registered
- **THEN** `registerGame` throws, naming the game

### Requirement: A tiered game does not answer a second time

A game with a difficulty contract SHALL NOT implement `finishesByDeduction`,
and `registerGame` SHALL throw for one that does: its boards are held to its
tiers, and nothing would read the second answer.

#### Scenario: A tiered game with both

- **WHEN** a game with a difficulty contract and a `finishesByDeduction` is
  registered
- **THEN** `registerGame` throws, naming the game

### Requirement: An untiered game's answer is held to what the game is

A guard SHALL hold `nothingToDeduce` to the game's own code: the untiered games
that answer it SHALL be exactly those whose code cannot end a hint with the
deduction-exhausted refusal, itself or through an engine helper that returns
it. For every untiered game that answers otherwise, the guard SHALL hold one
description the game reads and refuses with `DESC_NOT_DEDUCIBLE`.

#### Scenario: A deductive game answers that it deduces nothing

- **WHEN** an untiered game whose hint can return the deduction-exhausted
  refusal declares `nothingToDeduce`
- **THEN** the guard fails, naming the game

#### Scenario: A test of a game's own that always says yes

- **WHEN** an untiered game's `finishesByDeduction` answers yes for the
  description the guard holds for it
- **THEN** the guard fails, naming the game and the description

### Requirement: A board its game proves has no solution does not load

The engine SHALL refuse to load a description, whoever wrote it, when the
game's `hasNoSolution` holds for the board it builds. The refusal SHALL be
`DESC_NO_SOLUTION`, and SHALL be part of `loadDesc`, so a pasted game ID, a
shared link and a save are judged alike. The engine SHALL NOT ask the `solve`
of a game without `findMistakes` when a board loads.

#### Scenario: A Flip board no presses light

- **WHEN** a player opens a Flip game ID whose presses cannot put out every
  light
- **THEN** it is refused with `DESC_NO_SOLUTION`, and nothing throws

#### Scenario: A sliding puzzle with two tiles swapped

- **WHEN** a player opens a Fifteen game ID that is the finished board with
  two tiles swapped
- **THEN** it is refused with `DESC_NO_SOLUTION`

#### Scenario: A game whose only proof is a search

- **WHEN** a Slide game ID with a block moved so that no slides finish it is
  opened
- **THEN** it loads, and its solver is not run

#### Scenario: A search game's quick loss

- **WHEN** a Pegs game ID with two pegs that can never meet is opened
- **THEN** it is refused with `DESC_NO_SOLUTION`, and its search is not run

### Requirement: A game with no mistake check is held to a board with no solution

`hasNoSolution` SHALL be a proof whose cost does not depend on the board,
since it is asked of every board opened. `registerGame` SHALL refuse it on a
game with `findMistakes`. Every registered game without `findMistakes` SHALL
be held by a test to a board with no solution: one that is refused, where the
game has `hasNoSolution`, and one that loads, where it has not.

#### Scenario: A new game with no mistake check

- **WHEN** a game is registered without `findMistakes`
- **THEN** the test fails until a board of its own with no solution is pinned

#### Scenario: A game gains a proof

- **WHEN** a game whose pinned board loads is given `hasNoSolution`
- **THEN** the test fails until that board is moved to the refused ones

### Requirement: The engine provides the answer of a game that deduces nothing

The engine SHALL provide `nothingToDeduce`, which says yes to every board,
for an untiered game whose board is moved, searched or guessed.

#### Scenario: A sliding puzzle

- **WHEN** a Fifteen game ID names any arrangement its parser reads
- **THEN** `finishesByDeduction` answers yes, and the board loads

### Requirement: The engine walks a game's hint to the end of a board

The engine SHALL provide `hintFinishes`: yes exactly when the game's `hint`,
followed from the given state a whole plan at a time, ends on a solved board,
and no where the hint refuses first. It SHALL throw for a game with no hint.

#### Scenario: A hint that finishes, and one that stops short

- **WHEN** `hintFinishes` is asked of a game whose hint plans a step at a time
  up to the solved board, and of one whose hint refuses a step before it
- **THEN** it answers yes for the first and no for the second

### Requirement: A deductive game has tiers

Every game whose hint can end in the deduction-exhausted refusal SHALL declare
a difficulty contract, with Mines the one exception: its answer is hidden, so
no search proves a board its deductions do not finish has one. The untiered
games SHALL otherwise be those that answer `nothingToDeduce`.

#### Scenario: The untiered games

- **WHEN** the registered games without a difficulty contract are listed, and
  those that do not answer `nothingToDeduce` are taken from them
- **THEN** Mines is the one game left

### Requirement: A proof that names its cause refuses the hint

`hasNoSolution` SHALL answer for any position of the game, and MAY answer with
a marked dead end naming what proves it. Where it does, the midend SHALL
refuse a hint and a check with that dead end and SHALL NOT ask the game's
`hint`. A bare yes SHALL leave the hint to the game.

#### Scenario: A peg jumped out of reach

- **WHEN** a Pegs player jumps a peg to where no jump can ever involve it, and
  asks for a hint
- **THEN** the hint says the outlined peg is cut off, the peg is outlined, and
  the game's `hint` was not called

#### Scenario: A proof with nothing to outline

- **WHEN** a Flood player has made a fill after which the limit cannot be met,
  and asks for a hint
- **THEN** the game's `hint` is asked, and names a fill

### Requirement: A grid too large for a game is refused in one sentence

The engine SHALL hold every board to one area, `MAX_BOARD_AREA`, a 100×100
board: `paramsError` SHALL refuse a larger `area` its width declares, dealt or
loaded, before `validateParams`, as "Width times height must be at most
10000.", and the help SHALL state it. A game whose logic needs less SHALL
declare a smaller `area` (`maxArea`), saying why. Only a board that is no
product of two fields, as Cube's triangles, SHALL be held in `validateParams`.

#### Scenario: The same largest board in two games

- **WHEN** Net and Mines are each asked for a 100×100 and a 101×100 board
- **THEN** both admit the first and refuse the second with "Width times height
  must be at most 10000."

#### Scenario: Two games with different ceilings

- **WHEN** Net is asked for a 101×100 board and Ascent, whose typed numbers
  stop at three digits, for a 40×25 one
- **THEN** Net refuses with "Width times height must be at most 10000." and
  Ascent with "Width times height must be at most 999."

#### Scenario: A ceiling a player meets

- **WHEN** Slide, whose solver exhausts the heap past 48 squares, is asked for
  a 9×6 board
- **THEN** it refuses with "Width times height must be at most 48.", from the
  `area` its width declares

#### Scenario: A board's sides under other names

- **WHEN** a game's two sides are not width and height, as Guess's pegs per
  guess and guesses are
- **THEN** the first field declares `area` naming the second, and the sentence
  names both: "Pegs per guess times guesses must be at most 10000."

#### Scenario: A game sized by one number

- **WHEN** a game's board is sized by one number, as Salad's order and
  Dominosa's highest number are
- **THEN** that field's `bounds` hold a `max` derived from `MAX_BOARD_AREA`,
  so its largest board is no larger than any other game's

### Requirement: A board already won finishes by deduction

An untiered game's `finishesByDeduction` SHALL answer yes for a solved board.
A guard SHALL ask it of a dealt board played to its end by the game's hint, in
every untiered game that does not answer `nothingToDeduce`.

#### Scenario: A hint with no step left to give

- **WHEN** an untiered game's own test reads its hint's refusal on a solved
  board as deduction run out
- **THEN** the guard fails, naming the game

#### Scenario: A board the first move wins

- **WHEN** a Mines board is won by its first click, and its game ID is opened
  or its save restored
- **THEN** the board opens, finished

### Requirement: A params string is read whole or refused

Every game's `decodeParams` SHALL read every character of a params string or
refuse the string. A letter after a tag that the tag does not list, a tag
with nothing after it, and any character no piece of the game's grammar reads
where it stands SHALL each be refused, and none SHALL be read as a default or
passed over. A piece left out SHALL NOT be refused: a declared codec leaves a
tagged field as `defaultParams` has it, or as a `whenAbsent` sets it.

#### Scenario: A difficulty letter the game does not have

- **WHEN** `8x8dq` is decoded by a game whose tiers are `e` and `t`
- **THEN** it is refused, and no board at the default tier opens

#### Scenario: A tag with nothing after it

- **WHEN** `8x8d` is decoded by a game with a tagged difficulty
- **THEN** it is refused

#### Scenario: A letter out of the order the grammar reads

- **WHEN** a game that reads `u` before its difficulty decodes `8x8deu`
- **THEN** it is refused, where `8x8ude` is read

#### Scenario: A piece left out

- **WHEN** `8x8` is decoded by a game whose difficulty is a `choice` segment
- **THEN** it is read, at the tier of the game's `defaultParams`: the segment
  names no tier of its own, and a game on `searchTierSegment` is held to Easy
  there by `engine-difficulty`, "A game that searches has a tier for each
  deduction and Unreasonable above them"

#### Scenario: A region size left out

- **WHEN** `9` is decoded by a game whose region size is a `num` with a
  `whenAbsent` that takes the width
- **THEN** the board is 9 by 9 in regions of 9, whatever `defaultParams` holds

#### Scenario: A bare flag letter left out

- **WHEN** a string without the letter of a `flag` segment is decoded
- **THEN** the field is set to the opposite of what the letter means, whatever
  `defaultParams` holds, since a bare letter has no other way to say so

### Requirement: A bare flag letter left out is read as the opposite of its meaning

A `flag` segment SHALL write its letter where the field holds what the letter
means, and nothing otherwise; one declared for the full form only SHALL write
nothing in the short form. Decoding SHALL set the field to that meaning where
the letter stands next, and to its opposite where it does not, whatever
`defaultParams` holds and whichever form was written. Which value the letter
means is the game's to declare, and is on where it declares none.

#### Scenario: A letter that means off

- **WHEN** a game declares `D` to mean that diagonal touching is not allowed,
  and decodes `5x5n5`
- **THEN** the board allows diagonal touching, and `5x5n5D` does not

#### Scenario: A flag written in the full form only

- **WHEN** a flag declared for the full form only holds its letter's meaning,
  and the params are written in the short form and decoded again
- **THEN** the short form has no letter, and the field decodes as the
  opposite, whatever `defaultParams` holds

### Requirement: The engine makes the one refusal of a params string

The refusal SHALL be the engine's, thrown as `UnreadableParams` by
`unreadParams` in `engine/game-id/params.ts`, and a game SHALL refuse through it,
through `paramsLetter` for a tag's letter and through `endParams` for a
remainder, and SHALL NOT word its own. Its message SHALL be one sentence that
quotes the params string, and the character where there is one, and the midend
SHALL show it as it comes for a game ID and for `setParams`.

#### Scenario: The sentence a player reads

- **WHEN** a player enters the game ID `8x8dq:…` in a game with no `q` tier
- **THEN** the dialog says `The parameters 8x8dq have a "q" where this puzzle
  reads none.`

#### Scenario: A string that ends at a tag

- **WHEN** a player enters a game ID whose params are `8x8d`
- **THEN** the dialog says `The parameters 8x8d stop where this puzzle reads
  another character.`

### Requirement: A letter upstream writes is read by name

A letter upstream's `encode_params` writes for a setting this app has no field
for SHALL be read by name, change nothing and never be written, so that a game
ID upstream wrote opens: `unusedLetter` in a declared codec, an arm of its own
in a hand-written one. A float SHALL be read by `parseLeadingFloat`, exponent
included, since `%g` writes `1e-05`.

#### Scenario: A board upstream dealt unchecked

- **WHEN** Pearl decodes `6x6den`, whose `n` asks upstream for an unchecked
  board
- **THEN** it is read as a 6×6 Easy board, and encoded back as `6x6de`

#### Scenario: A probability below 1e-4

- **WHEN** Net decodes `5x5b1e-05`
- **THEN** the barrier probability is 0.00001, not 1

### Requirement: A guard holds every game to reading its params whole

A cross-game test SHALL take each registered game's own encodings from the
derived params corpus and SHALL assert that a character no game's grammar
reads, appended, inserted at every index and written over every character, is
refused with the engine's refusal. It SHALL fail a game with too few
encodings to try. A recorded set of strings upstream's encoder writes SHALL
be read, and SHALL be recorded for exactly the games whose catalog
`collection` is not `own`.

#### Scenario: A decoder that skips what it does not know

- **WHEN** a game's decoder passes over a character it has no arm for
- **THEN** the guard fails, naming the game and the strings it read

#### Scenario: A game with no upstream strings recorded

- **WHEN** a game whose collection is upstream's has no recorded upstream
  strings
- **THEN** the guard fails, naming the game

#### Scenario: A game written for this collection

- **WHEN** a game's collection is `own`
- **THEN** it has no recorded upstream strings, and one recorded for it fails
  the guard

### Requirement: A game that takes rectangles offers them on its menu

Where a game accepts a board whose width and height differ, at least half of the distinct board sizes on its preset menu, rounded down, SHALL be rectangles. A rectangle on the menu SHALL be at least as tall as it is wide where the game's rules do not care which way it stands.

#### Scenario: A menu of squares in a game that takes rectangles is refused

- **WHEN** a game whose rules accept a 7x9 board offers only 5x5, 7x7 and 9x9
- **THEN** the preset menu's shape check fails, naming the game

#### Scenario: A game that needs a square is not asked

- **WHEN** a game's rules refuse every board whose width and height differ
- **THEN** its menu of squares passes

### Requirement: A variation is a ruleset or a modifier by what it does

A field whose value only adds a rule, a clue or a unit SHALL be a modifier, and one whose value replaces a part of the game SHALL be a ruleset; a field that changes only what is dealt SHALL be neither. An added rule only removes answers, so every technique sound without it stays sound. Where a description states a variation, the gate SHALL refuse a field that declares the other word.

#### Scenario: A description's variation and its field disagree

- **WHEN** a description's variation replaces a block, and the game declares
  the field it names with `modifierItem`
- **THEN** `src/guards/variations.test.ts` fails, naming the description and the
  variation

#### Scenario: A field changes only the deal

- **WHEN** a field hides what a board would otherwise give, as Group's
  identity
- **THEN** it is an ordinary field, with no modifier words in the help's list
  of rules
