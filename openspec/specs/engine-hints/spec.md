# engine-hints Specification

## Purpose
The hint system: what a hint step is, how the midend shows, refreshes and
plays one, the marks and words a step is built from, the rules its narration
is held to, and the planners and refusals of the hints that search.

## Requirements

### Requirement: The engine supports an ephemeral Hint System

The `Game` interface SHALL define an optional `hint(state, aux?, ui?)` returning
a `HintResult`: a non-empty ordered plan of `HintStep`s, or a refusal. Each step
SHALL carry a move, a human-readable explanation and optional visual
highlights, narrated for the state that step applies to. The hint system SHALL
be UI-only and ephemeral: the `Midend` SHALL hold the whole plan and a
current-step index in `activeHint`, midend-only, never in game state and never
persisted.

#### Scenario: Requesting a hint from the midend

- **WHEN** the user requests a hint via `midend.hint()` with no active plan,
  on a game that implements the `hint` method
- **THEN** the midend computes a plan once, stores it with index 0, sends the
  first step's explanation to the UI, and schedules a repaint

### Requirement: The midend passes the generator's aux to a hint

The `Midend` SHALL pass its stored `aux`, the generator's solution hint and the
same value `solve` receives, as the second argument of `hint`, so that a game
whose best hint derives from the known solution can use it when present and
fall back otherwise. A deductive game ignores it.

#### Scenario: A freshly generated board is hinted

- **WHEN** the midend asks a game for a hint on a board its generator produced
  an `aux` for
- **THEN** the game's `hint` receives that `aux`, the value `solve` would get

### Requirement: A game with no technique to teach walks the known solution

Walking the player to the unique solution, from `aux`, SHALL be accepted as a
legitimate hint strategy for a non-deductive game, one with no technique to
teach. Such a game
SHOULD prefer the `aux`-derived plan when `aux` is present, which guarantees
the plan completes, and is free to fall back to a local heuristic when it is
absent.

#### Scenario: A non-deductive game is hinted with and without aux

- **WHEN** a non-deductive game's `hint` is given the generator's `aux`
- **THEN** its plan is derived from that solution
- **AND** when `aux` is absent, a game that keeps a local heuristic plans from
  it

### Requirement: The midend displays at most one step of a stored plan

The `Midend` SHALL display at most one step at a time: the displayed step SHALL
be passed to the game's `redraw` and its explanation sent to the UI. A stored
plan can be hidden, displaying nothing. The `Midend` SHALL compute a plan only
when no valid plan is stored: `midend.hint()` SHALL re-display the stored
plan's current step, with no recompute and no advance, while a plan is active,
and SHALL compute and store a fresh plan at index 0 otherwise.

#### Scenario: A hidden plan is shown again

- **WHEN** `midend.hint()` is called while a plan is stored and hidden
- **THEN** the plan's current step is displayed, and the plan is neither
  recomputed nor advanced

### Requirement: executeHint plays the current step and previews the next

`midend.executeHint()` SHALL play the current step of the stored plan,
computing a plan first if none is stored. It SHALL keep that step displayed
through the move's animation, and SHALL advance to the next step when the
animation settles. Called without `hideAfter`, it SHALL display that step as
the auto-play preview.

#### Scenario: Auto-play execute previews the next step

- **WHEN** `executeHint()` (no argument) is called on a game with a stored plan
- **THEN** the executed step settles and the next step is displayed as the
  auto-play preview

### Requirement: A player move is classified against the stored plan

While a plan is active, displayed or not, the `Midend` SHALL classify each
player move by the game's `hint.keepTrack(move, currentStep, state)` verdict.
`"completed"` SHALL advance the plan and hide the display. `"onTrack"` SHALL
keep the current step, with any adjustment the game made to its move, displayed
only where it was displayed before the move. `"off"` SHALL drop the plan. A
player's move SHALL never display a step: one is shown only by a hint request
or by auto-play.

#### Scenario: Exact-follow keeps the plan and a conflict drops it

- **WHEN** the player makes a move that exactly follows the displayed hint
- **THEN** the plan is kept (advanced), not dropped
- **AND WHEN** the player instead makes a conflicting move
- **THEN** the plan is dropped and the next hint recomputes from the new state

#### Scenario: A leg of a journey is completed by hand

- **WHEN** the player's move completes a displayed step and the next step is
  flagged `continuesPrevious`
- **THEN** no step is displayed
- **AND** the next hint request displays that next step from the kept plan

#### Scenario: A hidden plan's next step is made by hand

- **WHEN** a step has been applied with `executeHint(true)`, so that the plan
  is stored and hidden, and the player then makes the plan's next move, or
  part of it
- **THEN** no step is displayed

### Requirement: A completed verdict vouches for the rest of the plan

A game returning `"completed"` is asserting that the resulting state matches
the plan's expectation, so the remaining steps stay valid. A game SHALL return
it only where that holds.

#### Scenario: A move finishes the step another way

- **WHEN** a player's move leaves a state the plan's later steps do not expect
- **THEN** the game does not answer `"completed"` for it

### Requirement: A step asking for several elements is followed one element at a time

`trackTargets` SHALL judge a move against a step's targets by the changes the
game hands it: what the move changed on the board, never its ops. It SHALL
answer `"off"` where the move changed nothing, or changed any element but to
the value a target asks of it; otherwise `"completed"` once every target
holds, else `"onTrack"` with the targets that do not yet. On `"onTrack"` the
game SHALL shrink the step's move, marks and words to those left.

#### Scenario: Two of three squares in one drag

- **WHEN** a step asks three squares to take one mark, and the player's drag
  sets two of them and changes nothing else
- **THEN** the verdict is `"onTrack"`, and the step's move, its ring and its
  words are of the third square alone

#### Scenario: A right square and another beside it

- **WHEN** a move sets one of a step's squares as the step asks and also
  changes a square the step does not name
- **THEN** the verdict is `"off"`, and the plan is dropped

#### Scenario: The last of them by another gesture

- **WHEN** a step's move is a drag over its squares, and the player sets the
  only square still outstanding with a click
- **THEN** the verdict is `"completed"`

#### Scenario: The board shows the shrunk step at once

- **WHEN** a step's sentence is shown whole and the player makes one of its
  ringed squares, so that the sentence's words stay as they were
- **THEN** the next frame rings only the squares left, with the marks the app
  lays over the board in each reference's color measured again from the
  shrunk step

### Requirement: A stored plan is cleared when play leaves it

The stored plan SHALL be cleared on undo, redo, restart, new game and solve,
when its last step completes, and when the board reaches the solved state.

#### Scenario: Undo drops the plan

- **WHEN** the player undoes a move while a plan is stored
- **THEN** the plan is cleared, and the next hint request computes a fresh one

### Requirement: One deduction firing is one journey

Where a game's `hint()` derives its plan from a solver or deduction engine, a
single logical deduction that forces more than one move SHALL be emitted as
one journey: an ordered run of `HintStep`s whose first leg carries the full
explanation and whose later legs are flagged `continuesPrevious` with
abbreviated narration. The first leg SHOULD show the whole set, with the other
forced moves as sibling highlights. Distinct deductions SHALL remain separate
hints, the first leg of each unflagged.

#### Scenario: One clue forces two edges

- **WHEN** a single deduction forces two moves: a coupled pair of edges, or a
  clue that resolves several of its sides at once
- **THEN** the plan holds two steps for it, the first with the full
  explanation and the second flagged `continuesPrevious`
- **AND** a displayed leg is counted within the journey, and auto-play
  animates the legs back to back as one multi-part move

### Requirement: A legend color is never the only cue

A reference's color SHALL be paired with a non-color cue (ring against
outline against stripes, the drawn digit or clue, or position) so that what a
mark stands for survives for colorblind players. Color SHALL NOT be the sole
carrier, and a color's name SHALL NOT appear in a sentence or in the help's
list of marks.

#### Scenario: Two kinds of element are highlighted in one step

- **WHEN** a displayed step marks two kinds of element
- **THEN** each is also told apart by a distinguishing non-color cue

### Requirement: Hint explanation surfaces independent of the status bar

The displayed step's explanation SHALL reach the UI's hint banner whenever a
hint is displayed, whether or not the game has a status bar (provides
`statusParts`). It SHALL ride the `status-bar-change` notification beside the
status-bar text, and the `Midend` SHALL emit that notification for a game that
has either a status bar or a `hint`.

#### Scenario: A no-status-bar game shows and clears the hint banner

- **WHEN** a game with a `hint` method and no `statusParts` is sent a
  hint request, and then the player makes a move
- **THEN** the midend emits the hint explanation while the hint is displayed
- **AND** the explanation is cleared (emitted empty) once a move hides the hint

### Requirement: executeHint supports a single-step (hide-after) mode

`midend.executeHint(hideAfter?)` SHALL accept an optional `hideAfter` flag,
false by default. When it is true the executed step SHALL still stay displayed through
its animation, and on settle the plan SHALL advance and then be hidden, the
same hidden-but-stored state a manual step completion produces, so nothing is
previewed. The next `midend.hint()` SHALL re-display the advanced step without
recomputing.

#### Scenario: Single-step execute hides the plan instead of previewing

- **WHEN** `executeHint(true)` is called on a game with a stored plan
- **THEN** the current step's move is made and, once it settles, the plan
  advances and is hidden (no next-step preview is displayed)
- **AND** a subsequent `hint()` re-displays the advanced step without
  recomputing the plan

### Requirement: A hint-executed move plays its animation at one duration

The move that completes a hint step under `executeHint` SHALL play its game's
animation at one duration, the same for every game and equal to the time
auto-play dwells on a step, so that auto-play reads as continuous motion. The
game SHALL be handed animation time scaled back to its own `animLength`, and
so writes nothing for it. A move whose `animLength` is zero SHALL land at
once. The completion flash SHALL keep its own length.

#### Scenario: The same move by the player's hand

- **WHEN** the player makes by hand the move a hint step would have made
- **THEN** it plays at the game's own `animLength`

#### Scenario: A game that animates nothing

- **WHEN** a hint step is executed in a game whose `animLength` is zero for it
- **THEN** the board shows the move at once, and auto-play still dwells on the
  step before the next

#### Scenario: A step that takes two moves

- **WHEN** a hint step is played by two moves, and `hint.keepTrack` calls only
  the second `"completed"`
- **THEN** only the second is stretched to the shared duration, and the first
  lands with no stretch

### Requirement: An applied hint is confirmed in the banner

When an armed Hint press applies a step and the board is not yet solved, the
hint banner SHALL show the transient confirmation "Hint applied". When
`executeHint` returns an error, the banner SHALL show that message.

#### Scenario: The applied step solves the board

- **WHEN** an armed Hint press applies the step that solves the board
- **THEN** the banner does not say "Hint applied"

### Requirement: A displayed hint step never references already-resolved state

While a hint step is on display, every element it asks the player to act on
SHALL still be actionable in the current state: a candidate-elimination step
SHALL NOT name a candidate already removed from its cell. A stored plan kept
across the player's exact-follow moves (`"completed"` and `"onTrack"`) SHALL
be re-validated against the current state before it is displayed or
re-displayed, so a move's side effects (auto-pencil eliminations) cannot leave
a later step naming what the player cleared.

#### Scenario: A kept plan never shows an already-removed candidate

- **WHEN** a hint plan is kept across the player's exact-follow moves, and one
  of those moves (or its auto-pencil side effects) removes a candidate that a
  later stored step would have struck
- **THEN** that later step is not displayed as striking the already-removed
  candidate: the midend drops the dead mark (advancing or recomputing the plan
  as needed) so every displayed elimination is still live

### Requirement: hint.refreshStep re-validates a stored step

The re-validation SHALL use the optional `Game.refreshHintStep(step, state)`.
Given a stored step and the current state, the game SHALL return the step with
its no-longer-actionable parts dropped and its highlights rebuilt to match, the
same reference when nothing changed, or `null` when the step is fully resolved.
A game without the hook SHALL have its stored steps shown as they are, which is
correct for a game whose moves cannot be partly resolved by another move's side
effects.

#### Scenario: Nothing in the step has been resolved

- **WHEN** the hook is given a stored step every part of which is still
  actionable
- **THEN** it returns the same step reference

### Requirement: The midend refreshes the current step before every display

The `Midend` SHALL call `hint.refreshStep` before it displays or re-displays the
plan's current step: on a `midend.hint()` re-show, after a kept manual move
advances or shrinks the plan, and after an executed-hint step settles. It SHALL
advance past any step the hook reports fully resolved, and SHALL recompute a
fresh plan if the whole stored plan drains. An exact-follow move SHALL still
keep the plan, and a conflicting move (`"off"`) SHALL still drop it.

#### Scenario: A displayed step is re-validated before showing

- **WHEN** the midend is about to (re-)display the current step of a stored plan
- **THEN** it calls the game's `hint.refreshStep` (when provided) and shows the
  refreshed step, advancing past any step reported fully resolved and
  recomputing a fresh plan if every stored step has been resolved

### Requirement: hint.keepTrack judges a move against the board before it

The `Midend` SHALL classify a player move with `hint.keepTrack(move, step,
state)` against the pre-move state, the state the move is about to be applied
to, so a game can apply the move itself to reason about its result (a slide
puzzle computing the landing cell). A game classifying a candidate toggle SHALL
test liveness against that pre-move state: a toggle clears a candidate only if
it is present before the move, and toggling an absent candidate re-adds it and
is off-plan.

#### Scenario: The player toggles a candidate the step strikes

- **WHEN** a step strikes a candidate and the player toggles that candidate
  while it is absent from the cell
- **THEN** the game judges the move off the plan, because the toggle re-adds it

### Requirement: Requesting a hint never mutates the board

Computing, displaying or re-displaying a hint SHALL NOT change the game state.
A hint displays a plan through highlights the game's `redraw` paints, and the
player applies a step only by following it or by an explicit apply action.
`Game.hint` SHALL be pure on its `state` argument, and showing a hint SHALL
leave every board value, pencil notes included, untouched.

#### Scenario: Showing a hint leaves the board unchanged

- **WHEN** the player requests a hint (the show, not an apply)
- **THEN** the game state is byte-for-byte unchanged, and only highlighting is
  added

### Requirement: A highlight on a board element stays legible against its cell

A displayed highlight that acts on a board element, such as a struck candidate,
SHALL be drawn legibly against its cell and never in the color of the cell's
own background fill, so the element it refers to stays visible and does not
look already resolved. A candidate a step strikes, one of the `marks` of its
highlights, SHALL stay drawn among its cell's notes in the note's own ink, with
a line through it in the strike's own ink as the cue that the hint rules it
out.

#### Scenario: A struck candidate stays visible

- **WHEN** a displayed step strikes a candidate
- **THEN** the candidate remains visible, its highlight contrasting with the
  cell background, and is not hidden behind a same-color fill

#### Scenario: A strike reads over a striped square

- **WHEN** a step strikes a note in a square it also stripes, in either scheme
- **THEN** the strike crosses the note on a disc of the square's bare ground,
  in the strike's ink with its edge, whole where it crosses the note's strokes

### Requirement: Hint mechanics are engine-owned and cross-game guarded

A game's hint SHALL contain only what is that game's: what it can prove, what
it marks on the board, and what it says. The mechanics a hint needs (how a plan
is carried and advanced, how a mark survives a move animation, how an overlay
reaches the render cache, how a plan stays stable across recompute, how a step
is narrated in the shared vocabulary) SHALL be provided by the engine or by a
shared hint library, and SHALL NOT be re-derived per game.

#### Scenario: A new hinting game inherits the mechanics

- **WHEN** a newly ported game adds a hint
- **THEN** it implements its deductions, its marks and its narration, and
  inherits plan lifecycle, mark-vs-animation placement, overlay cache
  invalidation and the narration vocabulary from the engine

### Requirement: A shared hint mechanism costs no game its narration

A shared hint mechanism SHALL NOT cost a game any of its narration. The
exemplar hints (Palisade's deduction bar, Inertia's stable subgoal, Towers'
recorded eliminations, Filling's grouped multi-square step) are the acceptance
test: an abstraction that cannot express one of them without loss SHALL be
rejected or reshaped. A seam that does not meet the bar for extraction SHALL be
recorded as a deliberate no-go with its reason, and SHALL NOT be forced.

#### Scenario: An extraction that would flatten a hint is rejected

- **WHEN** a proposed shared abstraction cannot express an exemplar game's hint
  without losing part of what that hint says
- **THEN** the abstraction is rejected or reshaped, and the rejection is
  recorded with its reason

### Requirement: A hint defect seen in two games is closed for every game

A hint defect class that has occurred in two or more games SHALL be closed
structurally or by a cross-game guard, a test every hinting game is enrolled
in, and SHALL NOT be left to a rule in a document that each new port must
remember.

#### Scenario: A recurring hint defect is closed for every game at once

- **WHEN** a hint defect is found that has already occurred in another game: a
  mark that does not track its moving piece, an overlay absent from the render
  cache's diff key, a plan that loops across recomputes
- **THEN** it is fixed in the shared mechanism and guarded by a test every
  hinting game is enrolled in, and is not fixed only in the game that reported
  it

### Requirement: A hint marks beside the content, never behind it

A hint's marks, the hatch apart, SHALL NOT be drawn underneath anything the
player has to read. The acted-on cell SHALL be ringed and not filled, in every
game and with no exceptions, even where a fill would hide nothing: one mark
means one thing across the collection. An evidence area whose cells carry
content (entered digits, pencil marks, clue glyphs, a placed mark, or a
background the deduction is reading) SHALL be outlined and not washed.

#### Scenario: The acted-on cell is ringed, not filled

- **WHEN** a hint step marks the cell it acts on
- **THEN** the mark is a round ring the engine draws round the cell, and no
  primitive fills the cell with a hint color
- **AND** a step that only strikes candidates marks them struck instead, and
  rings no cell
- **AND** this holds even where the cell is empty and a fill would hide nothing

#### Scenario: Evidence carrying content is outlined

- **WHEN** a hint step marks an evidence area whose cells carry entered digits,
  pencil marks, clue glyphs, or a background the deduction is reading
- **THEN** the area is drawn as an outline: a side wherever the neighbor across
  it is not also evidence, so a contiguous region reads as one contour and a
  scattered set as one ring per cell
- **AND** the content inside it is drawn exactly as it would be without the hint

### Requirement: A hint mark is drawn on the cell's border

The outline SHALL be drawn on the space the cell's border already occupies,
the gutter between cells or the cell's own outermost pixels according to the
game's layout, so it costs the content no room. Where the border belongs to a
game object in its own right, a wall in Galaxies or Palisade, the outline
SHALL be inset inside the cell instead, so it cannot be read as that object.

#### Scenario: A mark never impersonates a game object

- **WHEN** a game draws its own objects on the cell border, a wall between two
  cells, say
- **THEN** the hint's outline is inset inside the cell instead, and its ring
  is round, so that neither mark can be read as one of those objects

### Requirement: The palette carries no fill for the acted-on color

The palette SHALL carry no fill counterpart to the acted-on color. A fill
behind content cannot be rescued by choosing a different color: a wash pale
enough to keep a pencil mark legible is invisible on the dark board, and the
only hues that clear it sit beside `ERROR_WASH`, which would make the cell a
hint points at resemble the cell that is wrong.

#### Scenario: A change proposes a retuned target fill

- **WHEN** a change proposes filling the acted-on cell in a retuned hint color
- **THEN** it is answered with this requirement, and the palette gains no fill
  for that role

### Requirement: A mark outside the content box is driven by the drawstate

Where a mark lies outside the cell's content box, no tile owns those pixels, so
it SHALL be driven by the game's drawstate and not by its per-tile cache: a
mark that moves or is dismissed SHALL be erased explicitly, and a mark that
persists SHALL be repainted each frame, so a neighboring cell repainting for
its own reasons cannot clip it. A mark wholly inside the box needs no such
bookkeeping: the cell's own repaint undoes it, the hint overlay being part of
that cell's cache key.

#### Scenario: A mark outside the content box survives a neighbor's repaint

- **WHEN** a cell adjacent to a marked one repaints for its own reasons while the
  hint is still displayed
- **THEN** the mark is still whole on the next frame
- **AND** when the hint is dismissed or moves, the space it occupied is restored

### Requirement: The necessity-voice rule applies to every hinting game not ledgered as narrating moves

The cross-game narration guard SHALL derive the games subject to the
necessity-voice rule as every game that ships a `hint()`, minus a ledger of
games whose hints narrate moves and not deductions, each carrying its reason. A
game SHALL NOT have to be added to a list to be necessity-checked.

#### Scenario: A hinting game not named anywhere is necessity-checked

- **WHEN** a game ships a `hint()` and appears in no list
- **THEN** its narration is held to the necessity-voice rule

#### Scenario: Only a forced step is held to the necessity voice

- **WHEN** a deductive game's step is built with any relation but forced (a
  journey's later leg, a move narrated by its effect, one of several), or is
  declared `setup` or `bare`
- **THEN** the necessity-voice rule reads its form and does not require a modal
  of its own
- **AND** a forced step, and an `evident` one, is still required to carry
  necessity

### Requirement: A necessity idiom is a predicate over the step

An owner-endorsed per-game idiom, exempting narration that carries necessity in
its own words and not in a modal, SHALL be a predicate over the step and not
over its text alone, so an idiom belonging to one leg of a grouped journey can
say so and be held to it. An idiom SHALL be rejected for a game the necessity
rule does not apply to, where it does nothing. Words that any game
could reasonably write to make a necessity claim SHALL belong to the shared
vocabulary and not to a per-game idiom.

#### Scenario: An idiom scoped to a continuation leg does not excuse a lead leg

- **WHEN** an endorsed idiom is declared for a game's continuation legs and a
  lead leg is worded the same way
- **THEN** the lead leg is still required to carry necessity of its own

### Requirement: The midend reports where a displayed hint sits in its journey

When a hint step is on display, the midend SHALL report its position within the
journey it belongs to, and the journey's length, so the chrome can say "Step 2
of 3" while one deduction plays out over several moves. A journey is the run
the step on display belongs to: a first step plus every following step the game
flagged `continuesPrevious`. The midend SHALL derive it by walking back to the first
step of that run and forward to the last, and never from anything a game
declares for this purpose.

#### Scenario: A multi-leg deduction reports its progress

- **WHEN** a hint plan's steps 2 and 3 are flagged `continuesPrevious`
- **AND** the first step is displayed
- **THEN** the midend reports position 1 of 3
- **AND** after a move completes that step, position 2 of 3

### Requirement: A journey position is not the plan index

The reported position SHALL NOT be the index within the stored plan, which for
a plan-based game is the whole tour and says nothing about the hint the player
is looking at. A game that never groups its steps SHALL therefore report a
journey of length 1, for which the chrome shows nothing. The report SHALL be
absent when no step is displayed, so a stale position cannot sit beside a board
with no hint on it.

#### Scenario: A single-leg hint reports a journey of one

- **WHEN** the displayed step is flagged neither as a continuation nor followed
  by one
- **THEN** the journey length is 1, and the chrome shows no step counter

#### Scenario: No hint is displayed

- **WHEN** no hint step is on display
- **THEN** no journey position is reported at all

### Requirement: The hint walk SHALL cover every preset a game offers

The cross-game guarantee that following hints solves the board, from any
reached position, SHALL be asserted over every leaf preset of every hinting
game, not over one of them. The sweep SHALL carry a vacuity count of the preset
cases it walked. A preset added to a game's menu SHALL be walked from that
commit, with no line added anywhere to enroll it.

#### Scenario: A hint works on Easy and gives up on Hard

- **WHEN** a game's hint cannot walk a board dealt from a preset at a
  deduction-complete tier
- **THEN** the walk fails, naming the game, the preset and the position

#### Scenario: A game gains a preset

- **WHEN** a preset is added to a game's menu
- **THEN** it is walked from that commit, with no line added anywhere to enroll
  it

### Requirement: Deduction running out on a sound board SHALL have one wording

A hinting game that finds no move on a board which is sound, unsolved and free
of mistakes SHALL refuse with the collection's single constant for that
situation, and SHALL NOT invent a phrasing, alias the constant, or spell out
its value. The wording SHALL tell the player that the position is the tier's
expected end and what to do about it: a refusal that says only that nothing
follows leaves a player unable to tell a puzzle demanding a guess from a broken
hint.

#### Scenario: A player exhausts deduction on a search-permitting board

- **WHEN** a hint is asked on a sound, unsolved board dealt at a tier whose name
  promises search
- **THEN** the refusal is the single constant, and it says what the player can do

#### Scenario: A game invents a phrasing

- **WHEN** a game returns its own sentence for deduction having run out
- **THEN** the program does not typecheck, whether the sentence is written at
  the game's call site or inside a shared module

### Requirement: Deduction runs out only where the tier permits search

The deduction-exhausted refusal SHALL be shown to a player only where the
game's own tier declaration permits search. The permission SHALL be derived (a
tier named `Unreasonable` is the collection's promise that its boards can need
search) and never declared for a guard's benefit. The midend SHALL throw, and
show nothing, when a game returns the refusal on a board whose tier does not
permit search or in a game with no difficulty contract.

#### Scenario: A refusal escapes onto a deduction-complete tier

- **WHEN** a hint refuses on a board dealt at a tier that does not permit search
- **THEN** the walk fails: the defect is the refusal, not the wording

### Requirement: An untiered game's hint runs out only on a board that does not load

A hinting game with no difficulty contract MAY return the deduction-exhausted
refusal from `hint`, and its `finishesByDeduction` SHALL then refuse at load
every board on which it would (`engine-params`, "An untiered game says whether
deduction finishes a board"). The walk SHALL fail on the refusal from such a
game on a dealt board, and SHALL NOT skip the game.

#### Scenario: An untiered game's hint runs out on a pasted board

- **WHEN** a game ID names a board of an untiered game on which its hint would
  return the deduction-exhausted refusal from the opening
- **THEN** the board does not load, so no player is shown the refusal and the
  midend's throw is not reached

### Requirement: Sliding-permutation games share one slide planner whose exact search always runs

The engine SHALL provide a shared toroidal slide planner
(`src/engine/position/search/slide-planner.ts`) that every sliding-permutation game's `hint`
uses, and no such game SHALL carry its own copy of the search. The planner
SHALL own the parts that are hard and game-independent: a heuristic forward
search over slide moves, and an exact bidirectional search that returns a
shortest path.

#### Scenario: A second sliding game reuses the planner

- **WHEN** a sliding-permutation game other than Sixteen implements `hint`
- **THEN** it supplies its own legal moves, distance measure, goal test and
  narration, and reuses the shared search and does not re-implement it

#### Scenario: The exact search returns a shortest plan

- **WHEN** the exact search reaches the goal
- **THEN** the plan it returns is a shortest sequence of moves to it, so that
  playing its first move leaves the board strictly nearer the goal

### Requirement: The slide planner returns a partial plan when it falls short

When its search improves on the starting board without reaching the goal, the
planner SHALL return a partial plan: the plan runs out, the player is closer,
and the next request recomputes.

#### Scenario: A search that cannot reach the goal still helps

- **WHEN** the forward search improves on the starting board but exhausts its
  budget before reaching the goal
- **THEN** the planner returns the partial plan to its best board, and does not
  fail

### Requirement: The slide planner works on the board as the player sees it

The planner SHALL work on the board as the player sees it, one integer per cell
whose meaning is the game's, and SHALL NOT distinguish two boards that look
alike. A target that tells identical pieces apart (Netslide's wire masks) can
be one no sequence of slides produces while the finished picture is a move
away.

#### Scenario: Two pieces that look alike are swapped

- **WHEN** a board differs from the finished one only in which of two identical
  pieces sits where
- **THEN** the planner treats it as the finished board

### Requirement: The slide planner is parameterized on what differs between games

The planner SHALL be parameterized on what differs between games: the grid, the
legal move set (including whether a slide may cover more than one step), the
finished board, the goal test, and how far from finished a board is. It SHALL
contain no game-specific narration or rendering.

#### Scenario: A game's win condition is weaker than matching one board

- **WHEN** a game wins on any arrangement meeting its condition, and not only
  on the one its generator drew
- **THEN** it supplies its own goal test, and the planner stops when that holds

### Requirement: The slide planner's first-move veto binds the heuristic search alone

A game MAY hand the planner a veto on a plan's first move (`rejectFirstMove`),
which a sliding game uses to refuse the slide that undoes the player's last.
The planner SHALL apply it in the heuristic forward search only. A plan the
exact search or the last resort returns SHALL be given as found, though it
open with a vetoed move: a shortest plan's first move is what makes a
recomputed plan converge, and a veto on it would undo that.

#### Scenario: One slide off a finished board

- **WHEN** the player slides a row of a solved board and asks for a hint, in a
  game that vetoes the slide back
- **THEN** the exact search finds the one move home, and the hint is that move

#### Scenario: A board past the exact search

- **WHEN** the exact search's ends do not meet and the heuristic search plans
- **THEN** its plan does not open with the vetoed slide, though that slide
  lowers the game's measure most

### Requirement: The slide planner's exact search runs on every board

The exact search SHALL run on every board, before the heuristic search. A game
SHALL supply only its budget and never a condition under which the search runs,
and a game that cannot afford the search SHALL omit it entirely: there is no
third option. A gate keyed on any cheap board measure cycles, because a
shortest plan does not look like progress on the way home.

#### Scenario: The exact search is not held back for the boards that need it

- **WHEN** a game configures the exact search
- **THEN** it runs on every board the game hints on, with no condition available
  for the game to attach to it

### Requirement: An exact-search budget is the smallest that crosses the worst endgame

A game's exact-search budget SHALL be the smallest that still crosses its worst
endgame and not the largest it can afford, because a search on a board too far
away to reach spends its whole budget and comes back empty.

#### Scenario: A board is too far away for the exact search

- **WHEN** the exact search is run on a board beyond its budget
- **THEN** it comes back empty having spent the budget, and the heuristic search
  answers

### Requirement: The slide planner SHALL carry a last resort bounded by depth rather than by memory

The shared slide planner SHALL offer a second exact search for the boards its
state-bounded search cannot reach, bounded by depth and not by stored states: a
breadth-first endgame database of every board within a given number of slides
of the goal, kept between hints because it depends only on the goal and the
move set, and a depth-first walk from the board that slides a line in place and
slides it back, holding one board however deep it goes.

#### Scenario: A board past the state-bounded search still gets a plan

- **WHEN** a hint is asked on a board beyond the reach of the planner's
  state-bounded search, where the heuristic search is also at a strict local
  minimum
- **THEN** the deep search returns a shortest plan within its declared depths,
  and the planner does not return nothing

#### Scenario: The two exact searches agree

- **WHEN** the same board is planned by the state-bounded search and by the deep
  search, both within reach
- **THEN** they return plans of the same length, each reaching the goal

### Requirement: The deep search reaches one ply past the ungated search

A game SHALL declare only the deep search's two depths, never a condition under
which it runs. The deep search SHALL reach at most one ply further than the
ungated search. A plan it opens is then at most one move longer than the
ungated search can finish, so playing that plan's first move leaves a board the
ungated search handles, on every board.

#### Scenario: Following the deep search's plan converges

- **WHEN** a plan from the deep search is followed one move at a time, with a
  fresh plan computed after each move
- **THEN** each plan is strictly shorter than the last, and the walk reaches the
  goal

### Requirement: The endgame database's completeness is asserted directly

The database's completeness SHALL be asserted directly, not inferred from the
search's answers: an index that narrows its key returns "no plan" on boards it
holds and reads exactly like a search that cannot reach far enough. An
end-to-end agreement check at test-sized depths SHALL NOT be taken as that
assertion, because losing half of a small database changes no answer.

#### Scenario: The database is asked whether it holds a board it must hold

- **WHEN** the deep search is configured to walk no plies at all, and asked about
  a board fewer slides from the goal than its database is deep
- **THEN** it returns a plan for that board, because the database holds every
  such board and can match it

### Requirement: A hint that plans by searching SHALL refuse honestly past its reach

A `hint()` that plans by searching ahead a bounded number of moves, and not by
deducing, SHALL refuse with the collection's single constant for a search out
of reach, and SHALL NOT use the refusal that says no move would get the player
closer. That sentence is a claim about the board, and a game SHALL make it only
where it has established it: a bounded search returning empty has established
nothing about the board, only about itself.

#### Scenario: A searching hint runs out of reach

- **WHEN** a game whose hint plans by searching finds no plan on a sound,
  unsolved board
- **THEN** the refusal is the collection's constant for a search out of reach,
  and the walk accepts it as an honest end

#### Scenario: A searching hint uses the board-claiming refusal instead

- **WHEN** such a game refuses with the message that no move would get the player
  closer
- **THEN** the walk fails, because that sentence asserts something the search
  never checked

### Requirement: A search that can prove a position lost says which of its two ends it met

The engine SHALL provide `searchRefusal`, the refusal of a hint whose budgeted
search for a finishing line found none: `NO_SOLUTION_FROM_HERE` where the
search proved that no line finishes from the position, a dead end, and
`SEARCH_OUT_OF_REACH` where its budget ran out with nothing proved. A game that
can be lost and plans by a search that can meet either end SHALL hand it the
search's outcome and choose neither sentence itself.

#### Scenario: A position proved lost

- **WHEN** the search has tried every line from the position within its budget
  and none finishes
- **THEN** the hint is refused: "No solution can be found from this position.
  Undo, and try from an earlier one."

#### Scenario: A budget spent on a position nothing was proved of

- **WHEN** the budget runs out before a line is found or every line is tried
- **THEN** the refusal is the one for a search out of reach, and `isDeadEnd`
  answers no of it

#### Scenario: A lost position whose cause the game can name

- **WHEN** the game's `hasNoSolution` proves the position lost and names its
  cause, a piece that can never move again
- **THEN** the midend refuses with that marked dead end, and the search is not
  asked

### Requirement: The search refusal names what still works

The wording for a search out of reach SHALL name what still works from such a
position and not only report the failure, and SHALL NOT name a control that
will fail for the same reason the hint just did: continuous hinting refuses
wherever a single hint refuses, so pointing at it is advice that cannot work.

#### Scenario: The player reads the search refusal

- **WHEN** a searching hint refuses past its reach
- **THEN** the sentence tells the player to play on and ask again, or to take
  the answer from the solution, and does not point at continuous hinting

### Requirement: Only a searching hint is excused the walk's promise

The collection's strongest hint guarantee, that a hint never gives up on a
solvable board, SHALL be relaxed for the games whose hint has a reach and for
no other. A deductive game can meet it: its deduction is complete for the tier,
or the tier's own name promises that search can be needed. A searching game
passes the walk on the seeds it is given, and where it goes red on a new one
the guard is reporting the truth and not a regression.

#### Scenario: A deductive hint gives up on a deduction-complete board

- **WHEN** a game with no reach refuses on a sound board whose tier does not
  permit search
- **THEN** the walk fails, because the relaxation covers only the searching
  games

### Requirement: A plan steered by a measure SHALL be steered by one measure

Where a `hint()` plans by searching under a heuristic measure of the board,
exactly one such measure SHALL be in play on every board. A game SHALL NOT
apply a second, sharper measure only where the first is helpless: a plan is
recomputed after every move the player makes, so a measure that changes between
recomputes ping-pongs exactly as two plans do.

#### Scenario: A sharper measure is armed only where the blunt one is stuck

- **WHEN** a game's hint measures a board one way normally and another way where
  the first way is helpless
- **THEN** the resume walk fails to converge, because consecutive recomputes
  steer by different measures

### Requirement: A sharpened measure is checked against every gate that reads it

Sharpening a measure SHALL be checked against every gate that reads it: a
search gated on the fallback finding nothing better than standing still is
gated on a statement about the measure, so a sharper measure silently changes
which boards reach it. A sharpened measure SHALL therefore differ from the
blunt one only where the searches above it cannot help anyway, so that every
board they own is measured exactly as before.

#### Scenario: A sharpened measure disarms a gate that read it

- **WHEN** a measure is sharpened and a search is gated on that measure finding
  no improvement
- **THEN** the gate stops opening, and the boards it owned lose the plans it gave
  them, so the sharpening is confined to boards past that search's reach

### Requirement: Hint narration SHALL NOT use an em-dash

Player-facing hint text SHALL NOT contain U+2014, in a game's own narration or
in the shared narration and refusal wording the engine writes on a game's
behalf. A comma, a semicolon, a colon, a sentence break or a parenthetical
aside SHALL be used instead. The en-dash (U+2013) SHALL NOT be swept up with
it, because it is used as notation and not as punctuation: a domino written
`3–5` is a name, not a connective.

#### Scenario: A game's narration adds an em-dash

- **WHEN** a hinting game's source writes an em-dash in a narration string
- **THEN** the cross-game narration guard fails, naming the game and the line

#### Scenario: A domino label keeps its en-dash

- **WHEN** a game writes a value such as `3–5` with an en-dash
- **THEN** the guard does not fire, because only U+2014 is retired

### Requirement: Removing an em-dash keeps the sentence's substance

The em-dash rule is about the punctuation only. A rewrite SHALL preserve the
step's arc from indication through reasoning to conclusion, and its necessity
modal. Removing a clause to remove the dash SHALL be a violation of the
narration-quality bar, not a way of satisfying this rule.

#### Scenario: A sentence loses its dash

- **WHEN** a narration that set its reasoning off with an em-dash is rewritten
- **THEN** the reasoning is still in the sentence, joined by other punctuation

### Requirement: A game's narration chooses the sentence and passes values

A game's narration SHALL decide only which sentence a step speaks and with what
values. It SHALL pass values as the board means them (counts, axes, directions,
the deduction's own record) and never words, and the description's words SHALL
NOT read the board.

#### Scenario: A sentence needs a plural

- **WHEN** a sentence reads differently for one square and for several
- **THEN** the narration passes the count, and the description's wording
  chooses the word

### Requirement: The length check also walks the last preset at the hardest teachable tier

The check SHALL also cover each tiered game's last preset at its hardest
teachable tier, the corner of presets and tiers a player reaches through the
Custom dialog. A tier the game declares as a search tier is
excluded, because a hint refuses where a guess is needed. This rule SHALL be
scoped by role under the `build-pipeline` conditions for deferring an assertion
to the push-time backstop: off in the automatic per-commit hook, and running in
CI on every push and in a manual `npm run gate`.

#### Scenario: A long sentence is spoken only in the corner

- **WHEN** a sentence over the limit is spoken only on a game's last preset at
  its hardest teachable tier
- **THEN** the check fails in CI on the push and in a manual `npm run gate`,
  and the automatic per-commit hook does not walk that corner

### Requirement: A Hint press in flight is dropped, and a slow one says it is thinking

While a Hint press is being answered by the worker, a further press SHALL be
dropped, not queued; nothing else in the app queues behind a hint either. The
rhythm of the beats SHALL be exactly as it would be had the dropped presses
never happened: during a show nothing is armed yet, and during an explain or
an apply the beat moved on the way in. A show whose answer lands after
Auto-Hint has started SHALL NOT arm the next beat behind it: Auto-Hint owns
the plan from the moment it starts.

#### Scenario: Presses during a slow hint are dropped, and the rhythm survives

- **WHEN** the player presses Hint three times while the first press is still
  being answered
- **THEN** exactly one request reaches the worker, and the press after it
  lands takes the beat after the one that press showed

### Requirement: A slow Hint press says it is thinking

A press unanswered after a short delay (`HINT_PENDING_MS`, 300 ms) SHALL be
visible as work in progress: the Hint control's label and the hint banner SHALL
both say "Thinking…" until the answer lands. The delay exists so an ordinary
hint never flickers. When the answer lands, the label SHALL revert to the beat
the next press will take, and the banner SHALL show the answer's own message (a
refusal, "Hint applied") or be cleared if the show succeeded.

#### Scenario: A slow hint is labeled

- **WHEN** a Hint press has gone unanswered for `HINT_PENDING_MS`
- **THEN** the Hint control reads "Thinking…" and the banner says the same,
  and both revert when the answer lands

#### Scenario: A fast hint is never labeled

- **WHEN** a Hint press is answered within `HINT_PENDING_MS`
- **THEN** neither the control nor the banner ever says "Thinking…"

#### Scenario: A late answer's own message wins

- **WHEN** a hint that was labeled "Thinking…" lands as a refusal
- **THEN** the banner shows the refusal, not an empty banner

### Requirement: A slow hint is not cancellable

A slow hint SHALL NOT be cancellable. The search runs synchronously inside the
worker, so an interrupt would need every game's search to poll a flag; making
the wait legible is the whole remedy.

#### Scenario: A hint takes seconds to compute

- **WHEN** a hint's search runs for seconds
- **THEN** the app labels the wait and offers no control that interrupts the
  search

### Requirement: A hint step always names a technique, with no un-narrated fallback

A displayed hint step SHALL always explain why its move is forced by a named
technique. A game's hint SHALL NOT emit a generic, unexplained fallback step
("only one arrangement fits") for a deduction its technique set does not cover.

#### Scenario: A logic game's hint never shows an unexplained step

- **WHEN** a hint plan is computed for any board of a deductive game
- **THEN** every step names the technique that forces it (its explanation is not a
  generic "only one arrangement fits" placeholder)

### Requirement: A game narrates every deduction or rejects the board at generation

A game SHALL meet the technique rule by one of two strategies. It narrates
every deduction its generator accepts, promoting any catch-all into an honest
technique, however non-local or tedious, as Filling narrates its global
candidate elimination. Or it rejects at generation the boards whose solution
needs a deduction it cannot narrate (the `engine-difficulty` narratable-deduction
generation policy, to which this is the hint system's companion).

#### Scenario: A solver has a catch-all rung

- **WHEN** a game's generator accepts boards that need a deduction its hint has
  no technique for
- **THEN** the game either narrates that deduction as a technique of its own,
  or stops generating such boards

### Requirement: Movement and strategic hints are outside the technique rule

The technique rule governs deductive (logic) games. A movement or objective
game whose hint is heuristic or an `aux` walk carries an intentionally empty or
imperative explanation and is exempt. A game whose hint is strategic and not
deductive (a stable subgoal plus the next move serving it, justified by a
monotone potential and not by force) is outside the Check, Tactic and Search
classification entirely and SHALL narrate imperatively.

#### Scenario: A movement game's hint is exempt

- **WHEN** a movement/objective game (no deductive "why") returns a hint
- **THEN** an empty or imperative explanation is permitted and is not a violation

### Requirement: A hypothesis is classified as Check, Tactic or Search

A deduction that reaches its conclusion through a hypothesis SHALL be
classified by whether each link writes a mark the player can make. A Check is
a look at the placement, with no propagation, narratable at any tier. A Tactic is a chain whose every link is a fact the game's ordinary
marks record, taught as ordinary steps that each write their mark. A Search
runs the solver from a hypothesis, backtracks, or follows a chain of
suppositions no mark records, however short.

#### Scenario: A trial that propagates is not thereby a Search

- **WHEN** a technique tries a value and follows its forced consequences
- **THEN** it is classified by whether each consequence is a fact the player
  can mark, not by whether a trial propagates nor by the technique being called
  "forcing"

#### Scenario: A chain of suppositions is a Search

- **WHEN** a rung's links are "if this, then that" between values no mark
  records, as a Latin forcing chain's are
- **THEN** it runs only at Unreasonable, and the hint below it refuses it as a
  Search

#### Scenario: Weighing one element's values is a Check

- **WHEN** a rung takes every value one element can hold, reads each off the
  board as it stands, and concludes what every value agrees on, as the wing
  (Map's weighing and the candidate games' wing) and Path's weighed square do
- **THEN** it is a Check, and may define a tier below Unreasonable

### Requirement: A Search is refused and never narrated

A hint SHALL NOT report a Search's survivor as a deduction on any tier. It
SHALL refuse, and the refusal SHALL say that deduction has run out and SHALL
NOT read as a failure.

#### Scenario: Deduction running out is refused, not guessed past

- **WHEN** the only remaining progress on a board needs a value assumed and the
  whole solver run from it, or a branch explored and backtracked
- **THEN** the hint refuses with a message saying deduction has run out, and
  does not present the surviving assumption as a technique

### Requirement: A search certifies a position and never teaches one

Running the trial to certify a position, to establish that no value the player
has already entered is wrong, which some hints require before offering any
step, is not narrating it. The plan SHALL record only the deductions it teaches,
and SHALL stop recording at the first point the trial is needed, while the walk
that produces the verdict continues.

#### Scenario: A search may certify a position but never teach one

- **WHEN** a game's hint must first establish that the player's board is still
  consistent with the unique solution, and doing so needs the propagating trial
- **THEN** the trial runs to produce that verdict, and the plan the player is
  shown contains only the steps up to the first point the trial was needed

### Requirement: A hint gives every step deduction still forces before it refuses

On a board with one answer whose tier permits search, a deducing hint whose
deduction meets no contradiction SHALL give the steps it forces from the board
in play, as far as its plan's cap, and SHALL refuse with `DEDUCTION_EXHAUSTED`
only where it forces none: the refusal says nothing further follows, which is
false while a step remains. Asked again after the player has entered
something, it SHALL deduce from the board as it then stands ("A hint is
deduced from the board in play").

#### Scenario: A board that stalls part-way

- **WHEN** the deductions of an `Unreasonable` board fire from its opening and
  stop short of solving it
- **THEN** the first hint's plan opens with those steps, and the refusal comes
  only at a hint asked once all of them are on the board

#### Scenario: A value tried rightly

- **WHEN** a hint has been refused, and the player enters a value that is
  right and asks again
- **THEN** the hint holds the steps that value now forces, or is refused in the
  same words where it forces none

### Requirement: The hint of a game on the search's tiers never searches

The `hint` of a game on the search's tiers (`searchTiers`) SHALL never run the
game's search nor read the answer kept from it, on any tier: every step comes
from its deductions. Solve and the mistake check read the search
(`engine-difficulty`, "One search answers a board for everything that asks"),
and the midend has asked the mistake check before it asks for a hint, so the
hint has no position left to certify.

#### Scenario: The answer is known and the hint still stops

- **WHEN** the search has proved an `Unreasonable` board's one answer, and no
  deduction fires on the player's board
- **THEN** the hint refuses with `DEDUCTION_EXHAUSTED`, and Solve on the same
  board shows the answer

#### Scenario: A value tried wrongly

- **WHEN** the player enters a value the one answer does not have, and asks
  for a hint
- **THEN** the mistake check names the entry from the search's answer, and the
  midend refuses before the game's `hint` is asked

### Requirement: Two rungs with one narration are told apart structurally

Where two rungs differ in their bound but produce the same narration, so that a
wording check cannot tell them apart, the guarantee that the hint reaches only
the permitted one SHALL be structural and asserted directly (for instance, that
planning at the harder tier yields the same plan as planning at the permitted
one), with a control that prevents the assertion holding vacuously.

#### Scenario: A bounded and an unbounded trial produce the same words

- **WHEN** a game's bounded and unbounded trial rungs narrate identically
- **THEN** the game asserts structurally that its hint reaches only the bounded
  one

### Requirement: A narration identifies every element it refers to

Where a deductive game's displayed step marks more than one element, its narration
SHALL NOT refer to the acted-on element by a bare deictic alone ("this cell",
"this square", "here"). It SHALL tie the acted-on element to the others by a
relation, by a value or other concrete identifier the player can read off the
board, or by a role word tied to the mark's shape where the game's other marks
use distinct ones.

#### Scenario: A step showing two marks says which one it is acting on

- **WHEN** a displayed hint step marks both the cell it acts on and a second
  element it reasons from
- **THEN** its narration ties the two together, by a relation the code
  guarantees, by a concrete value, or by distinct role words, and does not
  refer to the acted-on cell as "this cell" alone

### Requirement: A step with one mark keeps its bare deictic

Where a step marks exactly one element, a bare deictic is correct and a
qualifier is noise: the narration SHALL NOT be required to add one.

#### Scenario: A single-mark step keeps its bare deictic

- **WHEN** a displayed hint step marks only the cell it acts on
- **THEN** "this cell" is sufficient and no disambiguating phrase is required

### Requirement: A tie a narration states is one the code guarantees

A relation a narration uses to tie two marks ("its ringed neighbor", "the
shaded brick above", "the end of the shaded run") SHALL be one the code
guarantees: a relation asserted in prose and not enforced in code is a false
claim. Where a step marks a chain and names one of its links apart from the
rest, that link SHALL be a reference of its own, and the bare deictic SHALL
stay with the element the step acts on.

#### Scenario: A chain step says "this cell"

- **WHEN** a step outlines the cells of a chain, names its two ends, and rings
  the cell it acts on
- **THEN** each end is a reference of its own, the chain is named as a whole,
  and "this cell" is the ringed cell
- **AND** no number is drawn on any cell of the chain

### Requirement: A narration never identifies an element by its color

A narration SHALL NOT identify an element by its color. The palette is
scheme-relative, so a hue named in prose is wrong under the other scheme, and
the sentence is unreadable to a color-blind player. This SHALL hold even where
a game's marks differ only by hue: there the marks need fixing, not the
sentence.

#### Scenario: The tie is never a color name

- **WHEN** a narration must distinguish the acted-on element from another mark
- **THEN** it does so without naming either element's color, so the sentence
  stays true under both color schemes and to a reader who cannot distinguish
  the hues

### Requirement: A note a hint asks for is placed beside the step that uses it

Where a hint plan asks the player to record a fact as a note, and the note's
own explanation asserts only what stays true as the board fills, that note
SHALL be placed immediately before the step whose reasoning rests on it, and
not at the point the solver happened to discover the fact.

#### Scenario: a fact found long before it is used

- **WHEN** a plan's step rests on a fact its solver derived many steps earlier, and the
  note's explanation asserts only what stays true as the board fills
- **THEN** the note placing that fact is offered immediately before that step, not at
  the point it was derived

### Requirement: A note is never offered with a false explanation

Where a note's explanation asserts something the board can stop satisfying,
such as which of a clue's edges are still open, the note SHALL be placed at the
latest position its explanation still describes, which is beside its consumer
whenever the board allows. A plan SHALL NOT offer a note whose explanation is
false of the board it is shown on, and the placement rule is bounded by that.

#### Scenario: an explanation the board outgrows

- **WHEN** a note's explanation names which of a clue's or a dot's edges are still
  open, and further edges are settled before the step that cites the note
- **THEN** the note is not moved to its consumer, and is offered at a position its
  explanation still describes, and not beside its consumer carrying a stale claim

### Requirement: Notes placed together are split into their derivations

A journey SHALL be one deduction: the notes placed together SHALL be split into
the separate derivations they make, each its own journey, and a note SHALL NOT
be part of the journey of a step that does not rest on it.

#### Scenario: a step resting on two separate derivations

- **WHEN** a step rests on notes that come from two derivations, neither citing the
  other
- **THEN** each derivation is offered as its own journey, and the step follows them
  as a journey of its own and not as the last leg of either

#### Scenario: a step resting on one derivation

- **WHEN** every note a step needs placed comes from one derivation
- **THEN** the notes and the step are one journey, the step its last leg

### Requirement: A hint relies only on marks the player can make

A game's `hint()` SHALL rest every step on facts the player can see on the board or
record there with the game's own input. Where a tier's deductions need a kind of
mark the game does not offer, the game SHALL offer that mark to the player, and the
hint's steps SHALL place it as a move. A hint SHALL NOT draw, as a hint-only
overlay, a fact the player has no way to record.

#### Scenario: A deduction rests on a fact the player cannot mark

- **WHEN** a game's hint would rest a step on a fact its solver derived and the
  player has no input to record
- **THEN** the game is not conforming until it gives the player a mark for that fact
  and the hint places the mark as a move

#### Scenario: Every premise of a step is the player's own

- **WHEN** a step of any hinting game is displayed
- **THEN** every premise its sentence names is a clue, an entry the player placed,
  or a mark the player can make

### Requirement: A hint hatches the one line its sentence names

A hint step whose sentence names exactly one row or column as the line it
reasons about ("in this row", "this column's run") SHALL hatch that line, and
the clue slot at its end where the game draws one, and SHALL hatch nothing when
its sentence names no line or several. It SHALL NOT also outline that line: an
outline marks the particular cells a reason rests on. Every step that carries a
line to hatch SHALL draw the hatch, and no other step SHALL draw one.

#### Scenario: Every hinting game draws exactly the hatches its steps name

- **WHEN** any hinting game's plan is walked and each step drawn on a full
  repaint
- **THEN** a step naming a line draws hatch operations, and a step naming none
  draws no hatch

### Requirement: A hatch lies over the square's ground and under what it holds

A hatch SHALL be drawn after its square's ground (the background, a tile's
face, a faint surface mark such as the clear square's cross) and before what
the square holds: a piece, a number, a clue, pencil marks. Its translucent
bands cover half the square, and the content is drawn whole over them. What
the square holds SHALL stay legible in both color schemes: a glyph over the
bands is haloed in the ground they cover.

#### Scenario: The game's drawing and the overlay draw the same bands

- **WHEN** a hatch is drawn by `GameDrawing.drawHatch` and by
  `OverlaySidecar.drawHatch` over the same square
- **THEN** the bands are the same

#### Scenario: A note over the bands keeps its contrast

- **WHEN** a pencil note or a digit is drawn in a square a step stripes, in
  either scheme
- **THEN** a halo of the square's own ground surrounds it, the bands stop at
  the halo, and the glyph's edge has the contrast it has on the bare ground

#### Scenario: A shape under the bands keeps most of its contrast

- **WHEN** a symbol drawn as a shape, not as text, lies over bands of any
  stripes color, in either scheme
- **THEN** it keeps at least 0.72 of its contrast with the ground, or at
  least 4.5:1

#### Scenario: A hatched square that holds a piece

- **WHEN** the line a step names runs through a square holding a piece
- **THEN** the piece is drawn whole, in its own color, over the bands, and the
  bands show on the square's surface round it

#### Scenario: A hatched clear square

- **WHEN** the line runs through a square drawn as the clear square
- **THEN** the bands are drawn over its surface and its faint cross

#### Scenario: A hatched tile

- **WHEN** the line runs through a square that holds a tile or half a domino
- **THEN** the bands are drawn over the tile's face, in whatever color the
  face is, and under the symbol or the wire drawn on it

#### Scenario: A hatched square of notes in the dark scheme

- **WHEN** the line runs through an open square of a fill game that keeps
  notes, in the dark scheme, under any stripes color
- **THEN** its notes keep the contrast the bound states against the striped
  ground

### Requirement: The row/column candidate preset hatches a hidden single's line

The row/column candidate preset SHALL hatch a hidden single's line.

#### Scenario: A hidden single hatches its line and outlines nothing

- **WHEN** a row/column candidate game's plan places a hidden single ("Every
  other cell in this row rules out 3, so this cell must be 3")
- **THEN** the step hatches exactly the cells of that row and its evidence
  outline is empty

### Requirement: A hint names no row or column by a number the board does not draw

A hint step's sentence SHALL NOT name a row or column by a number ("row 3",
"Column 2"), because no board in the collection draws line numbers. It SHALL
name the line it reasons about as "this row" or "this column" over that line's
hatch, a line it cites beside that one by where it lies or by its mark ("the
striped row", "the column beside it"), and a square it sends a piece to by the
mark on that square ("the outlined square", "the dashed square").

#### Scenario: Every hinting game's narration is free of line numbers

- **WHEN** any hinting game's plan is walked across its tiers and presets
- **THEN** no step's explanation contains a row or column followed by a number

### Requirement: A hint hatches the region its sentence is about

A hint step whose sentence names a region as its subject ("this cage", "this
block", "this area", "the striped region of 5") SHALL hatch that region as it
hatches a named line, and SHALL NOT also outline it; its outline SHALL keep to
the particular cells the reason rests on. A sentence that names a region by its
mark SHALL name it by its stripes.

#### Scenario: A cage deduction hatches its cage

- **WHEN** a Keen step reasons that no way to fill a cage puts a number in a cell
- **THEN** the step hatches exactly that cage's cells and outlines none of them

### Requirement: A preference change drops the stored hint plan

A hint plan is built from the board and the game's preferences, so when the player
changes a preference while the midend holds a plan, the midend SHALL drop that plan and
clear any displayed step, and the next hint SHALL be built under the new values.

#### Scenario: Switching how hints pencil in takes effect on the next hint

- **WHEN** the player has applied a hint step built under "Only as needed" and then
  chooses "Every candidate first"
- **THEN** the displayed hint is cleared, and the next hint opens with the populate
  reading's setup and does not continue the old plan

### Requirement: A piece a hint acts on is ringed as one shape

Where a hint step acts on a piece spanning several squares (a domino it places,
a domino it decides whole), the target mark SHALL be one round ring around the
whole piece, and not a ring per square.

#### Scenario: A domino placement is one ring

- **WHEN** a Dominosa hint step asks the player to place a domino
- **THEN** the target mark is one pill around its two squares
- **AND** a barrier step's two squares are still ringed one each, with the wall
  between them marked

#### Scenario: A domino decided whole is one ring

- **WHEN** a Magnets hint step decides a whole domino (neutral, or marked `?`)
- **THEN** the target mark is one pill around both ends, drawn by the engine
  and not by a pass of the game's own

### Requirement: The shared painter joins a piece from the game's relation

The shared hint-mark painter SHALL own the drawing, and a game SHALL supply
only which squares belong together: a relation for the targets, and optionally
one for the evidence when the evidence is whole pieces, so that two pieces side
by side stay two shapes and not one that is not on the board. Without a
relation, each target square SHALL be ringed alone and evidence SHALL be
outlined as one contour per connected region, exactly as for a game with no
pieces.

#### Scenario: A game with no pieces is unchanged

- **WHEN** a game supplies no piece relation
- **THEN** each target square has a round ring of its own and a contiguous
  evidence region is one contour

### Requirement: A joined mark inside the content box keys its repaint on its sides

Because a join lets a square's sides change while its role does not, a game
whose mark lies inside the content box and that supplies a relation SHALL key
each square's repaint on the sides drawn around it and not on its role alone.

#### Scenario: A square's sides change while its role stays

- **WHEN** a square stays a target from one frame to the next while the piece
  it is joined into changes, so a side drawn around it comes or goes
- **THEN** the square repaints

### Requirement: The engine SHALL own the hint mark roles and the words for them

The engine SHALL define the roles a hint mark plays, each meaning the same in
every game: a ring marks what the step decides, an outline what it reasons
from, stripes the line or region whose contents it reasons from, and a strike
a note it rules out. A fact of the layout that holds in every position SHALL
take no role: the step says it in words. The engine SHALL own each role's
words ("ringed", "outlined", "striped", "struck"). A game SHALL add a role only
when none fits, saying why.

#### Scenario: A literal says a mark's word

- **WHEN** a hint sentence is built with a literal "this", "these", a role's
  adjective, or a retired mark word ("hatched", "highlighted") outside a
  reference to a mark
- **THEN** building the sentence throws, naming the word

#### Scenario: A reference uses another role's word

- **WHEN** a reference to a ring says "the striped row"
- **THEN** building the sentence throws, because the words and the mark disagree

#### Scenario: A shading genre says its rules' word

- **WHEN** a hint sentence in a game whose rules shade cells says a cell "must
  be shaded"
- **THEN** the sentence builds, because "shaded" is the cell's state there and
  not a mark's word

#### Scenario: A line that never moves takes no mark

- **WHEN** a step's reasoning rests on a line of the layout that no move can
  change, as Netslide's row or column through the source
- **THEN** the sentence may say so, but the line is neither striped nor
  outlined, so the first beat shows what the step decides

### Requirement: A mark is drawn on an element of a kind

A mark is drawn on an element of a kind: a cell, a note, an edge, or a game's
own such as Signpost's arrow. A kind SHALL key its elements so that two names
for one element compare equal, and SHALL say what a noun about them counts, so
"this cage" stays singular over its cells. An element drawn inside another (a
note in its cell) SHALL mark and name that one with it. The glyph a role takes
on a kind remains the game's.

#### Scenario: A sentence names a cage of several cells

- **WHEN** a step's words refer to one cage through its cells
- **THEN** the sentence says "this cage", in the singular

### Requirement: A recolored clue is an outline reference

A clue drawn recolored is a glyph for a role, not a role of its own: a clue the
step reasons from SHALL be an outline reference, and SHALL be drawn in the
outline's ink.

#### Scenario: A step reasons from a clue the game recolors

- **WHEN** a game recolors a clue a step reasons from
- **THEN** the step's words refer to that clue as outlined, and the game draws
  it in `HINT_OUTLINE`

### Requirement: A bound hint step's words SHALL name exactly the marks it draws

A game that declares the `hint.marks` section of its contract, what each role
marks in that game, is bound. Every hint step of a bound game SHALL carry its
sentence as words built from references to marks, with the explanation equal to
their text. A bound game's renderer SHALL paint every hint mark from the step's
words, by role and kind (`stepMarks`), and from nothing else: a highlight field
SHALL carry only data that is not a mark, painted only where a named mark is.

#### Scenario: A step draws a mark its words never name

- **WHEN** a bound game's step rings an edge its sentence does not name
- **THEN** the walk fails, naming the step and the unnamed mark

#### Scenario: A renderer still paints a mark from a highlight field

- **WHEN** a bound game's renderer outlines squares listed in its highlights
  and not the squares its words outline
- **THEN** the walk fails, because the frame with every reference removed still
  shows the outline

### Requirement: The binding walk holds every step's frame to its words

For every step of a bound game, measured on the frame its renderer paints from
a fresh draw state: removing any one element the words name from them SHALL
change the frame, removing every reference SHALL leave the frame the game
paints with no hint shown, and every role the words name SHALL be listed in the
game's legend. The hint-quality walk SHALL check this on every step it visits,
through whole games and under each candidate reading a game offers, and on each
step as a refresh returns it.

#### Scenario: The words name a mark the renderer does not paint

- **WHEN** a bound game's words call a square outlined and its renderer paints
  no outline there, because a ring wins that square
- **THEN** the walk fails, naming the outline as not drawn, because removing it
  from the words leaves the frame unchanged

#### Scenario: A continuation leg keeps showing evidence

- **WHEN** a later leg of a multi-edge firing still shows the evidence the first
  leg reasoned from
- **THEN** its sentence names that evidence ("for the same striped region") as
  well as the edges it rings

### Requirement: A shared mechanic paints from the words

Where a shared mechanic paints for several games, it SHALL read the words: the
candidate games' overlay and the border grid's marks are the references the
sentence makes.

#### Scenario: A candidate game's step strikes two notes

- **WHEN** a candidate game's step names two notes to strike
- **THEN** the shared overlay marks those two notes, taken from the references
  in the step's words

### Requirement: A refresh that shrinks a hint step SHALL rewrite its words

When a stored step's marks shrink, because some of what it strikes is already
gone, the step's words SHALL be narrowed to the marks that remain and re-rendered,
so the sentence never names a note the step no longer strikes.

#### Scenario: One of two struck notes is already gone

- **WHEN** a stored step reads "…so 1 and 2 must go" and the 1 has been struck
  by the time it is shown
- **THEN** the refreshed step reads "…so the 2 must go" and rings only the 2

### Requirement: Every hinted game SHALL be bound

Every game's hint SHALL declare its legend, `hint.marks`, so every hint step
in the collection names exactly the marks it draws, and every hinted game's
help page SHALL list its marks from its legend.

#### Scenario: A hint without a legend

- **WHEN** a game's hint object leaves out `marks`
- **THEN** the game does not compile

### Requirement: A hint step is played by the pointer gesture that makes it

Every written hint SHALL be played in exactly one of two ways, stated as the two arms of a union in its type: a gesture `(state, ui, ds, move, step)`, the taps, drags and on-screen keys by which a pointer alone makes a step's move, or targets `(state, move, step)` with the verbs the engine clicks them through. A gesture may ask the hint's `keepTrack` about the step on display. A key in it SHALL be one the game's on-screen keypad offers, or the mark-all control.

#### Scenario: A hint that names neither, or both

- **WHEN** a builder writes a hint with both a gesture and targets, or
  neither, or targets without their verbs
- **THEN** it does not type-check

#### Scenario: A step the pointer cannot make fails the walk

- **WHEN** a hinted game's plan contains a step whose move no tap, drag or
  on-screen key makes
- **THEN** its gesture either makes some other move, which `hint.keepTrack`
  calls off, or makes none, and the gesture walk fails for that game

### Requirement: executeHint sends the gesture and never applies the move

`midend.executeHint()` SHALL NOT apply a step's move. It SHALL send the step's
gesture through the game's `interpretMove` as the frontend delivers pointer
input (a click as a press and its release, a drag as a press, its drag events
and a release, a declined press as its release alone, and a key at the origin),
and SHALL judge each move that makes with the game's `hint.keepTrack`.

#### Scenario: A step made in several moves completes on the last

- **WHEN** a step's move is made by several pointer moves, such as three note
  strikes or two quarter turns
- **THEN** the earlier moves are judged on track and committed, the last
  completes the step, and the plan advances when it settles

### Requirement: A gesture that does not make its step throws

The midend SHALL throw, naming the step and the gesture, when the gesture makes
a move `hint.keepTrack` calls off the step, makes a move after the step
completed, presses a key no on-screen control sends, or ends without completing
the step, and when a hint has neither a gesture nor targets. A cross-game walk SHALL
play every hinted game's plans with `executeHint` on every gate preset.

#### Scenario: A key the player has no control for is refused

- **WHEN** a gesture presses a key that is neither on the game's keypad nor the
  mark-all control
- **THEN** `executeHint` throws, naming the key

### Requirement: A target-verb game's hint clicks come from its verbs

A game declaring `Game.targetVerbs` SHALL make a hint step that is one click on
each of some targets through the engine's `verbClicks`, supplying only the
step's targets in order, as `hint.targets`. A step made otherwise (a drag, or
several presses of one target over values the step accepts) stays the game's
own gesture.

#### Scenario: A wrong target fails the walk

- **WHEN** a game's `hint.targets` names a target the step does not decide
- **THEN** `verbClicks` throws naming that target, and the gesture walk fails
  for that game

### Requirement: verbClicks chooses each click's button by the verb the step keeps

The engine SHALL judge each button's verb at a target with the game's
`hint.keepTrack`, on copies of the step and the `Ui`, and of the buttons the
step keeps SHALL take one that completes it, then one that shrinks it, then
the first, left before right. It SHALL aim each click at `pointAt`, SHALL end
the gesture at the click that completes the step, and SHALL throw, naming the
target, where no button's verb keeps the step.

#### Scenario: The button is the one the step keeps

- **WHEN** a step wants a square white and the left button's verb would make it
  black while the right button's makes it white
- **THEN** `verbClicks` clicks the square with the right button, at its
  `pointAt`

#### Scenario: A press only on the way is not the gesture's

- **WHEN** a press cycle's `hint.keepTrack` keeps the left button's click as on
  the way to the step's mark, and the right button's click makes the mark
- **THEN** `verbClicks` clicks with the right button

#### Scenario: The step and the Ui are left as they were

- **WHEN** `verbClicks` derives a gesture for a step whose `hint.keepTrack`
  shrinks the step as it is followed
- **THEN** the step the midend holds, and the player's `Ui`, are unchanged by
  the derivation

### Requirement: The midend SHALL refuse a hint on a finished or wrong board before asking the game

Before it asks a game's `hint` for a plan, the `Midend` SHALL refuse with
`ALREADY_SOLVED` when the board's status is solved, and then with
`FIX_MISTAKES_FIRST` when the game's `findMistakes` reports anything, putting
what it reports on the same overlay Check & Save uses. The two SHALL be asked
in that order, because a finished board is not a wrong board. A game's `hint`
is then asked only about an unfinished board on which its `findMistakes`
finds nothing, and SHALL NOT write either refusal.

#### Scenario: Asking for a hint on a finished board

- **WHEN** a hint is requested, or played, on a board whose status is solved
- **THEN** the midend returns `ALREADY_SOLVED` and the game's `hint` is not asked

#### Scenario: Asking for a hint on a board with a mistake highlights it

- **WHEN** a hint is requested on an unfinished board for which the game's
  `findMistakes` reports a mistake
- **THEN** the midend returns `FIX_MISTAKES_FIRST`, the game's `hint` is not
  asked, and the next redraw shows the mistake overlay Check & Save populates

#### Scenario: A refusal unrelated to mistakes highlights nothing

- **WHEN** the game's `hint` refuses on a board with no mistakes
- **THEN** the mistake overlay stays empty and no cell is highlighted

### Requirement: The midend's two refusals are not a game's to give

`FIX_MISTAKES_FIRST` promises a highlight, which only the code that draws the
overlay can keep, so no game SHALL say it: it is not a `HintRefusal`. A status
is judged from the board alone, so every finished board's status is solved, and
`ALREADY_SOLVED` is the midend's alone and not a `HintRefusal`.

#### Scenario: A game returns one of the midend's refusals

- **WHEN** a game's `hint` returns `ALREADY_SOLVED` or `FIX_MISTAKES_FIRST` as
  its error
- **THEN** the program does not typecheck

### Requirement: The midend does not refuse a hint on a lost board

The midend SHALL NOT refuse a hint on a lost status, because what a lost board
has to say is its game's: the hint refuses there in the game's own words, or in
the engine's for a game that has none.

#### Scenario: A hint is asked past Flood's move limit

- **WHEN** a hint is requested on a Flood board past its par
- **THEN** the midend asks the game's `hint`, which leads home

### Requirement: The hint walk asks findMistakes at every position

Because the cross-game hint walk asks `hint` directly, it SHALL also ask
`findMistakes` at every position it reaches, as the midend does, and fail if it
reports anything. That is what holds a game's `findMistakes` to a sound board
and a hint to never leading the player into a mistake.

#### Scenario: A hint walk meets a mistake

- **WHEN** following a game's hints reaches a position its `findMistakes` flags
- **THEN** the walk fails, naming the seed and the move

### Requirement: A hint refusal SHALL be one of the collection's own

`HintResult`'s error SHALL be a `HintRefusal`: the union of the literal types
of the collection's refusal constants, plus a sentence made by
`markedDeadEnd`, the named escape. A game SHALL NOT be able to return a
sentence of its own wording. The type is of literals, so a string spelling a
constant's text exactly is that constant to it, and the player reads the same
sentence.

#### Scenario: Two games refuse for the same reason

- **WHEN** two games decline to hint because no further move can be deduced
- **THEN** the player reads the same sentence in both

#### Scenario: A new phrasing cannot arrive unnoticed

- **WHEN** a game's `hint` returns a sentence that is neither a refusal constant
  nor made by an escape
- **THEN** the typecheck fails

### Requirement: The refusals distinguish the situations a player must tell apart

The set of refusals SHALL distinguish, at minimum: the board is inconsistent
but no individual entry can be shown to be wrong; deduction has run out; a
bounded search is past its reach; for a game that teaches no technique, no move
would help; and the game is over. The help teaches "there is a mistake on the
board" and "deduction has run out" as a pair whose responses are opposite, and
a player cannot learn a pair whose members are worded differently in each
puzzle.

#### Scenario: A board inconsistent with nothing to highlight

- **WHEN** a board `findMistakes` passes is still inconsistent, with no entry
  provably wrong
- **THEN** the game's `hint` refuses with the message that asks the player to
  undo, not with one pointing at a highlight

### Requirement: A contradiction no entry can be blamed for is refused as one to undo

Where a hint's deduction contradicts itself on the board it is handed, which
the mistake check has passed, and that check has no answer to say which entry
is wrong, a hint that refuses SHALL refuse with `CONTRADICTION_UNLOCALIZED`,
and never `DEDUCTION_EXHAUSTED`: the board is not sound, no highlight will
come, and the player can only undo or clear what they are unsure of. Whether
the steps deduced before the contradiction are given first is the game's.

#### Scenario: A board the game's solver does not finish

- **WHEN** the player's entries contradict each other on a board the game's
  solver does not finish from its clues, so that `findMistakes` has no answer
  to compare them with and flags nothing
- **THEN** a hint that gives no step is refused: "These entries contradict
  each other, so one of them must be wrong. Undo, or clear the ones you are
  unsure of."

#### Scenario: Steps deduced on the way to the contradiction

- **WHEN** a game's deduction forces steps from such a board before it
  contradicts itself
- **THEN** the game gives those steps or refuses outright, as its own spec
  says, and where it refuses the refusal is this one

#### Scenario: Check & Save at such a position

- **WHEN** the check asks the hint whether that position is a dead end
- **THEN** `isDeadEnd` answers yes of the refusal

### Requirement: Every refusal says whether it is a dead end

Every refusal SHALL say whether it is a dead end (`isDeadEnd`): whether its
advice is to go back. The verdict of each kind SHALL be stated in a table typed
over every kind, so a kind added without one fails the typecheck, and the
conformance check SHALL hold each kind's verdict to whether its sentence tells
the player to undo.

#### Scenario: A kind whose verdict disagrees with its advice

- **WHEN** a refusal kind is called a dead end while its sentence does not tell
  the player to undo, or the reverse
- **THEN** the conformance check fails

### Requirement: The refusal kinds' dead-end verdicts

A contradiction, a game that is over, and nothing found that finishes from here
SHALL be dead ends. Deduction run out, a search past its reach, no move worth
making, a puzzle that cannot be reasoned about, and a game ID that came without
its solution SHALL NOT be.

#### Scenario: Deduction runs out on a sound board

- **WHEN** a hint refuses because deduction has run out
- **THEN** `isDeadEnd` answers no, since the advice is not to go back

### Requirement: An escape names a dead end only one puzzle has

The escapes are for a dead end only one puzzle has, where naming it is the
substance of the hint (Inertia's dead ball, Pegs' cut-off pegs), and are dead
ends by construction. A sentence two games pass through them is a situation the
collection has, and SHALL become a kind.

#### Scenario: A game's own dead end shared by a second game

- **WHEN** two games pass the same sentence to an escape
- **THEN** the conformance check fails, asking for a kind

### Requirement: The conformance check reads every escape call

The conformance check SHALL find the escapes' calls by their shape, read a
template's words with each substitution as a hole (a `markedDeadEnd`'s through
its `phrase` template), and fail a call whose sentence it cannot read or which
does not tell the player to undo.

#### Scenario: A kind spelled out through the escape

- **WHEN** a game passes a refusal constant's text to an escape
- **THEN** the conformance check fails

### Requirement: The check asks the hint whether a position is a dead end

The `Midend` SHALL offer `check()`, the one check behind Check & save and Check
without saving. It SHALL ask `findMistakes` first, displaying any mistakes. On
a board with none, it SHALL ask the game's `hint` for its verdict, showing no
hint, and report a refusal `isDeadEnd` calls a dead end with its sentence. Any other board SHALL be reported solvable or unsettled
("The check says a board is solvable wherever anything shows it").

#### Scenario: A dead end findMistakes cannot see

- **WHEN** `check()` runs on a board `findMistakes` passes and the game's hint
  refuses it with a dead end (Bricks' wrong-but-legal mark, Pegs' cut-off peg)
- **THEN** the verdict is a dead end, carrying the hint's sentence

#### Scenario: Past the search's reach

- **WHEN** the hint refuses with `SEARCH_OUT_OF_REACH`, and Solve finds no way on
- **THEN** the verdict is unsettled

#### Scenario: A sound board shows no hint

- **WHEN** `check()` runs on a board the hint has a plan for
- **THEN** no hint step is displayed

### Requirement: A check computes a hint only where the answer is not known

A solved board, and one a stored hint plan still leads on from, SHALL NOT cost
a hint computation in `check()`. The verdict, not the marks, SHALL cross the
worker boundary: the canvas is painted in the worker.

#### Scenario: A check on a solved board

- **WHEN** `check()` runs on a solved board
- **THEN** the verdict is sound and the game's `hint` is not asked

### Requirement: A dead end may mark its cause

`markedDeadEnd(words)`, which a game's hint can return, SHALL be a dead end
whose sentence is its words' text and whose references name the elements that
cause it. While it is the answer on display, from a Hint press or a check, the
midend SHALL pass it to `redraw` as `deadEnd`, never together with a hint step,
and SHALL clear it on the transitions that clear the mistake overlay.

#### Scenario: A cut-off peg is outlined

- **WHEN** Check & save runs on a Pegs board with a peg nothing can reach
- **THEN** the save is refused with the hint's sentence and the cut-off peg is
  outlined until the next move

### Requirement: The binding walk holds a marked dead end to its frame

The binding walk SHALL hold a marked dead end's words to the frame as it holds
a step's: every element named is drawn and nothing else is.

#### Scenario: A renderer that ignores the dead end

- **WHEN** a game returns a marked dead end but its `redraw` paints marks only
  from the hint step
- **THEN** the binding walk reports each named element as not drawn

### Requirement: A hint step's words SHALL be built from their parts

A hint step's words SHALL be a `Sentence` (`src/engine/contract/hint-words.ts`), which
only the engine's `sentence` (and its shorthand `so`) and `unshaped` make, so a
game hands over a step's words as parts and not as one string: what to look at,
an optional consequence that follows from it, the move, an optional subgoal,
and the relation of the move to the rest.

#### Scenario: Words cannot skip the parts

- **WHEN** a game writes a step whose words are a bare `phrase`
- **THEN** the program does not typecheck

### Requirement: The engine writes the words that join a sentence's parts

The engine SHALL write the words that join the parts, one fixed form per
relation:

- *forced*: "L, so M." and, with what follows, "L, so F: M.";
- *one of several*: "L. One of them: M.";
- *answers a danger*, in the game's words for how: "L. One way to save it: M.";
- *effect*, a move no rule forces, narrated by what it does: "L. M: E.";
- *sequence*: "L. First, M.", then "Next, L, M." and "Last, L, M.";
- *again*, a journey's later leg: "…and M, for B.".

#### Scenario: A forced deduction joins its parts with "so"

- **WHEN** a game hands over a look and a move with the forced relation
- **THEN** the step's words read "<look>, so <move>." with the first letter
  capitalized, and carry every mark both parts name

#### Scenario: A move that is one of several is not concluded with "so"

- **WHEN** a searching game offers a move other moves would serve as well
- **THEN** its relation is one of several, or answers a danger, and its words do
  not join the move with "so"

### Requirement: A step's sentence opens with what the player can spot

The look a game hands `sentence` SHALL be the indication: what a player can
spot on the board that the reasoning starts from. A move that is forced, one
of several, or the answer to a danger SHALL have one. The engine SHALL write
it ahead of the move in every form, behind only a subgoal's prefix and a
sequence's "Next" or "Last", so a step reads from indication through reasoning
to conclusion. The *again* relation, a journey's later leg, takes none: its
indication is its first leg's.

#### Scenario: A forced step handed no look

- **WHEN** a game hands `so` a move and no look
- **THEN** `sentence` throws, and no step is made of it

#### Scenario: A later leg handed a look of its own

- **WHEN** a game hands the *again* relation a look
- **THEN** `sentence` throws: the leg's words are its move and what it is for

#### Scenario: A forced step that carries a subgoal

- **WHEN** a forced step also carries a subgoal
- **THEN** its words open "Working on" the subgoal, and the look is the first
  thing after the colon

### Requirement: A subgoal prefixes any form of sentence

A subgoal SHALL prefix any form as "Working on A:", or as "Working on A," where
the words after it open on a sentence with a colon of its own, so that no
sentence holds two colons. The *serves* relation, a move toward a subgoal,
SHALL be written by the engine as "Working on A: M.", and a subgoal with the
*effect* relation and no look as "Working on A, M: E.".

#### Scenario: A step serves a stable subgoal

- **WHEN** a game hands over a subgoal and a move with the serves relation
- **THEN** the step's words read "Working on <subgoal>: <move>."

#### Scenario: A subgoal and an effect, with no look

- **WHEN** a game hands over a subgoal, a move and an effect, and no look
- **THEN** the step's words read "Working on <subgoal>, <move>: <effect>."

### Requirement: A step that cannot take the parts is a declared exception

A step whose words cannot take the parts SHALL be declared an exception of one
of the engine's kinds (`bare`, `setup`, `evident`), and the hint-quality walk
SHALL check each kind's property on the step: a bare step names only ring
marks, a setup step names no outline or stripes, an evident step names a ring.

#### Scenario: An exception is declared and checked

- **WHEN** a step's words are declared `bare`
- **THEN** the hint-quality walk fails the step if its words name any outline
  or stripes

### Requirement: A forced step in a searching game says its rivals lost

In a game whose hint searches (it plans by sliding search or can refuse with
`SEARCH_OUT_OF_REACH`), a forced step SHALL say its rivals were judged lost,
and the hint-quality walk SHALL fail one that does not.

#### Scenario: A searching game concludes with "so" over unjudged rivals

- **WHEN** a searching game's forced step does not say its rivals were judged
  lost
- **THEN** the hint-quality walk fails the step

### Requirement: A step's words can leave the move to the board

A step's words can leave the move to the board through the engine's `MOVE`
mark: a ring on the step's own move, which the game's renderer SHALL draw as it
draws any move.

#### Scenario: A move left to the board is still bound

- **WHEN** a step's move is named only by words on the `MOVE` mark ("go back
  for it")
- **THEN** the game's renderer rings the step's move, and the binding walk
  finds the mark drawn

### Requirement: A searched move's rivals SHALL be judged through the engine

The engine SHALL provide `judgeRivals` (`src/engine/hint/rival-judging.ts`): given
the rivals of the move a hint offers, an allowance counted in positions, and
the game's judge of one rival (finishes, lost, or unsettled), it SHALL return
the verdicts and the claim they allow, with the relation that claim's sentence
uses. The judge, the rivals a game chooses to judge, and what a step says when
nothing is settled SHALL stay the game's.

#### Scenario: An unsettled rival is not claimed

- **WHEN** some rivals are unsettled and none is lost
- **THEN** the claim says nothing about the rivals, and carries no relation

#### Scenario: One allowance is shared

- **WHEN** the judging of the first rivals uses up the allowance
- **THEN** the rivals after them are judged with what is left, which is nothing

### Requirement: Only judgeRivals concludes a searched move with so

The relation that concludes a move with "so" over its rivals SHALL be made only
by `judgeRivals`, and only when every rival was judged lost or there was none,
so that a game cannot write it beside rivals nobody judged.

#### Scenario: Only a judging that lost every rival says "so"

- **WHEN** every rival is judged lost
- **THEN** the claim is that only the offered move remains, and its relation is
  the forced one
- **AND** when some rival finishes, the relation offers the move as one of
  several

### Requirement: A hint step SHALL name the rung it speaks

Every hint step SHALL carry `rung`, the id of the deduction it is, and every
game's hint SHALL declare `hint.rungs`, the list of every rung a step of its
hint can be, each once. A step's rung SHALL be one of its game's
`hint.rungs`. `HintStep` and `Game` SHALL be typed by the game's rung union, so
that a game whose steps are typed by its list fails to compile when a step is
stamped with an id the list lacks.

#### Scenario: A reason kind missing from the list

- **WHEN** a game's hint gains a reason kind and its rung list does not
- **THEN** the game does not typecheck, at the line that stamps the step

#### Scenario: A hinted game without a list

- **WHEN** a game's hint lists a rung twice
- **THEN** the hint-quality suite fails, naming the game

#### Scenario: A step of a rung the list lacks

- **WHEN** the hint-quality walk meets a step whose rung is not in its game's
  `hint.rungs`
- **THEN** it fails, quoting the step's sentence

### Requirement: A rung is the deduction at the grain the game names it

A rung is the deduction, at the grain the game's solver or plan already names
it: the kinds of its reason union, or the branches of a hint that deduces
nothing. The legs of one journey SHALL share their firing's rung. Two wordings
of one deduction SHALL NOT be two rungs. A rung id is not player-facing: no
sentence, help page, save or game ID SHALL hold one.

#### Scenario: One deduction is worded two ways

- **WHEN** a game words one deduction differently on two boards
- **THEN** both steps carry the same rung

### Requirement: Whatever asks which deduction a step is reads its rung

Whatever needs to know which deduction a step is SHALL read `rung`, and SHALL
NOT match the step's sentence to find out: the pins a game's tests read, the
narration ledger, and a render scenario that walks a plan to a step. That SHALL
NOT stop a test asserting what a step's sentence says where the wording is the
thing under test.

#### Scenario: A pinned step's sentence is reworded

- **WHEN** the sentence of a step a test pins is reworded
- **THEN** the pin still finds the step, because it reads the rung

### Requirement: The solver and the hint are two projections of one deduction engine

A logic game's deductive solver and its hint SHALL be two projections of one
deduction engine. The generator runs the techniques to a fixpoint and SHALL
accept a board only when they fully solve it; the hint runs the same
techniques a firing at a time. Deductive completion implies uniqueness, so
no separate uniqueness pass SHALL be required. The difficulty grade SHALL be
the highest **tier** reached, never a technique's position in the ladder.

#### Scenario: A board is graded by tier and not by position

- **WHEN** the techniques solve a board, and the last technique in the ladder
  that fired declares a lower tier than an earlier one that fired
- **THEN** the board's grade is the higher tier

### Requirement: A hint is deduced from the board in play

The `Midend` SHALL hand `Game.hint` the state in play and its `Ui`, never the
board as dealt, and the hint SHALL make its plan from it: an entry the player
placed is never a step, and a step may rest on it. Which marks a step may rest
on, and a step drawn from the clues alone, are the game's to state.
`deduceHintPlan` SHALL deduce on the board it is handed and copy nothing. Of
pencil notes: `engine-candidate-hints`, "A hint deduces from the notes only
where the mistake check vouches for them".

#### Scenario: A right entry the deduction had not reached

- **WHEN** the player makes an entry that is right and that the opening plan
  comes to only after other steps, and then asks for a hint
- **THEN** no step of the new plan makes that entry, and a step may rest on it
  before the steps the opening plan put ahead of it

#### Scenario: A plan in hand when the board changes

- **WHEN** a hint is asked again after moves that left the stored plan
- **THEN** the plan is deduced afresh from the board as it now stands, and not
  continued from the board the first plan was made on

#### Scenario: A mark the hint has not proved

- **WHEN** the player sets a mark their game's hint does not take on trust, as
  a Mines flag is, and asks for a hint
- **THEN** the hint's first step reads as it would without the mark

### Requirement: A recomputed plan continues the plan it replaces

`deduceHintPlan` SHALL keep nothing between calls and SHALL ask the game for
one firing at a time from the working board, so a plan is a function of the
board it is handed. A game on it SHALL give a `next` whose firing depends on
that board alone, found by a scan in a fixed order. A plan made again once the
board holds what the last one's first firing made then begins with its second,
and proposes nothing that contradicts a step already followed.

#### Scenario: A step followed, undone and made again

- **WHEN** the player follows a plan's first step, undoes it, which clears the
  plan, makes the same move again and asks for a hint
- **THEN** the new plan's first step is the earlier plan's second

#### Scenario: A plan cut at its cap

- **WHEN** a plan was cut at the game's plan cap, its steps are played, and a
  hint is asked again
- **THEN** the new plan begins with the firing the cap cut off

### Requirement: The hint-resume walk excuses the games that can say a search ran out

Which games the hint-resume walk excuses its completion promise SHALL be a
population apart from a sweep's cost exemption (`testing`), `SEARCH_REACH_GAMES`: the games whose own code names
`SEARCH_OUT_OF_REACH`, the refusal that admits a search ran out, or hands a
search's outcome to `searchRefusal`, which names it for them. A game can
search without the slide planner, so the excuse SHALL NOT be keyed on the
planner.

#### Scenario: A game that searches without the slide planner may refuse past its reach

- **WHEN** a game's hint can say `SEARCH_OUT_OF_REACH` from a search of its own
- **THEN** the hint-resume walk excuses it by the same derivation, and its ledger
  entry is required before the guard passes

### Requirement: An excused game's reason and remaining cover are recorded per member

The reason a member is excused, and the test that still covers its largest
board on every commit, SHALL be recorded per member, with the derivation
asserted to be exactly the ledger, so a game that later joins the mechanic
fails the guard until someone writes that sentence.

#### Scenario: A newly enrolled game has no ledger entry

- **WHEN** the derivation enrolls a game the ledger does not name
- **THEN** the ledger's equality assertion fails until its entry names what
  covers its largest board

### Requirement: Auto-Hint stops when a step throws

Auto-Hint SHALL stop when a step's hint throws, so the error reaches the app's
reporter and the loop is not left marked active with nothing driving it.

#### Scenario: Auto-Hint meets a thrown step

- **WHEN** Auto-Hint is running and a step's hint throws
- **THEN** Auto-Hint stops and the error propagates to the app's reporter

### Requirement: A hint step changes what the board draws

Every step of a hint's plan, reached by following the plan from the board it
was made for, SHALL change what the board draws: the frame with no hint on
display, or the frame with that step on display. A change to the state that
neither frame shows is not one. The cross-game walk SHALL hold every hinted
game to it on the boards it walks.

#### Scenario: A link the board already holds

- **WHEN** a plan's step asks for a move that leaves both frames as they were,
  as a Signpost link between two numbers the board has already linked
- **THEN** the walk fails on that step, naming the board and the sentence

#### Scenario: A mark shown only for the square in focus

- **WHEN** a step rules a set out of a Subsets cell, which the tally strikes
  through only while that cell is looked at
- **THEN** the step passes, since the frame with the step on display changes

### Requirement: Check & Save names a wrong entry in every game

A game with `findMistakes`, `solve` and a hint SHALL report through
`findMistakes` an entry the board's answer contradicts, whether or not the
entry breaks a rule. A cross-game guard SHALL hold this by playing gestures
chosen blind on a dealt board of each such game, and SHALL state which games
its gestures made no wrong entry in.

#### Scenario: An entry that is wrong and breaks no rule

- **WHEN** one gesture's moves, played on a game's solved board, leave it
  unsolved, and from the position the gesture reached the hint cannot finish
  the board
- **THEN** `findMistakes` reports something there, or the check refuses in
  words of the game's own that name the cause, and the guard fails otherwise

#### Scenario: A game the gestures enter nothing wrong in

- **WHEN** no gesture makes a wrong entry in a game
- **THEN** the guard fails unless its ledger names that game with the reason

### Requirement: A hint finishes a board from a right entry made out of order

On a tier that allows no trial and error, a game with `findMistakes`, `solve`
and a hint SHALL finish the board by hints from any position with no mistake
on it. A cross-game guard SHALL hold this on a dealt board of each such game,
from the positions blind gestures leave and from steps of the opening plan
played out of their order, and SHALL fail where it reached no such position
in a game.

#### Scenario: A step of the plan played first

- **WHEN** one step of the opening plan, or two, is played on the opening
  position and `findMistakes` reports nothing there
- **THEN** hints asked from that position end on a solved board, and the
  guard fails on a refusal or a throw

#### Scenario: A gesture that enters something right

- **WHEN** a blind gesture's moves leave the solved board solved and the
  position it reached has no mistake
- **THEN** hints asked from that position end on a solved board

#### Scenario: A game no step could be played early in

- **WHEN** no step of a deducing game's opening plan gives a position with no
  mistake when played out of its order
- **THEN** the guard fails

### Requirement: A clue named with its area is marked on its own square

Where a hint step's words name a clue and the mark drawn for that reference
covers more than the clue's own square, the reference SHALL also draw a mark
on the clue's own square. That mark SHALL lie inside the square's border, so
that it shows where the step rings the square too, and SHALL be legible on
every surface the clue can be drawn on. A value names a square only where one
square is marked for it.

#### Scenario: The named number's square is one the step decides

- **WHEN** a Mosaic step names a number, outlines its block and rings the
  number's own square
- **THEN** the number is circled inside the ring

### Requirement: Two squares of one name are told apart by where they sit

Where one sentence names two or more squares by the same words, each SHALL be
named with its position among them, through `apartByPosition`: upper and
lower, left and right where they are level, its corner where they stand in two
rows and two columns, top, middle and bottom or left to right for three or
four, and an order from the top or the left for more. A square whose name no other in the sentence shares
SHALL keep it bare.

#### Scenario: Two numbers of one value in one row

- **WHEN** a step reasons from two 7s in the same row and a 4
- **THEN** its words name "the left 7", "the right 7" and the 4 by its value
  alone

#### Scenario: Three numbers of one value down the board

- **WHEN** a step reasons from three 2s, no two of them level
- **THEN** its words name "the top 2", "the middle 2" and "the bottom 2"

### Requirement: Marks a placement brings are no step's, and end the plan

With the `auto-cross` preference on, a hint step SHALL be judged by the
player's move alone, never by the marks it brings. A plan SHALL end with its
first step whose move brings marks, since the steps after it were planned
without them, and the next hint SHALL be planned from the board they leave.

#### Scenario: A hinted placement

- **WHEN** the preference is on and the player makes the placement a step
  asks for
- **THEN** the step is completed, the marks are brought, and the next hint
  is planned from the board with them

### Requirement: A hint asked while an executed step animates shows the next step

When `midend.hint()` is called while the move of a step `executeHint` played
is still animating, the midend SHALL first settle that step, as its landing
would, and then display the step after it. The landing SHALL NOT hide the step
so displayed, so the Hint control never offers to explain or apply a step that
is not shown.

#### Scenario: Two quick presses

- **WHEN** a player presses Apply the hint and presses Hint again while the
  applied move is still animating
- **THEN** where to look for the next step is shown, it is still shown once
  the move lands, and pressing the control again explains that step

### Requirement: The midend can draw a displayed step without one reference's marks

The midend SHALL send a displayed step's words as spans, each with the index of
the reference it is, and SHALL take one of them to hide. While one is hidden,
it SHALL draw the step with that reference naming nothing and every other
reference as it was. The hiding SHALL belong to the step it was set on and end
when another step is displayed.

#### Scenario: A hidden reference is drawn without its marks

- **WHEN** a step's words name a ring and an outline and the frontend hides
  the ring's reference
- **THEN** the step the renderer is given names the outline and no ring, and
  its explanation is unchanged

#### Scenario: The hiding ends with its step

- **WHEN** a reference is hidden and the player's move completes the step
- **THEN** the next step is drawn with every mark

### Requirement: A hint's reference names a thing and its mark

Every reference in a hint step's words SHALL be a noun phrase for a thing on
the board, and SHALL say which mark it is: by its role's word, by a value only
one marked thing has, by a phrase the game's legend teaches for the role, or as
"this" with a noun, or a relation to a named thing, that no other reference in
another role shares. A bare "here", "this" or "it", or a clause, SHALL NOT be
a reference. The hint-quality walk SHALL hold every bound game's steps to it.

#### Scenario: Tracks names the square it decides

- **WHEN** a Tracks step reasons that a square without track would leave its
  row short
- **THEN** its words name that square with its mark's word, so the sentence
  can be read against the board without pressing a pill

#### Scenario: The verb is outside the reference

- **WHEN** a step concludes that the squares it rings must be mines
- **THEN** its reference says "the ringed squares", and "must all be mines" is
  outside it

### Requirement: An evidence area is outlined, never washed

An evidence area SHALL be outlined and never washed, in every game: its cells
carry what the player reads, and even an empty cell's surface is part of its
premise. An outline in the outline ink reads on any content once the engine
edges it, where a wash in that ink would cover the cell.

#### Scenario: Evidence cells that hold nothing

- **WHEN** a step reasons from cells that hold nothing, as Light Up's unlit
  squares
- **THEN** they are outlined, and keep their own surface

### Requirement: A search for whether a position can still finish is the engine's

A game whose hint proves a position lost by searching every line from it
SHALL do so through one engine helper, which owns the memo of positions
proved lost, the budget in positions and the request's allowance. The game
SHALL supply only its moves, their order, a position's key, when it is
finished and its cheap lost-at-a-glance cut.

#### Scenario: Two games prove loss through the helper

- **WHEN** Pegs or Same Game proves a position lost
- **THEN** the proof is the engine helper's, and no game keeps a memo of
  lost positions of its own

### Requirement: A permutation puzzle's staged plan is the engine's

A game whose hint places pieces in reading order, keeping the placed ones, by
moves that permute cells the same way on any board SHALL plan through one
engine planner. The game SHALL supply only its moves, with any turn they give
a piece, its board and its finished board. The planner SHALL own the library
of sequences that leave placed cells alone, the per-stage tables, the
remainders and the rank that falls on every hinted move.

#### Scenario: Twiddle plans through the engine

- **WHEN** Twiddle's hint plans from any board
- **THEN** the plan is the engine planner's, and Twiddle's own code holds only
  its moves and its narration

#### Scenario: Pieces that turn where they stand

- **WHEN** a move turns a piece it leaves in place, as Twiddle's odd block
  turns its center with orientation on
- **THEN** the library still holds three-piece cycles, twists and parity
  products that leave the placed cells alone, and a hint on 4×4 or 5×5 with
  a block of 3 leads on to the solved board

### Requirement: An edge a hint names is the engine's mark

The engine SHALL provide the mark kind for an edge between two squares, keyed by its edge number, and the drawing of a hint on it: the line or cross the step asks for in the hint color, and an outlined edge in the outline's color. A square-grid edge game SHALL draw its hint edges through it, declaring only how its own line and cross are drawn.

#### Scenario: One edge named from either side is one mark

- **WHEN** a step's words name an edge from the square on each side of it
- **THEN** the step marks one edge, and the frame draws it once

### Requirement: A deduction ladder's hint plan continues from its latest steps

The walk that finds a deduction ladder's hint plan SHALL take, at each step, a firing that continues from what its latest steps wrote where one is available at no harder a tier than the ladder's order would fire, the rung order breaking ties, and otherwise the first firing of the first rung that has one. Each technique SHALL offer its firings with what each reads and writes, keyed on what the player follows; a firing writing nothing keyed SHALL leave the plan where it was.

#### Scenario: A plan never reaches for a harder tier to continue

- **WHEN** an easy firing is available across the board and only a harder one continues from the latest step
- **THEN** the plan takes the easy firing

#### Scenario: A Path plan finishes the line it is working on

- **WHEN** a Path plan has drawn a line from the 3 and the crosses beside that line and the join of the 3 follow
- **THEN** the plan takes them before any step on another number's line

### Requirement: A word that points at a place on the board is a reference

Building a hint sentence SHALL refuse a literal "here", or a "there" that names a place, outside a reference to a mark, naming the word. A "there" that opens "there is", "there are", "there's" or "there would be" SHALL build.

#### Scenario: A bare "here" refuses to build

- **WHEN** a hint sentence is built with the literal words "a line here would" outside a reference
- **THEN** building it throws, naming "here"

#### Scenario: "There is" builds

- **WHEN** a hint sentence is built with the literal words "there is only one way left"
- **THEN** it builds

#### Scenario: The place said as a reference builds

- **WHEN** a hint sentence says "a line on [this edge] would", the edge a reference to its ring
- **THEN** it builds

### Requirement: A note a step rules out is struck

The engine SHALL own a fourth mark role, the strike, with the noun "strike"
and the adjective "struck": a candidate note a step rules out SHALL be marked
by an X the engine draws, one size for every note of a board and inside its
cell, and SHALL NOT be ringed, nor ring the cell it sits in. A cell whose
notes a step strikes, where its words name it, SHALL be outlined, or striped
where an outlined region already holds it.

#### Scenario: An elimination strikes its notes

- **WHEN** a candidate game's step rules out 8 and 9 in a cell
- **THEN** each of the two notes has an X through it in the strike's
  reference color, and the cell has no ring
- **AND** the notes keep the size they have without a hint

#### Scenario: The cell a strike's premise names is outlined

- **WHEN** a Keen step reads "No way to make this cage multiply to 4 puts 4
  in this cell, so the 4 must go"
- **THEN** "this cell" is outlined in a reference color of its own, and "the
  4" is the X on the note
- **AND** pressing "this cell" points its leader at the cell's outline, not
  at the X

#### Scenario: A struck cell on an outlined sightline is striped

- **WHEN** an Undead step reads "This sightline's 1 and 1 leave no room for a
  ghost or vampire in this cell"
- **THEN** "this cell" is striped, since the sightline's outline already
  holds it

#### Scenario: An element that cannot be ringed round is not ringed

- **WHEN** a game asks for a ring around an element whose content leaves no
  room for a round one
- **THEN** drawing the ring throws, naming the element, and the game pads
  its content or marks that element with another role

#### Scenario: A game asks for a ring

- **WHEN** a hint step rings a cell, a note, an edge, a span or a piece
- **THEN** the mark on the board is a circle or a pill around that element
- **AND** nothing else in the frame is drawn in the ring's ink

#### Scenario: Ring and outline differ in shape

- **WHEN** a step rings one square and outlines another of the same size
- **THEN** the ring is round and the outline has square corners, so the two
  are told apart without their colors

### Requirement: A ring is called ringed, and no game names it otherwise

A ring reference SHALL use "ringed" as its role's word in every game, the
legend's term for what a step decides; every ring is round and the engine's,
so no game SHALL teach another phrase for it.

#### Scenario: Flood's ring is ringed

- **WHEN** a Flood step names the squares a fill would join
- **THEN** it calls them "the ringed squares", and each is drawn with a round
  ring

### Requirement: A move's shape is shown inside its ring

Where a game shows the shape its move will take (a line or a cross on an
edge, a bridge across a span), that shape SHALL be drawn inside the element's
ring and within it, and SHALL NOT stand in for the ring.

#### Scenario: An edge step echoes its line

- **WHEN** a Tracks or Path step asks for a line on an edge
- **THEN** the edge is ringed by a pill, and the line is drawn inside the pill

### Requirement: A ring is round, crosses no number, and only the engine draws one

Every mark in the ring role SHALL be round, as round as the element's content
allows and never rounder than a corner radius of a third of its short side
less, and SHALL NOT cross any text: not the element's own, notes included,
and not a neighbor's. A ring on a cell SHALL be centered on it. The engine
SHALL draw it, and a game SHALL have no way to draw in the ring's ink but the
engine's ring, so "ringed" names a round mark in every game.

#### Scenario: A ring clears the content

- **WHEN** a step rings a cell holding a digit or pencil notes
- **THEN** no stroke of the ring, nor its edge, crosses the cell's text, nor
  the text of a neighbor it reaches past the cell into
- **AND** a cell with nothing at its corners is ringed by a circle

#### Scenario: A placement rings the whole cell, round its notes

- **WHEN** a step places a value in a cell that shows notes and a cage clue
- **THEN** the cell's ring is centered on the cell and goes round every one
  of its notes and its clue, crossing none of them

#### Scenario: A cell's text leaves a ring room

- **WHEN** a cell shows notes, whether or not the step rings it
- **THEN** its notes and its clue lie inside the box a ring centered on the
  cell leaves, in every frame, so a hint does not move them
- **AND** a cell with a clue shows its notes at the size and on the rows of a
  cell without one

### Requirement: A reference's marks are on the thing its words name

A reference SHALL mark the thing its words name, so that pressing it shows
that thing. A deictic ("this cell", "the struck note") SHALL NOT be built
over an element drawn inside another, such as a note in its cell, which is
named by its value. Redrawing a reference SHALL change only its role, never
the elements it marks.

#### Scenario: A deictic over a note is refused

- **WHEN** a sentence is built with `mark.this` or `mark.the` over a note
- **THEN** building it throws, and the note is named by its value ("the 4")

#### Scenario: A remark keeps the elements

- **WHEN** the candidate walk redraws a premise's "this cell" for a strike
- **THEN** the reference is an outline on the same cell, in the same words

### Requirement: A role's word singles its mark out

A reference that says its role's word on a bare noun ("an outlined cell")
SHALL NOT share its sentence with another reference in that role, said with
the same noun, that marks other elements. Another noun, value or modifier
tells them apart ("the outlined tent", "another outlined cell").

#### Scenario: The wing names its ends beside the outlined struck cell

- **WHEN** a wing strikes in a cell with notes
- **THEN** its sentence reads "another outlined cell in line with this cell",
  since "this cell" is outlined too

### Requirement: A reference is measured by the marks it takes away

When the app measures a reference's marks by drawing the board with and
without it, a pixel that the hint inks cover more without the reference
SHALL NOT count as its mark: that is another mark drawn in its absence.

#### Scenario: Two touching outlines

- **WHEN** two outline references mark adjacent cells, joined into one
  contour
- **THEN** each reference's repainted color lies only on its own cell's
  sides, and none is painted where the shared side would be

#### Scenario: A striped reference is pressed

- **WHEN** the player presses "this cage" on a Keen cage step
- **THEN** a leader runs from the pill to the nearest of the cage's stripes,
  although stripes are drawn translucent

### Requirement: A reference declares a fact the board does not show

A reference whose words claim something about every placement of some element
SHALL be declared derived, as one fact or as one fact for each unit it names.
A step's depth SHALL be the number of facts its words name this way. A claim
the board shows, such as a clue's value or a note the player wrote, SHALL NOT
be declared.

#### Scenario: A step's depth is read off its words

- **WHEN** Rectangles' hint speaks a fit, reach, overlap or line step
- **THEN** its depth is 0, 1, 1 or 2, and a starve step's is one for each clue
  it would starve and each square it would strand

#### Scenario: A journey's later leg is not measured

- **WHEN** a step's sentence has the `again` relation
- **THEN** the depth report sets it aside, since it rests on its first leg's
  reasoning

#### Scenario: A sentence that leaves its fact unsaid reads shallow

- **WHEN** Rectangles' line step names the square it would miss without saying
  that only it reaches that square
- **THEN** the depth report lists the step as no deeper than an Easy rung

### Requirement: Applying the hint on a wrong board clears its mistakes

When the hint is refused with `FIX_MISTAKES_FIRST`, applying it SHALL make a move that takes off every mistake the overlay shows, as one step of Undo. The engine SHALL build that move from each game's `clearMistakes`, which every game with `findMistakes` SHALL declare, and no game SHALL write it as a hint of its own.

#### Scenario: A line drawn out of order is taken off

- **WHEN** on a Path board a line joins two numbers that are not one apart, the hint is refused with `FIX_MISTAKES_FIRST`, and the hint is applied
- **THEN** the lines the overlay showed as mistakes are taken off, Undo puts them back, and the next hint is not refused for mistakes

### Requirement: Applying the hint at a dead end goes back to where the board can be won

When the hint refuses with a dead end (`isDeadEnd`), applying it SHALL undo to the latest earlier position of the board's current run that is not lost, has no mistake, is no dead end to the hint, and is not one Solve says nothing finishes from; else to the position the run began at. Redo SHALL put the moves back.

#### Scenario: A position proved dead is backed out of

- **WHEN** a move leaves a position the game proves nothing finishes from, and the hint is shown and then applied
- **THEN** the board is at the last position before it that is not proved dead, and Redo returns to the dead one

### Requirement: Applying the hint where deduction runs out reveals one piece of the answer

When the hint refuses with `DEDUCTION_EXHAUSTED`, `SEARCH_OUT_OF_REACH` or `NO_MOVE_WORTH_MAKING` on a board with an answer, applying it SHALL put one element of that answer on the board through the game's `revealOne`, which every game with a tier that allows trial and error SHALL declare. A game without it SHALL show the answer whole there instead.

#### Scenario: An Unreasonable board is led on

- **WHEN** on an Unreasonable board the hint says deduction has run out, and the hint is applied
- **THEN** one element of the answer is on the board, no mistake is, and the next press asks the hint again

### Requirement: Pressing Hint over and over finishes any board

From any position a player can reach, pressing Hint repeatedly, each refusal applied for its way forward, SHALL finish the board, in every game. A refusal with a way forward SHALL say what applying it does, and the Hint control SHALL offer to apply it. The exception is a board with no one answer (`PUZZLE_NOT_REASONABLE`, `SOLUTION_UNKNOWN`), which has nothing to be led to.

#### Scenario: A wrong board is finished by the hint alone

- **WHEN** a dealt board is played by random input, and Hint is pressed and applied until the board's status stops changing
- **THEN** the board's status is solved

#### Scenario: Past a search's reach

- **WHEN** a hint that searches refuses past its reach, and found a way from an
  earlier position of this board
- **THEN** applying it undoes the moves since the last such position, which Redo
  puts back

### Requirement: The toolbar Hint button walks where to look, why, and apply

The app shell's Hint control SHALL walk three beats over one hint step: show
where to look for it, then explain it, then apply it, built on
`midend.hint(true)`, `explainHint()` and `executeHint(true)`, without changing
any game's `hint()`. Applying SHALL be terminal: it SHALL NOT go on to the next
hint. Auto-Hint SHALL remain the way to play the whole remaining plan
unattended, each step shown whole.

#### Scenario: Three presses look, explain and apply

- **WHEN** the player presses Hint three times on a hinted game with no
  active plan, with no other interaction between presses
- **THEN** the first press shows where to look, the second shows the step's
  words and every mark, and the third applies that one step in slow motion,
  hides the plan, and shows a "Hint applied" confirmation

#### Scenario: A journey's later leg is shown whole at once

- **WHEN** the player presses Hint on a step that continues the journey the
  step before it began (`continuesPrevious`), or on a step whose words name no
  mark
- **THEN** the press shows the whole step and the next press applies it

### Requirement: The Hint control's label says its next beat

The Hint control's label SHALL say what its next press does: "Hint", then
"Explain the hint", then "Apply the hint", and "Thinking…" while a press is
still being answered. The keyboard's H SHALL be the same command, walking the
same beats.

#### Scenario: The label follows the beats

- **WHEN** the player presses Hint and the step is shown at where to look
- **THEN** the control reads "Explain the hint", and after the next press
  "Apply the hint"

### Requirement: A hint's first beat shows one mark, chosen by the engine

Where to look SHALL draw one mark of the step's own words
(`Narration.whereToLook`): the outline naming the fewest elements, or where
the words name no outline the fewest-element stripes, or else the ring, or
else the strike, with a ring on the step's move only where nothing else is
named. The status line SHALL say "Look here." and offer no reference to point
at. No game SHALL write anything for it: the midend draws the narrowed words
through the game's own renderer.

#### Scenario: Every hinted game shows one mark first

- **WHEN** a hint is shown at where to look in any game with a `hint()`
- **THEN** its drawn words name one mark, the frame differs from the board
  with no hint, and explaining shows the step's own words and every mark

### Requirement: A Hint press does the beat it is on

The orchestrating `Puzzle` SHALL keep the Hint control's beat: show, explain
or apply. A press on show SHALL run `midend.hint(true)` via the surface and,
if the show returns no refusal, move to explain where the midend shows where
to look, or to apply where it shows the whole step. A press on explain SHALL
show the whole step and move to apply. A press on apply SHALL return to show
and apply exactly the current step via `executeHint(true)`.

#### Scenario: Explaining moves to apply

- **WHEN** a Hint press on explain shows the whole step
- **THEN** the next press applies that step

### Requirement: A refused hint stays on where to look

A refused hint (mistakes present, already solved, nothing deducible) SHALL
show its banner and overlay and SHALL leave the beat on show, except a refusal
with a way forward, which moves it to apply.

#### Scenario: A refused hint does not arm the apply

- **WHEN** a Hint press is refused (for example, the board has mistakes)
- **THEN** the refusal banner and overlay are shown, and the next Hint press
  is still on the show path (it does not apply a step)

### Requirement: Any other action returns the Hint control to where to look

The beat SHALL return to show on any user action between two Hint presses: a
move (key or pointer), undo, redo, solve, restart, new game, checkpoint load,
loading a saved game, deletion, or starting Auto-Hint. A key or pointer press
that leaves on display the step the beat is about, shown as it was (at where
to look, or whole), SHALL keep the beat: moving a cursor or putting a square
in focus is no reason to show the step again from where to look.

#### Scenario: An intervening action re-arms the show

- **WHEN** the player presses Hint (showing where to look, or the whole
  step), then performs any other action (e.g. a move or undo), then presses
  Hint again
- **THEN** the next press shows where to look for the now-relevant step and
  does not explain or apply a stale one

#### Scenario: A press that leaves the step keeps the beat

- **WHEN** the player has a Subsets step explained, the control reading
  "Apply the hint", and presses another square's badge
- **THEN** the step's sentence and marks stay, the control still reads "Apply
  the hint", and the next press applies the step

### Requirement: A hint names a state by the rules and a piece by its shape

A hint sentence SHALL name a cell's state by the word the puzzle's rules use
("shaded", "clear") and a piece of the two-state pair by its shape's word, and
SHALL NOT say the color either is drawn in, because the color is the theme's.
A game whose colors are its content, drawn from a set the player hears named
(Flood's fills, Map's regions), still names those colors.

#### Scenario: A walk hears a pair's color word

- **WHEN** the cross-game hint walk reads a step that says the color word of a
  member of the two-state pair
- **AND** the game does not draw that word's color as content
- **THEN** the walk fails and names the game and the sentence

#### Scenario: A game whose colors are its content

- **WHEN** Map's hint says a region must be yellow
- **THEN** the walk passes it, because Map draws its yellow from the named
  region fills

### Requirement: The length lint reads a supplied word at the word list's lengths

`npm run describe` SHALL read a word a step's `word` term says at the word
list's shortest length for a wording's shortest reading, and at its longest for
the longest reading, taking the lengths from the word list itself.

#### Scenario: A sentence long with any real word

- **WHEN** a Wordtrail wording runs past the limit with a three-letter word
  but not with a one-character placeholder
- **THEN** `npm run describe` refuses it, quoting the sentence with the word
  at three letters

### Requirement: A step may preview what its move would put inside its ring

A bound step MAY draw what its move would put somewhere, inside a ring its
words name. The binding walk SHALL count content drawn within such a ring as
that reference's, gone with it.

#### Scenario: A piece previewed inside a ring

- **WHEN** a step draws the piece its move would place inside a ring its words
  name
- **THEN** the walk passes, and it fails for such a piece drawn outside every
  ring

### Requirement: A hint speaks only the sentences its description states

Every sentence a game's hint speaks, and every word inside one, SHALL be its
description's: a technique's `says` or a declared step's words, spoken through
the compiled module's `voice`. Sentences several games share SHALL live in the
engine's text modules. A declared step that strikes notes and states no move
SHALL close on them in the engine's strike words. Refusal messages are outside
this requirement (`src/engine/contract/hint-refusal.ts`).

#### Scenario: Rewording a sentence

- **WHEN** a sentence's wording changes
- **THEN** the change touches the game's description, or the engine's module
  for a sentence several games share, and not the code that decides which
  sentence fires

#### Scenario: A hint speaks words its description does not state

- **WHEN** a game's hint puts words on screen and its compiled module states
  none, or states words its hint never speaks
- **THEN** the hint-text convention guard fails, naming the game

#### Scenario: A step that strikes notes

- **WHEN** a declared step is given the notes it strikes and its clauses
  state no move
- **THEN** it closes on them as a firing's strike does ("the 3 must go"),
  saying where they are unless a reference it says names their squares
  alone, and "too" on a later leg

### Requirement: A hint's sentence is at most three rows on a phone

Every hint step's narration SHALL be at most 150 characters, which is three rows on a
phone 360 pixels wide. The check SHALL
cover every hinting game at every tier and on every preset, since a mode a
preset selects can speak sentences no tier reaches, and SHALL walk each board's
plans into the middle of the game and not read only the opening plan, because the
sentences that need room are spoken once more of the board is decided. That much SHALL run on every commit.

#### Scenario: A long sentence fails

- **WHEN** a hint step's narration is longer than 150 characters
- **THEN** the check fails, naming the sentence, its rung and its length
- **AND** it does so on the per-commit path, not only on push

### Requirement: Each wording of a hint is read by someone who sees only what the player sees

Each wording a hint can speak SHALL be read on a board that speaks it, by a reader given the
board with the step's marks, the sentence and the game's help, and nothing of the technique
behind it. The reader SHALL be able to say what would go wrong if the move were not made, and
where on the board. A wording whose reader cannot, or had to guess, SHALL be said again. A
wording no board was found to speak SHALL be listed as such.

#### Scenario: A sentence that leaves the step to the player

- **WHEN** a reader is shown "This region's piece can't touch its own shape at the outlined
  squares, so it must take in this square" on its board, and cannot say what the piece would
  be without the square
- **THEN** the wording is said again, naming that piece and what it would touch

### Requirement: A step asking for both of an answer's values rings them apart

Where one step of a fill board rings squares it asks to be of two values, each ring SHALL hold
the piece of the value it asks for, drawn in the ring's ink, so that a sentence saying "this
square" of the one kind cannot be read as pointing at the other.

#### Scenario: A boat segment and the water it brings

- **WHEN** a Boats step says a square must hold a boat segment, with its water
- **THEN** the segment's ring holds a small square, and each ring of the water holds a cross

#### Scenario: A step of one value

- **WHEN** a step asks for water alone
- **THEN** its rings are empty

### Requirement: The check says a board is solvable wherever anything shows it

`check()` SHALL report a board with nothing wrong as solvable where its marks were compared
with its one answer; where the game's hint, which declares that each of its plans starts a
line found to the finish (`GameHint.finds`), plans for it; or where Solve, asked there, goes
on from it to a solved board. Else it SHALL report the board unsettled.

#### Scenario: A position in the middle of a game

- **WHEN** `check()` runs on any hinting game's board, as dealt or some way along its hint
- **THEN** the verdict is solvable

#### Scenario: Solve only knows the deal

- **WHEN** a hint cannot say and Solve answers from the board as dealt (`fromDeal`)
- **THEN** the verdict is unsettled

### Requirement: The engine words the verdict on a move's rivals

What judging a move's rivals settled SHALL be said in the engine's words
(`src/describe/rival-verdicts.ts`). A planning game's step SHALL give only what the player
calls the move and the moves that are as good, and which verdicts it says; each SHALL then
be a step and a rung of its own.

#### Scenario: The same verdict in two games

- **WHEN** every other move is proved lost in Pegs and in Same Game
- **THEN** the hints say "Every other jump leads to a dead end" and "Every other group leads
  to a dead end"

### Requirement: A verdict marks the moves that lose, unless those as good are fewer

A step that speaks of a move's rivals SHALL mark the ones that lose and offer its move as one
way to avoid them (`saidOf`, `src/engine/hint/rival-judging.ts`). It SHALL mark the moves as
good instead only where every rival was settled and those, the offered move among them, are
fewer. Where the one rival there is loses, the sentence SHALL name it as the only other move,
marked, and conclude with "so". It SHALL never say that some rival fails without marking which.

#### Scenario: Few of many jumps lose

- **WHEN** ten jumps can be made in Pegs, one is proved lost and a finish is found after each
  of the others
- **THEN** the step stripes that one, says it would lead to a dead end, and offers its own jump
  as one way to avoid it

#### Scenario: Most groups lose

- **WHEN** every other group in Same Game is settled, one keeps the board clearable and three
  lead to a dead end
- **THEN** the step says only this group and the outlined one avoid a dead end

#### Scenario: Some rivals were not settled

- **WHEN** some rivals are proved lost and others were not settled within the allowance
- **THEN** the step stripes the lost ones and says nothing of the others

### Requirement: No planning game words a verdict on a move itself

A planning game's sentence about a move of its own choosing SHALL say that it leads to a dead
end, or avoids one, by the engine's phrase. A step that words such a verdict itself SHALL be
refused as its description loads.

#### Scenario: A game writes the verdict

- **WHEN** a planning game's step has the look "only this jump can still finish"
- **THEN** its description is refused, and the message names the step

### Requirement: The help page says what a dead end is wherever a hint names one

Where a planning game's hint can say that a move leads to a dead end or avoids one, its help
page SHALL end its Hints with what a dead end is, what the hint and Check & save do in one,
in the engine's words, and no description SHALL have to say it.

#### Scenario: A game takes up the verdict

- **WHEN** a planning game's step comes to say the verdict on a move's rivals
- **THEN** its help page says what a dead end is, with nothing added to its help

### Requirement: Every help page says that a hint explains its step

The help page of every game with a hint SHALL open its Hints with one sentence of the
engine's, that the hint explains the next step rather than making it, and the game's own
words SHALL go on from it. A page that says so itself SHALL be refused.

#### Scenario: A new game's page

- **WHEN** a game's `help.hints` begins with what its hint reasons from
- **THEN** its page's Hints open with the engine's sentence and go on with the game's

#### Scenario: A page says it again

- **WHEN** `help.hints` says the hint shows the next move rather than making it
- **THEN** the page is refused, and the message names the game

### Requirement: No line of moves that loses is given past one more move

A planner SHALL have no fact by which it could give a description a losing line of more
than one move after the move it advises against, so that no step can draw one.

#### Scenario: A planner gives a longer line

- **WHEN** the planner `merges` gives two merges on from the wrong one
- **THEN** the tree does not typecheck

### Requirement: Every step a hint shows SHALL bring the player closer to the answer

A hint that walks a deduction ladder SHALL show a deduction only where it makes
some of the answer, or is a note that a later such deduction of the plan cannot
be made without. The engine SHALL prove the need by making that deduction again
with the note left out, and SHALL NOT infer it from what a step says it read. A
game SHALL have no way to turn this off or to answer it itself. Where deduction
has only notes left to give, the plan SHALL give every one before the hint
refuses.

#### Scenario: A note nothing rests on

- **WHEN** a walk makes a note, and every later deduction that makes some of
  the answer is still made with that note left out
- **THEN** the plan does not show the note

#### Scenario: A note an answer rests on

- **WHEN** a walk makes a note without which a later line of the answer is not
  forced
- **THEN** the plan shows the note before the line

#### Scenario: Only notes are left

- **WHEN** no deduction left on the board makes any of the answer
- **THEN** the plan shows the notes deduction still gives

### Requirement: A description SHALL NOT state a technique that concludes what is known already

A technique with a sentence that a game's own description states, and that its
cases file excuses from a pin, SHALL be one the solver takes on a dealt board,
starting from the marks the engine seeds. A technique that concludes only what
those marks hold SHALL be refused by the check, whatever reason the excuse
gives.

#### Scenario: A technique for the inside of a region

- **WHEN** a description states a technique concluding that no wall stands
  inside one region, and excuses it from its pin
- **THEN** the check names the technique and says to remove it

### Requirement: A plan's order SHALL be chosen over the whole plan

The steps of a plan that walks a deduction ladder SHALL be ordered together,
once it is known which of them the plan shows. Every step SHALL follow from the
ones before it. Of the orders that allow, the engine SHALL prefer the one that
least often leaves the ground its latest steps worked on, and it SHALL put no
step before an easier one that could be given then. The same board SHALL always
be given the same order.

#### Scenario: Two lines of reasoning that do not meet

- **WHEN** a plan holds two runs of steps, neither needing the other, on
  different parts of the board
- **THEN** it gives the whole of one run before the other

#### Scenario: A step that needs another

- **WHEN** a step cannot be made until another has been
- **THEN** the plan gives the other first, though that leaves the ground at hand

### Requirement: A hint SHALL tell the player something their marks do not

A step SHALL NOT make only what right marks on the board already say, whichever kind of
mark a player can make they are.

#### Scenario: Marks the hint itself never makes

- **WHEN** a hint is asked for on a board that holds right marks of a kind no hint makes
- **THEN** its first step makes something those marks do not say

#### Scenario: A kind of mark no hint reads

- **WHEN** a game keeps a kind of mark that bounds the answer, and taking such marks
  off a board never changes the hint's plan
- **THEN** a guard over every game with a hint fails and names the kind
