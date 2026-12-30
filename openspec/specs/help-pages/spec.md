# help-pages Specification

## Purpose

The help the app serves: where its pages live, the one skeleton a game's page
follows and what is generated into it from the game, how a page names a
control, a choice or a hint mark, and what the site-level pages owe a player
about the features this fork adds. `src/guards/help-coverage.test.ts` holds most of
these, and how to write a page is `docs/help-pages.md`.

## Requirements

### Requirement: No served page documents a platform this app is not

No page the app serves SHALL document a platform this app is not: menus, file
dialogs, printing or command-line options that belong to upstream's desktop
builds.

#### Scenario: A served page does not describe a different platform

- **WHEN** a help page describes how to save, print, or configure the game
- **THEN** it describes what this app does
- **AND** it does not document menus, file dialogs, printing or command-line
  options that belong to upstream's desktop builds

### Requirement: Every cataloged puzzle has a help page, and every page a cataloged game

Every cataloged `puzzleId` SHALL have a help page, and every help page SHALL
name a cataloged game. Both directions SHALL be asserted automatically.

#### Scenario: Every cataloged puzzle has a help page

- **WHEN** the help coverage is checked
- **THEN** every `puzzleId` in the catalog has a description at
  `src/games/<puzzleId>/<puzzleId>.description.yaml` that carries `help`
- **AND** every description that carries `help` names a cataloged game and
  sits at that game's path
- **AND** both directions are asserted, so a page orphaned by a rename is caught
  as well as a game with no page

### Requirement: Adopting or relocating a help page changes no words, attribution or URL

Relocating or adopting a help page SHALL change neither its content nor its
attribution, and SHALL NOT change the URL any page is served at. Words adopted
from upstream keep their words; who may fix them afterwards is a licensing
question, which the notices under `licenses/` and `LICENSE.md` discharge.

#### Scenario: Adoption changes no URL and no words

- **WHEN** a help page is moved into a game's description
- **THEN** it is served at the same URL as before
- **AND** its words and the project's attribution are unchanged

### Requirement: A help source directory does not shadow a served URL directory

A help source directory SHALL NOT shadow a URL directory the build emits pages
into. A game's page renders to the top level, `/help/<puzzleId>.html`, from
wherever its description is.

#### Scenario: A help source directory does not shadow a served URL directory

- **WHEN** a help source is placed under `help/`
- **THEN** its directory name does not collide with a URL subdirectory the build
  emits pages into
- **AND** the production build succeeds

### Requirement: A game's help page introduces the puzzle, not its implementation

A per-puzzle help page SHALL introduce the puzzle: its rules, its provenance,
its controls and its parameters. It SHALL NOT carry development status,
known-issue lists or roadmap notes: a player is not the audience for a
statement about the implementation, and such a statement goes stale silently
once the issue is addressed.

#### Scenario: A game has a known shortfall

- **WHEN** a game's implementation has an open issue or unfinished work
- **THEN** its help page says nothing of it

### Requirement: The site-level help documents the features this fork adds

The help pages the app serves SHALL describe the features this fork adds beyond
upstream that a player can invoke from the app's own controls: at minimum the
explained hint, including its stepper and continuous modes, mistake checking,
the one-slot save the mistake check gates, and the controls that have no
keyboard equivalent a touch player can reach. A feature the app ships a control
for SHALL NOT be undiscoverable from the help.

#### Scenario: A player can find out what the Hint button does

- **WHEN** the help is searched for the hint feature
- **THEN** a section describes it, distinguishes it from a move-reveal, and
  covers both the step-at-a-time and the continuous modes

### Requirement: The help names a control the way the app names it

The help SHALL name a control the way the app names it, and SHALL NOT send a
player to a surface the app no longer has: such a page reads as maintained and
fails on its first step.

#### Scenario: The chrome is rebuilt and the help still names its controls

- **WHEN** a command moves to a different surface, or a surface is removed
- **THEN** every help page that directed a player to the old surface is
  corrected in the same change

#### Scenario: One word does not name two features

- **WHEN** the app and the help both use a term for a saved position
- **THEN** the term refers to one feature, or the difference is made in the app's
  own wording rather than explained away in the help

### Requirement: The help says why the hint differs, and when it refuses

The hint's description SHALL say what distinguishes it from upstream's: that it
explains why a move is forced rather than only revealing the move. It SHALL
state that a hint requested on a board that contradicts its own clues refuses
and surfaces the offending squares instead of deducing onward from a wrong
position.

#### Scenario: A refused hint is explained before the player meets one

- **WHEN** the help describes the hint
- **THEN** it states that a board contradicting its clues gets a refusal with
  the offending squares highlighted, rather than a deduction
- **AND** it distinguishes that refusal from the one that means deduction has
  run out, which the player otherwise cannot tell apart

### Requirement: A cross-game hint mark is explained once, by its shape

Where a hint mark carries a meaning that is the same in every game, the help
SHALL state that meaning once, so a player learns it once rather than per
puzzle. That statement SHALL lead with the mark's shape, what is ringed, what
is outlined and what is struck, and treat color as a secondary cue, because
shape is what the games are held to and what survives for a colorblind
player.

#### Scenario: A cross-game hint mark is explained once, by its shape

- **WHEN** a hint mark means the same thing in every game that draws it
- **THEN** the site-level help states that meaning, rather than each puzzle's
  page restating it or no page stating it
- **AND** it identifies the mark by shape first, with color as a secondary cue

### Requirement: The help describes a feature's rule, never its rollout

The help pages SHALL describe a feature, never the state of its rollout.
Where a control is present for some puzzles and not others, the help SHALL
state the property that governs it and SHALL NOT hand-maintain a list of the
puzzles. A named population SHALL appear only where a test derives it from the
declaration that defines it, so that it cannot rot unnoticed.

#### Scenario: A partly-implemented feature is described by its rule

- **WHEN** the help describes a feature that only some puzzles offer
- **THEN** it states the property that decides which puzzles offer it
- **AND** it names none of them, unless a test derives the names from the
  declaration that defines the population

### Requirement: Help coverage is asserted from the app, and fails closed

Coverage of the fork's features by the help SHALL be asserted automatically,
from the app rather than from a hand-maintained list, and the assertion SHALL
be shown to fail before it is relied upon. It SHALL be fail-closed with respect
to new capabilities: a capability added to the `Game` contract with no
classification SHALL fail the check rather than pass by omission.

#### Scenario: A newly shipped feature control cannot go undocumented

- **WHEN** the app gains a control for a feature the help has no section for
- **THEN** the help-coverage check fails
- **AND** it fails for a capability that is merely absent from the check's own
  list, not only for one whose section was deleted

#### Scenario: A named tier promises something the help has explained

- **WHEN** a game declares a difficulty tier whose name tells the player that
  deduction alone may not finish the board
- **THEN** the help has a section stating what that name promises

### Requirement: A glyph a help page names resolves to a real icon rule

A glyph a help page names SHALL resolve to a real icon rule. An unresolved
glyph renders as empty space with no error at build time or run time, so the
reference SHALL be checked against the stylesheet that defines it rather than
assumed.

#### Scenario: A help glyph names an icon that exists

- **WHEN** a help page references an icon
- **THEN** a rule defining that icon exists in the help stylesheet
- **AND** the reference is checked, because an unresolved one fails silently

### Requirement: The sections a page owes are derived from the game

Which sections a page owes SHALL be derived from the game, never from a list:
the `hint()` declaration decides the Hints section, and `paramConfig` decides
what the parameters section names.

#### Scenario: A hinted game has no Hints section, or a hintless one has one

- **WHEN** a game declares `hint()` and its description has no `hints`, or
  declares none and its description has one
- **THEN** the help-coverage guard fails, naming the game

### Requirement: A game's Hints section teaches its hint marks

A game's `## Hints` section SHALL say what the hint's marks mean in that game,
which of them are the player's own notation and how the player makes them, and
the words the hint's sentences use for its marks. The guard checks presence,
not content: a heading proves a section exists and nothing about what it
teaches. What a section says SHALL agree with the game's hint as it narrates
and draws, and whoever writes or changes either holds it to that.

#### Scenario: A hint's marks change

- **WHEN** a change alters what a game's hint draws or the words it uses for a mark
- **THEN** the same change updates that game's `## Hints` section

### Requirement: A help page names a field's choice through a placeholder

Where a game's help page names a choice of one of its `"choices"` fields, it
SHALL write `{{choice:<kw>:<index>}}`, the field's keyword and the choice's
zero-based index, and the help build SHALL replace it with that choice's name
from the game's `paramConfig`. A placeholder that names no choices field of the
game, or an index the field does not have, SHALL fail the build, naming the
page.

#### Scenario: A mode is renamed

- **WHEN** a game changes a name in a field's `choices`
- **THEN** the Custom dialog, the params label, the menu section and every
  sentence of its help page that names the choice change with it, with no edit
  to the page

#### Scenario: A placeholder names no choice

- **WHEN** a page writes `{{choice:mode:2}}` and the field has two choices
- **THEN** the help-coverage guard fails and the help build refuses the page

### Requirement: A help page does not type a choice's name

A page SHALL NOT type the name of a choice out. The help-coverage guard scans
each page for every choice name of the game as a whole, case-matched word.
Three kinds of name are outside the scan: the game's own name, which a page
says as the game far more often than as a mode; the difficulty tiers, which are
ordinary words explained once for every game; and a name with no letter in it.

#### Scenario: A page types a choice's name

- **WHEN** a game page spells out the name of a choice the game offers
- **THEN** the help-coverage guard fails, naming the page and the placeholder to
  write

### Requirement: A game page's list of rulesets is generated

The help page of a game that declares rulesets SHALL write `{{rulesets}}` once,
in the unheaded rules at its top, and the help build SHALL replace it with a
list generated from the declaration: one line for each ruleset, its name and
its `rule`. A declaring game's page without the placeholder, and any other
game's page with one, SHALL fail the build, and the help-coverage guard SHALL
say so first.

#### Scenario: A ruleset's rule is reworded

- **WHEN** a game changes a ruleset's `rule` or `name`
- **THEN** its help page's list says the new words with no edit to the page

#### Scenario: A page and its game disagree about having rulesets

- **WHEN** a game declares rulesets and its page lacks `{{rulesets}}`, or a
  page carries it and its game declares none
- **THEN** the help-coverage guard fails, naming the page, and the help build
  refuses it

### Requirement: A game page's list of rule modifiers is generated

The help page of a game that declares rule modifiers SHALL write
`{{modifiers}}` once, in the unheaded rules at its top, and the help build
SHALL replace it with a list generated from the declarations: one line for each
modifier, headed by the words a params label says for it and stating its rule.
A declaring game's page without the placeholder, and any other game's page with
one, SHALL fail the build, and the help-coverage guard SHALL say so first.

#### Scenario: A player meets a word in the Type menu

- **WHEN** a preset's title carries a modifier's words, such as "wrapping"
- **THEN** the game's help page has a line headed by those words stating the
  rule

#### Scenario: A page and its game disagree about having modifiers

- **WHEN** a game declares a modifier and its page lacks `{{modifiers}}`, or a
  page carries it and its game declares none
- **THEN** the help-coverage guard fails, naming the page, and the help build
  refuses it

### Requirement: A help page lists what is not in the game, with the game's reason

A game's help page SHALL list, in a generated "Not in this game" section above
its parameters, every contract section the game declares not applicable, with
the game's reason. A page author SHALL write nothing for it.

#### Scenario: A reason reaches the help page

- **WHEN** Fifteen's help page is built
- **THEN** it has a "Not in this game" section, above "Fifteen parameters",
  naming Checking for mistakes with Fifteen's reason

### Requirement: A bound game's help SHALL list its marks from its legend

A bound game's help page SHALL mark where its list of marks goes, and the help
build SHALL replace that mark with one entry per role in the game's legend, led
by the engine's words for the role. A bound game's page without the mark, or an
unbound game's page with one, SHALL fail the build.

#### Scenario: A game binds its hint

- **WHEN** a game declares `hint.marks`
- **THEN** its help page's Hints section lists "A ring marks …", "An outline
  marks …" and "Stripes mark …" for the roles its legend lists, in the game's
  own words for what each marks there

### Requirement: A note-taking game's shared Controls sentences are generated

A help page SHALL mark where the sentence about the Mark-all press goes when
its game declares `markAll`, and where the sentence about sticky pencil mode
goes when its game offers that preference, each inside its Controls section.
The help build SHALL replace each mark with the engine's one sentence. A page
without a mark its game owes, or with one its game does not, SHALL fail the
build.

#### Scenario: A page words the Mark-all press for itself

- **WHEN** Seismic's page has no `{{mark-all}}` in its Controls section
- **THEN** the help-coverage guard fails, naming the page and the mark

#### Scenario: A game starts with sticky pencil mode off

- **WHEN** a game offering the sticky pencil preference has it off in the `Ui`
  it starts with
- **THEN** a guard fails, naming the game, because the generated sentence tells
  the reader to turn the preference off

### Requirement: A link out of a game's help page names a game

A link in a game's help page that climbs out of the help directory SHALL name
a cataloged game. A link to a site-level help page SHALL be that page's bare
name, because every help page is served from one directory whatever directory
its source is in.

#### Scenario: A page links the features page by its source path

- **WHEN** a game's page links `../features#difficulty`
- **THEN** the help-coverage guard fails, naming the page and the target

### Requirement: A game's help page is built from its description

Every help page the app serves SHALL be this project's own. The site-level
pages SHALL be `help/*.md`, and each cataloged game's page SHALL be built from
the `help` of its description, `src/games/<puzzleId>/<puzzleId>.description.yaml`,
and served at `/help/<puzzleId>.html`. There SHALL NOT be an `upstream/`
subdirectory under `help/`: a page describing a game must be correctable by
the change that alters the game.

#### Scenario: A game's page is read from its description

- **WHEN** the help build renders a game's page
- **THEN** it reads the game's description and no other source
- **AND** no served page is read from a directory that forbids editing it

### Requirement: A game's help page has one skeleton, which its renderer writes

A game's page SHALL be rendered from its description's help fields in one
order: its name as its title; `rules`, unheaded; a group's `## Game modes`; `controls` under
`## Controls`; `callouts` under `## On a solved board`; each of `sections`
under its own heading; `origins`; `hints` under `## Hints`; and
`## <Name> parameters` last. Every `#` and `##` heading SHALL be the
renderer's, and a prose field that writes one SHALL fail the load, naming the
file and the field.

#### Scenario: A prose field writes a section heading

- **WHEN** a description's `controls` holds a line `## Keyboard`
- **THEN** rendering the page fails, naming the description and `controls`
- **AND** a `### Keyboard` line is the section's own and renders

#### Scenario: A description-only commit runs the guard

- **WHEN** a commit stages only a game's description
- **THEN** the pre-commit hook selects the help-coverage guard, because the
  test selector reaches a description through the help pages' glob

### Requirement: A puzzle's credits are its description's origins

A puzzle's inventor, its other names and a link to more of it SHALL be in its
description's `origins` and nowhere else on the page. The renderer SHALL head
it `## Where the puzzles come from` for a game that declares rulesets, which
is several puzzles, and `## Where the puzzle comes from` for any other.

#### Scenario: A game gains rulesets

- **WHEN** a game whose page has an origins section declares rulesets
- **THEN** its heading reads "Where the puzzles come from" with no edit to
  the description

#### Scenario: A credit is left in the rules

- **WHEN** a page says who invented its puzzle, who designed it, what it is
  known as or what it is an implementation of, anywhere outside its origins
  section
- **THEN** the help-coverage guard fails, naming the game and the words it
  found
- **AND** a credit phrased in none of those words passes, since the words are
  the only thing a test can tell a credit by

### Requirement: A game's parameter list is generated from its paramConfig

The renderer SHALL write `{{parameters}}` between a description's
`parameters.before` and `parameters.after`, and the help build SHALL replace
it with a list generated from the game's `paramConfig`: each field's dialog
label, its `doc`, and a sentence stating its declared `bounds`, with the
difficulty field's standard text linking to what the tier names mean. A
prose field that writes `{{parameters}}` SHALL fail the load.

#### Scenario: A description writes the list's placeholder

- **WHEN** a description's `hints` holds `{{parameters}}`
- **THEN** rendering the page fails, naming the description and `hints`

#### Scenario: A game gains a field

- **WHEN** a game adds a `paramConfig` field
- **THEN** its page lists the field with no edit to the description, and the
  field's `doc` is what the page says of it

### Requirement: A game's rules stand alone as a newcomer's summary

A game page's rules, the unheaded section the first-open card shows, SHALL be
at most 90 words as the card shows them, generated lists included, so the
card fits a 360×640 phone without scrolling, and SHALL contain no link.
Neither the rules nor the Controls SHALL name another cataloged game, and no
field but `origins` SHALL speak in an author's first person. Detail past the
budget SHALL go under a heading of its own.

#### Scenario: A page explains its controls by another game's

- **WHEN** a page's Controls say it "uses the same control scheme as Solo"
- **THEN** the help-coverage guard fails, naming the page and the game it names

#### Scenario: Rules that run long

- **WHEN** a page's rules, with its list of game modes expanded, are over 90
  words
- **THEN** the help-coverage guard fails, naming the page and its count

### Requirement: A clue's done mark is described by a generated sentence

A game whose player can mark a clue done SHALL declare the mark as its
`doneClues`, built with `dragMarkVerbs`. Its help page SHALL mark where the
sentence about the mark goes, inside its Controls section, and the help build
SHALL replace the mark with a sentence generated from the declaration: what is
marked, with which button, and that a drag repeats it. A page without the mark
its game owes, or with one its game does not, SHALL fail the build.

#### Scenario: Adjacent's bars are named

- **WHEN** Adjacent's help page is read in the app
- **THEN** its Controls section says to click a bar, with either button, to
  mark it done, and that a drag does the same to every bar passed over

#### Scenario: A page words the done mark for itself

- **WHEN** Magnets' page has no `{{done-clues}}` in its Controls section
- **THEN** the help-coverage guard fails, naming the page and the mark

### Requirement: The All-the-puzzles table is generated from the catalog

The table on `help/puzzles.md` SHALL be built from the catalog at build time:
one row per game with a card of its own, sorted by name, with its link, its help link, and
the puzzles it and the games listed as its rulesets are similar to, from the
catalog's `similar` field.

#### Scenario: A new game is on the page by being cataloged

- **WHEN** a game is added to the catalog
- **THEN** the All-the-puzzles page lists it, with no edit to `help/puzzles.md`

### Requirement: A site-level help page keeps no list of games by hand

A site-level help page SHALL NOT keep a list of games by hand. A list SHALL be
written by the build from what the games declare, or the page SHALL name games
only as examples of a fact each game's own page states.

#### Scenario: The puzzles with no use for a right-click are the flag's

- **WHEN** `help/features.md` is built
- **THEN** it names exactly the games that declare `ignoresSecondaryButton`

### Requirement: The help page and the example say a callout in the same words

A callout SHALL be stated once, in its game's description, as where its part is, what it marks and its words. The help page SHALL say the same sentence as the example view, its references as plain text.

#### Scenario: A game that does not hand its callouts to the engine

- **WHEN** a description states a callout that its game's `callouts` does not speak
- **THEN** the play-out guard fails, since it reads what is owed from the description

### Requirement: A solved example shows its game's callouts

Every game's description SHALL state at least one callout. On a finished example of every board of the gate's slice, a game SHALL show at least one, and each reference of the words of each one shown SHALL change the frame the game draws. Each callout SHALL be found on more than half of its game's boards of the slice, but one stated for a variation's boards alone, which SHALL be found on at least one.

#### Scenario: A game with no callout

- **WHEN** a game's description states no callout
- **THEN** the play-out guard fails, naming the game

#### Scenario: A deal that leaves a part out

- **WHEN** an Unequal board is dealt with no sign
- **THEN** its example leaves out the callout for a sign, and shows the one for a row

#### Scenario: A callout few boards show

- **WHEN** a callout of no variation binds on fewer than half of its game's boards
- **THEN** the play-out guard fails, naming the sentence

#### Scenario: A callout the game does not draw

- **WHEN** a callout marks elements in a role its game's renderer does not paint
- **THEN** the play-out guard fails, naming the board, the sentence and the reference

#### Scenario: A callout for a variation that no board shows

- **WHEN** a callout stated for Killer boards binds on none of the slice's boards
- **THEN** the play-out guard fails, naming the sentence

### Requirement: Every game page's Controls open with the touch line

The renderer SHALL write a placeholder as the first paragraph of every game
page's Controls section, and the help build SHALL replace it with one
sentence generated from the game: that a tap is a click; for a game that does
not ignore the secondary button, how to right-click by touch, linking the
site-level page on it; and for a game with an on-screen keypad, that its
buttons do what typing does. A page SHALL NOT write the placeholder itself.

#### Scenario: A keypad game's page on a phone

- **WHEN** a player reads Solo's page
- **THEN** its Controls open by saying that a tap is a click, a long press a
  right-click, and the buttons under the board type for them

#### Scenario: A game that ignores the right button

- **WHEN** a player reads Fifteen's page
- **THEN** its Controls open by saying that a tap is a click, and nothing of a
  right-click

### Requirement: The help of a group states every game's rule on every page

Where games are listed as rulesets of another, each SHALL keep its help page, with
its own rules, controls and hints, and each page SHALL carry a generated list of
the group's rulesets: each by its name and its rule, the others' names linking to
their pages.

#### Scenario: A player reads one ruleset's page

- **WHEN** the help of Mikado's Ropes is opened
- **THEN** its Game modes list Sticks, linked to its page, and Ropes, each with its
  rule
- **AND** the card shown on a first open holds the rules of Ropes alone

### Requirement: A page says what the Unreasonable level means in the engine's words

The Hints of every game with an Unreasonable level SHALL end with the engine's
paragraph on it: that deduction runs out there, that the hint says so, and how to
go on. A game's `help.tryFirst` SHALL be its advice on what to try, said within
that paragraph. A page SHALL be refused where `help.hints` names the level
itself, or where `help.tryFirst` is given by a game without the level.

#### Scenario: A game gives no advice

- **WHEN** a game with the level has no `help.tryFirst`
- **THEN** its page has the paragraph whole, advising one of the moves still open
