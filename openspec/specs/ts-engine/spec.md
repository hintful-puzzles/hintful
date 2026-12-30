# ts-engine Specification

## Purpose

The core of the puzzle engine every game runs on: what a `Game` owes the
`Midend` and the midend owes it, the registry, the save format, preferences, a
board's history with its restarts and the board a new one replaced, status and
timer, Solve and mistake-checking, the reference aid, the one spelling of
absence, and the rule that a game joins a shared mechanic by having it.

The shared layer's subjects each have a capability of their own beside this
one: `engine-hints` and `engine-candidate-hints`, `engine-input`,
`engine-params`, `engine-difficulty`, `engine-notes`, `engine-colors`,
`engine-drawing` and `engine-helpers`. A requirement about one of those
subjects belongs there, and this capability holds what is about no one of them.
How the app deals a board ahead of a New game is `dealing`, and the boards a
cross-game sweep walks are `testing`'s.

## Requirements

### Requirement: Applying a move returns a new state

The `Game` interface SHALL use immutable state transitions: applying a move
SHALL return a new state value and SHALL NOT mutate the state in place.

#### Scenario: A move is applied

- **WHEN** a game's `executeMove` is applied to a state
- **THEN** it returns a new state value, with no in-place mutation and no
  explicit free of the prior state

### Requirement: A game depends on the `Game` interface and never on the midend

A game SHALL depend on the `Game` interface only and SHALL NOT call the midend
directly. The interface is the sole contract between a game and the engine.

#### Scenario: A game is written against the interface

- **WHEN** a game is implemented
- **THEN** it implements `Game` with its own parameter, state and move types
- **AND** it does not reference the midend implementation

### Requirement: A game is resolved at runtime through the registry, and an unregistered id fails

The engine SHALL resolve a game's implementation at runtime through a registry
keyed by `puzzleId`, populated by `registerGame(...)` side effects. A
`puzzleId` absent from the registry is unplayable: the worker SHALL fail
explicitly for it and SHALL NOT fall through to another implementation.

#### Scenario: An unregistered puzzle id fails explicitly

- **WHEN** the worker is asked for a `puzzleId` with no registered `Game`
- **THEN** it raises an error naming the id
- **AND** no fallback implementation is attempted

### Requirement: The registry and the catalog hold the same games

The registry SHALL agree with the catalog exactly, in both directions: every
cataloged game is registered, and every registered game is cataloged. A test
SHALL assert it, because the registry is the only answer to which games exist.

#### Scenario: Catalog and registry cannot drift

- **WHEN** a game is added to the catalog but not registered, or registered but
  not cataloged
- **THEN** the gate fails

### Requirement: The engine uses a clean TS-native save format

The midend SHALL serialize and restore a game in a versioned TypeScript-native
envelope carrying the puzzle id, the parameters, the board's description, the
move list, the cursor in it and the timer's elapsed time. Restoration SHALL
rebuild the history by replaying the saved moves, and a restored game SHALL
have the same state and history as the saved one. The format SHALL NOT be
required to match upstream's `midend_serialise` format, and a save in that
format SHALL NOT be required to load.

#### Scenario: Save/restore round-trips

- **WHEN** a game is saved and then restored from that data
- **THEN** the restored game has identical state, move history, and redo
  availability
- **AND** the saved payload carries a format version field

### Requirement: The save envelope records the solver's use and not the solve

The envelope SHALL carry the midend's record that the solver was used, as
`cheated`, and SHALL NOT carry whether the board was solved, which the restored
position says ("A game's status is judged from the board alone"). A key an
older envelope carries that the current shape does not read, such as
`timerStopped`, SHALL be ignored and SHALL NOT cause the envelope to be
rejected.

#### Scenario: An older save carries a key no longer read

- **WHEN** an envelope that is otherwise of the current shape carries
  `timerStopped`
- **THEN** it loads, and the key has no effect

### Requirement: A save version bump comes with an upgrade, not a rejection

Whenever an older envelope version carries the same facts, the decoder SHALL
lift it to the current shape before validating it, so an existing save keeps
working. The validator SHALL then describe only the current shape, so it cannot
drift into blessing both. An envelope the decoder cannot lift, a future version
or an older one whose fields are missing or malformed, SHALL be rejected.

#### Scenario: An older envelope is upgraded, not discarded

- **WHEN** a save written under an earlier envelope version is loaded
- **THEN** it is lifted to the current shape and restores normally
- **AND** a retired field name is gone from the result, not carried alongside
  the new one

#### Scenario: An envelope that cannot be lifted is still rejected

- **WHEN** the payload names a version the decoder does not know, or an older
  version whose fields are missing or of the wrong type
- **THEN** decoding fails

### Requirement: A move a save holds keeps replaying

A save holds each move as its game made it, which a move is written to survive
(structured-clone-safe). A game that renames a move's
field, changes what a field means or stops making a kind of move SHALL keep
reading the earlier shape in `executeMove`, so a save
written before the change still loads. Ceasing to read one is a compatibility
decision that SHALL go to the owner beforehand, with its cost stated.

#### Scenario: A move's field is renamed

- **WHEN** a game renames a field its move carries, and a save written before
  the rename is loaded
- **THEN** the game reads the old name as the new one, and the save opens at
  the position it was saved at

#### Scenario: A kind of move the game no longer makes

- **WHEN** a game's input stops producing a kind of move that saves already
  hold
- **THEN** `executeMove` still plays that kind from a save

### Requirement: The engine imposes no redraw policy

The engine SHALL NOT impose a full-versus-incremental redraw policy. Redraw
optimization, such as per-element diffing and first-draw-only setup, is the
game's own concern.

#### Scenario: A game diffs its own frame

- **WHEN** a game's `redraw` repaints only the elements that changed since its
  last frame
- **THEN** the engine neither requires nor prevents it

### Requirement: A UI-only input redraws without a history entry

`interpretMove` SHALL be able to report a UI-only change, cursor or other UI
state changed in place, distinctly from a move and from nothing having
happened. On a UI-only result the midend SHALL redraw and notify without
creating a history entry; on nothing having happened it SHALL claim nothing
and announce nothing, unless what the `Ui` shows has changed; on a move it
SHALL apply the move to the history, unless the move left the board as it was.

#### Scenario: A UI-only input redraws without a history entry

- **WHEN** input changes only UI state, such as moving a keyboard cursor
- **THEN** the engine redraws and emits a state notification
- **AND** undo offers no extra step for that input

### Requirement: The midend reconciles persisted Ui across state transitions

The `Game` interface SHALL provide an optional
`changedState(ui, oldState, newState)` hook, by which a game derives any
persisted Ui that tracks the current state. The midend SHALL invoke it,
mutating the live `ui` in place, after every real state transition it
processes (a move, undo, redo, solve and restart), and once at new-game setup
with `oldState = null`. For a game that omits the hook, the midend SHALL treat
it as a no-op.

#### Scenario: The hook fires on undo and redo

- **WHEN** the midend processes an undo or a redo
- **THEN** it calls `changedState(ui, prevState, restoredState)`, so a Ui that
  tracks state is rebuilt for the restored position

### Requirement: `changedState` runs before the animation is timed and the frame is painted

The midend SHALL invoke `changedState` before computing the animation and
flash durations of the transition and before the post-transition repaint, so
the reconciled Ui is what the frame and the next input see.

#### Scenario: The hook fires on a move and reconciles the Ui

- **WHEN** the midend applies a move that produces a new state
- **THEN** it calls `changedState(ui, prevState, newState)` before the repaint,
  and the mutated `ui` is the one passed to `redraw`

### Requirement: `changedState` is not called on a UI-only update

The midend SHALL NOT invoke `changedState` on a bare `UI_UPDATE`: no state
changed, and the player is mid-edit.

#### Scenario: The hook does not fire on a UI-only update

- **WHEN** `interpretMove` returns `UI_UPDATE`
- **THEN** the midend repaints without calling `changedState`, and the
  persisted Ui is left exactly as `interpretMove` mutated it

### Requirement: The engine supports per-game user preferences

The `Game` interface SHALL define an optional declarative `prefs` member: an
ordered list of preference items, each carrying a stable keyword (`kw`), a
human-readable `name`, a discriminated `type` (`"boolean"`, or `"choices"`
with its ordered choice labels in `choices`), and `get` and `set` accessors
that read and write the value on the game's `Ui`, so `interpretMove` and
`redraw` see it. A game with no preferences SHALL omit `prefs`.

#### Scenario: A game declares preferences and the app drives them unchanged

- **WHEN** a registered game declares a `prefs` list and the player opens the
  puzzle preferences form
- **THEN** `getPreferencesConfig()` returns a `ConfigDescription` whose items
  reflect the declared keywords, names, types and choice labels
- **AND** `getPreferences()` returns the current value of each preference, read
  from the live `Ui`

### Requirement: The midend translates preferences to the app's config shapes

The `Midend`, and the `EngineCore` surface it implements, SHALL expose
`getPreferencesConfig()`, `getPreferences()` and `setPreferences(values)`,
translating `prefs` to and from the app's `ConfigDescription` and
`ConfigValues`: a `boolean` item is a boolean value, and a `choices` item is
the selected zero-based index. `TsWorkerPuzzle` SHALL delegate the three to
the engine, so the app's `puzzle-preferences-form` and per-puzzle persistence
drive a game's preferences with no app-shell change.

#### Scenario: A choice preference crosses the surface as an index

- **WHEN** the app reads a game's `choices` preference whose second label is
  selected
- **THEN** `getPreferences()` reports it as `1`

### Requirement: `setPreferences` applies the keys it is given and repaints in full

`setPreferences` SHALL apply only the keys present in the supplied values,
leaving the others unchanged, SHALL coerce each value to its item's type, and
SHALL force a full repaint, dropping the per-frame draw cache as for a palette
or font change, since a preference changes rendering without moving the board.

#### Scenario: A preference change repaints even when no board state moved

- **WHEN** the player toggles a preference that affects only rendering, such as
  Untangle's vertex style, changing no vertex position
- **THEN** the new value is written onto the `Ui` and the new appearance shows
  at once, not skipped by the game's redraw early-out

### Requirement: A preference survives a new board

The midend SHALL retain the last-applied preference values and SHALL re-apply
them after each recreation of the `Ui`, which `newUi` rebuilds on every new
game, load and game from ID.

#### Scenario: A preference survives a new game

- **WHEN** the player changes a preference and then starts a new game of the
  same puzzle
- **THEN** the freshly created `Ui` carries the player's chosen values, not
  just the `newUi` defaults

### Requirement: Preferences are not part of a save

Preferences SHALL NOT be written into the save file: they are app-level,
persisted per puzzle by the settings store.

#### Scenario: A save is loaded under other preferences

- **WHEN** a game is saved, a preference is changed and the save is loaded
- **THEN** the loaded board is shown under the preference as it now stands

### Requirement: The midend retains generator aux info for Solve

The `Midend` SHALL retain the solver-shortcut `aux` a game's `newDesc` returns
and pass it to the game's `solve(orig, curr, aux)`. The `aux` SHALL be retained
for a freshly generated game: both `newGame` and a random `<params>#<seed>` id.
It SHALL be cleared for a descriptive `<params>:<desc>` id and for a loaded
save, where none is available, so a game whose solver requires aux reports the
solution as unknown for those.

#### Scenario: Solve uses the generator's aux on a freshly generated game

- **WHEN** a game is started from `newGame` or a `#seed` id and the player
  invokes Solve
- **THEN** the midend passes the retained `aux` to the game's `solve`, and a
  game that uses it solves the board

#### Scenario: Solve is unavailable on a loaded game

- **WHEN** a game requiring aux for Solve is loaded from a save and the player
  invokes Solve
- **THEN** the midend passes no aux and the game reports the solution is not
  known, leaving the board unchanged

### Requirement: The engine serializes Ui state a move-log replay cannot reconstruct

The engine SHALL support an optional `Game.uiCodec` of `encode(ui): string`
and `decode(ui, encoded, state)`. The midend SHALL write `encode(ui)` into the
save envelope's `ui` field when it is present, and SHALL restore it through
`decode` after replaying the move log on load, since replay runs
`executeMove` and never `interpretMove`. A game without the codec SHALL save
no `ui` field, and its `Ui` SHALL be rebuilt from `newUi` and the replay.

#### Scenario: A persistent Ui counter survives a save

- **WHEN** a game with `uiCodec.encode` and `uiCodec.decode` accumulates ui-only state,
  such as Mines' death count, is saved and is reloaded
- **THEN** the reloaded game shows the same ui-only state, though the move log
  alone does not hold it

### Requirement: A restored Ui is decoded against the replayed board

`uiCodec.decode` SHALL be given the state the replay reached, so a `Ui` field
judged against the board is judged on load as it was in play.

#### Scenario: A restored Ui is judged against the restored board

- **WHEN** Wordguess is reloaded with a whole word in its working row
- **THEN** the row is judged ready against the replayed board, and Enter
  submits it

### Requirement: A game rejects a move it cannot play, rather than guessing

`Game.executeMove` SHALL reject a move that its dispatch does not recognize, by
throwing an error naming the game and the move. It SHALL NOT return a state it
did not compute from that move, SHALL NOT return a non-state, and SHALL NOT
treat the move as a no-op. A move reaching `executeMove` is not guaranteed to
be a member of the game's move union: a save's moves are cast on replay, not
parsed.

#### Scenario: A move from another build is refused, not misread

- **WHEN** a saved game is replayed whose move log holds a move this build's
  dispatch does not recognize
- **THEN** `executeMove` throws an error naming the game, the midend refuses
  the save, and the board is left playable
- **AND** the save is never loaded as a board differing from the one saved

### Requirement: An unhandled member of a move union is a compile-time error

Where a game's move type is a discriminated union, the dispatch SHALL be
written so that an unhandled union member is a compile-time error: a `switch`
whose catch-all binds the move to `never` (`assertNever`). A bare `default`
that throws SHALL NOT be taken to meet this, because its presence makes the
function total for the type checker and gives up the exhaustiveness check.

#### Scenario: Adding a move type without handling it fails to compile

- **WHEN** a member is added to a game's move union and no dispatch arm handles
  it
- **THEN** the type checker reports the error at that game's `executeMove`

### Requirement: A move that is not a union has its fields validated

Where a game's move is not a union, `executeMove` SHALL validate the fields its
dispatch depends on, and SHALL throw in the same form, naming the game and the
move.

#### Scenario: A single-shape move arrives without a field

- **WHEN** a game whose move is one object shape replays a move lacking a field
  its dispatch reads
- **THEN** `executeMove` throws an error naming the game and the move

### Requirement: The Game contract carries no capability without a consumer

Every optional member of the `Game` interface SHALL have at least one game
implementing it and at least one consumer reading it. The two SHALL be checked
separately, because they fail differently: no implementer is dead weight in the
interface, and no consumer means every implementer wrote code that never runs.
A mention in a comment, or a value copied into a field of the same name, SHALL
NOT count as a consumer: relaying is not reading.

#### Scenario: An optional hook nothing invokes is reported

- **WHEN** a member of the `Game` interface is implemented by one or more games
  but read by no engine or app-shell call site
- **THEN** the check reports it, naming the number of implementers whose code
  cannot run

#### Scenario: An optional hook no game implements is reported

- **WHEN** an optional member of the `Game` interface has no implementer
- **THEN** the check reports it as surface to remove

### Requirement: A `Game` member read only by a guard, or by nothing, is recorded

A member whose only consumer is a cross-game guard is allowed, since such a
guard is a real reader, and SHALL be recorded as such with its argument. A
member with no consumer SHALL be recorded with the change that owns the
decision to wire it up or remove it. An entry with no owning change SHALL NOT
stand.

#### Scenario: A recorded exception that has stopped being true is reported

- **WHEN** a member recorded as having no consumer acquires one
- **THEN** the check fails, so the record is corrected and not left describing
  a finding that no longer exists

### Requirement: The static-attributes relay carries no field the app does not read

Every field of `PuzzleStaticAttributes` SHALL be read by the app shell, and a
check SHALL assert it. A field with no app reader SHALL be removed, or recorded
with the change that owns the decision to give it one. The check SHALL count
only reads from outside the engine, because the two contracts share field
names: `canMarkAll` is also a `Game` member, so an engine read of
`game.canMarkAll` would otherwise vouch for an app field nothing touches.

#### Scenario: A relayed field the app never reads is reported

- **WHEN** a `PuzzleStaticAttributes` field has no app-shell reader
- **THEN** the check reports it by name, so the midend stops computing and
  shipping a value for nobody

### Requirement: A shared mechanic is joined by having it, not by declaring it

A game SHALL join a shared engine mechanic by having it: registering the
object, carrying the `Ui` fields, declaring the method, calling the arm. A
cross-game guard SHALL derive its population from what the game is and SHALL
NOT take it from a roster of opted-in names. A game SHALL NOT be required to
add itself to a list in order to be guarded.

#### Scenario: A newly ported game joins every guard for its capabilities

- **WHEN** a game is registered that declares `hint()`
- **THEN** it is covered by every cross-game hint guard, including the
  necessity-voice rule, without any list being edited

### Requirement: The engine supports an ephemeral, opt-in mistake-checking hook

The engine SHALL support a UI-only, ephemeral mistake-checking facility. The
`Game` interface SHALL define an optional `findMistakes(state)` method
returning the cells of the current state that contradict the puzzle's unique
solution, as game-specific highlight data; an empty result means no detectable
mistakes. The method SHALL be pure, with no state mutation.

#### Scenario: Checking a clean board

- **WHEN** `findMistakes()` is invoked and no cell contradicts the solution
- **THEN** the count returned is 0 and nothing is highlighted

### Requirement: A candidate note that excludes the answer is a mistake

Where a game whose state carries candidate or pencil notes reports them as
mistakes, a non-empty candidate set that excludes the cell's unique-solution
value SHALL be the contradiction it reports, and a set that merely holds extra,
non-solution candidates SHALL NOT be reported. The answer such a game checks
against SHALL come from what the puzzle fixes, its clues and givens or the
answer the board hides, and never from anything the player has entered,
whether a placement or a note.

#### Scenario: A candidate annotation that excludes the solution is a mistake

- **WHEN** such a game reports mistakes on a state where an undecided cell's
  non-empty candidate set excludes that cell's unique-solution value
- **THEN** `findMistakes` includes that cell
- **AND** a cell whose candidate set still holds the solution value, with or
  without extra candidates, is not included
- **AND** Check & save refuses to quick-save the board while such a cell
  exists, as it refuses a wrong placed value

#### Scenario: A wrong placement is not evidence

- **WHEN** the player has placed a wrong value, and a neighboring cell's notes
  hold its true value and leave out the one the wrong placement would force
- **THEN** the placed cell is reported and the neighbor's notes are not

### Requirement: The midend shows mistakes until the next transition

On `findMistakes()` the midend SHALL call the game's hook, hold the result in
the midend only, never in game state and never persisted, pass it to the game's
`redraw`, and return the count of flagged cells. The display SHALL last until
the next transition the midend processes and SHALL be cleared by it: a player
move, undo, redo, restart, new game, solve, and a UI-only update.

#### Scenario: Checking a board with mistakes

- **WHEN** `findMistakes()` is invoked on a game that implements the hook and
  the current state has cells contradicting the solution
- **THEN** the midend holds those cells, schedules a repaint that draws them
  highlighted, and returns a count above 0

#### Scenario: A transition clears the mistake display

- **WHEN** mistakes are displayed and the player makes a move, undoes, redoes,
  restarts, starts a new game, or solves
- **THEN** the midend clears them and the next repaint draws no mistake
  highlights

### Requirement: `canCheck` and `check()` reach the mistake hook

The engine surface SHALL expose `canCheck` in its static attributes, true if
and only if the game implements `findMistakes` or has a hint, and SHALL reach
the hook through `check()`, which asks it first. For a game that does not
implement the hook, the midend's `findMistakes()` SHALL return 0, and `check()`
SHALL report that no mistakes were checked.

#### Scenario: A game without the hook reports no capability

- **WHEN** the active game does not implement `findMistakes`
- **THEN** `findMistakes()` returns 0, `check()` reports no mistakes checked,
  and `canCheck` is true only if the game has a hint to ask

### Requirement: The engine surface exposes an opt-in per-game reference-aid capability

The engine surface SHALL expose an optional per-game reference aid: a
read-only inventory, derived from the board, and a way to select one item.
`Game` SHALL define it as one optional hook carrying the aid's `title`, what
it is in this game; `model(state, ui)`, giving instructions and sections of
items, each outstanding, placed, in conflict or ruled out; `watches(ui)`;
and `select(state, ui, key)`, answered as `interpretMove` is: a move,
`UI_UPDATE`, or null.

#### Scenario: A game exposing a reference is discoverable through the surface

- **WHEN** the active game defines a reference aid titled "Dominoes" and the
  app queries static attributes
- **THEN** `referenceTitle` is "Dominoes" and `getReference()` returns the
  game's model, whose items reflect the current board and whose `selected`
  matches the spotlighted key

### Requirement: A reference aid names the Ui its model reads

A reference aid's `watches(ui)` SHALL give the part of `ui` its model reads,
as a string. The midend SHALL send it with every change of the game's
state, so the app fetches the model again when it changes without a move.

#### Scenario: A change of the watched Ui is sent

- **WHEN** a reference item is selected, or Crossing's selected square moves
- **THEN** the next state change the midend sends carries the new `watches`
  value, and a game without a reference aid sends none

### Requirement: The midend surfaces the reference aid, and plays a selection's move as the player's

The `Midend` SHALL report `referenceTitle` in its static attributes, the aid's
title or null when the game has none, and SHALL provide `getReference()`,
returning the game's model or null, and `selectReference(key)`.
`selectReference` SHALL call the aid's `select`. On `UI_UPDATE` it SHALL take
the repaint path of a `UI_UPDATE`, adding no move. On a move it SHALL play
the move as the player's own input, as a click making it would.

#### Scenario: Selecting a reference item repaints without a history entry

- **WHEN** the app calls `selectReference(key)` on a game whose `select`
  answers `UI_UPDATE`
- **THEN** the board repaints with that item spotlighted, and no move is added:
  the move log, undo and redo availability, and any later save are
  byte-for-byte what they were before the call

#### Scenario: A selection that is a move

- **WHEN** the app calls `selectReference(key)` on a game whose `select`
  answers a move
- **THEN** the move is played, and undo is available

### Requirement: Absence has one spelling

A value this tree declares as possibly absent SHALL be typed `T | null`.
`undefined` SHALL NOT be written as a member of a union type in any tracked
TypeScript file: not in a return, parameter, member, variable, alias or type
argument. A parameter or member that may be left out SHALL be written `?`. A
cast (`as`, `satisfies`, a type assertion) describes a value and does not
declare one, and is exempt.

#### Scenario: A helper that may find nothing

- **WHEN** a new helper returns a lookup that may miss
- **THEN** it declares `T | null`, and a declared `T | undefined` fails the
  gate's absence check, naming its file and line

### Requirement: A value the language produced as undefined is converted where it enters a declared type

A value the language produced as `undefined` (`?.` over an optional member,
`Map.get`, `Array.find`, an index read) SHALL be converted with `?? null` where
it enters a declared type.

#### Scenario: A map lookup feeds a declared type

- **WHEN** the result of `Map.get` is returned from a function declared to
  return `T | null`
- **THEN** it is written with `?? null`

### Requirement: Two kinds of nothing are two named states

Where one value has two distinct kinds of nothing, each SHALL be a named state,
a string literal or a unique symbol, and the two SHALL NOT be told apart by the
language's two words.

#### Scenario: A key with two kinds of nothing

- **WHEN** Crossing reads a key while its cursor is shown
- **THEN** it reads the digit for `1` to `9`, `"clear"` for Backspace, Delete,
  `0` or the secondary select, and `null` for any other key
- **AND** a `?? fallback` written against the result cannot merge a clear into
  an ignored key

#### Scenario: A stored null is not an unset setting

- **WHEN** a common setting stores `null` as its value
- **THEN** the settings store reads it back as `null`, and gives the default
  only to a key nobody stored, which it reads as a named unset state

### Requirement: A function that can fail returns its reason or a discriminated result

A function that can fail and has nothing to return on success SHALL return its
reason or `null`. A function that returns a value on success SHALL return a
discriminated result, `{ ok: true; … } | { ok: false; error: string }`, so that
a refusal cannot hide inside the value.

#### Scenario: The engine surface reports a refusal

- **WHEN** the app calls `setParams`, `setCustomParams`, `newGameFromId`,
  `loadGame`, `solve`, `hint` or `executeHint` through the worker
- **THEN** the answer is the refusal's text or `null`
- **AND** `setPreferences`, which cannot fail, returns nothing

#### Scenario: A preview whose answer is itself a string

- **WHEN** the Custom dialog asks `encodeCustomParams` for the params its
  values describe
- **THEN** it receives `{ ok: true, params }` or `{ ok: false, error }`, and no
  refusal is carried inside a params string

### Requirement: The absence rule changes no stored meaning

What a save or a stored setting means SHALL NOT change to satisfy the rule that
absence has one spelling.

#### Scenario: A save key is optional on disk

- **WHEN** a save envelope leaves an optional key out
- **THEN** the key stays absent on disk, and is not written as `null` to
  satisfy the rule

### Requirement: Solve, the status bar and text export follow from the game's methods

Every game SHALL implement `Game.solve`, so every game offers Solve, and a
solver that cannot answer SHALL refuse with a `SolveFailure`. The `Midend`
SHALL derive `wantsStatusbar` from the presence of `Game.statusParts` or of a
hint, whose length is said there as a par, and
SHALL offer a text rendering exactly when `Game.textFormat` is present and
returns one. The `Game` contract SHALL carry no flag restating any of these,
so a game cannot advertise a capability it has no method behind.

#### Scenario: A game without a status bar

- **WHEN** a game provides no `statusParts` and no hint
- **THEN** its static properties report `wantsStatusbar` false

#### Scenario: A game whose solver cannot answer

- **WHEN** a game's `solve` returns a `SolveFailure`
- **THEN** Solve shows that failure's words and changes nothing

### Requirement: A game's contract sections are implemented, not applicable, or absent, and an absent one makes it a draft

The engine SHALL name the sections whose absence makes a game a draft
(`src/engine/contract/sections.ts`): `hint`, `findMistakes` and `transposeParams`.
Each SHALL be implemented, not applicable (with the reason in
`Game.notApplicable`), or absent; an unwritten hint is the engine's
`DRAFT_HINT`. A game with any absent section SHALL be a draft, computed from
these states and never declared by a game about itself.

#### Scenario: A hintless game is a draft

- **WHEN** a registered game's hint is `DRAFT_HINT`
- **THEN** its draft sections include "Hints", whatever else it declares

### Requirement: A not-applicable reason is a fact about the puzzle

A reason SHALL state a fact about the puzzle that a player could check against
its rules, written as a sentence for the game's help page. That nobody has
written the section yet SHALL NOT be a reason; that absence is what draft
means. A hint SHALL never be not applicable, and the type SHALL NOT admit
`hint` as a key of `Game.notApplicable`.

#### Scenario: A reason excuses a section

- **WHEN** Fifteen declares `findMistakes` not applicable, because every
  arrangement of its tiles is a step on the way to the answer
- **THEN** its `findMistakes` section is not applicable, not absent, and the
  reason is shown on its help page

### Requirement: A section both implemented and excused is refused

A game that both implements a section and declares it not applicable SHALL be
refused wherever the section state is read, including the production build.

#### Scenario: A game cannot both have a section and excuse it

- **WHEN** a game implements `findMistakes` and also gives a `findMistakes`
  reason
- **THEN** reading its section state throws, naming the game and the section

### Requirement: A member joins the sections only when its absences can be told apart

A member SHALL join the sections only when its absences can be told apart
without reading intent that no reason states. Members whose absence says
nothing either way (`difficulty`, `textFormat`, and affordances such as
`hover`, `reference` and `prefs`) SHALL stay optional and outside the draft
computation.

#### Scenario: A game without a text rendering

- **WHEN** a game declares no `textFormat` and gives no reason for it
- **THEN** it is not a draft on that account

### Requirement: A boolean capability flag is held to the behavior it claims

The `Game` interface SHALL carry a boolean capability flag only where a
production consumer needs the answer synchronously and cannot observe it. Every
such flag SHALL be asserted equal to a derivation of the fact it declares, so a
flag that is forgotten, left behind by a changed game, or wrong fails a test. A
flag whose effect is to disable a guard or a frontend behavior SHALL carry such
a check, because nothing else observes it when it lies.

#### Scenario: A flag declared against the behavior fails

- **WHEN** a game sets `ignoresSecondaryButton` but a right-button gesture
  somewhere does what the left button's would not
- **THEN** the cross-game guard fails, naming the game

### Requirement: Each flag of the contract is held to its derivation

`ignoresSecondaryButton` SHALL be set if and only if no secondary gesture on
the game's board changes anything the player can perceive that the primary
gesture would not. `canMarkAll` SHALL be set if and only if the game's
`interpretMove` returns a move for an `M` press. A source scan standing in for
a derivation SHALL read the game's code with comments removed: a mention in
prose is not a use.

#### Scenario: A flag the behavior calls for but the game omits fails

- **WHEN** a game's `interpretMove` answers an `M` press with a move but the
  game does not set `canMarkAll`
- **THEN** the cross-game guard fails, naming the game

### Requirement: Solve failures are worded once for the whole collection

A refused `Game.solve` SHALL return one of the collection's Solve failures, and
its type SHALL admit no other string, so that a game cannot word one itself.
The set SHALL distinguish, at minimum: the board is finished; the solver could
not settle the puzzle; the puzzle provably has no solution; it provably has
more than one; no finish can be found from the player's position; the game ID
carries no solution and the game has no solver; and the board is not dealt
until the first move.

#### Scenario: Two games fail to solve for the same reason

- **WHEN** two games' solvers each prove a typed game ID has no solution
- **THEN** both refusals read the same

#### Scenario: A game's own sentence does not compile

- **WHEN** a game's `solve` returns `{ ok: false, error: "Sorry, I can't" }`
- **THEN** the typecheck fails

### Requirement: A solver claims only what it established

A failure claiming the puzzle has no solution, or more than one, SHALL be
returned only where the solver established it. Where a solver's verdict does
not tell impossible from gave-up, the failure SHALL be the one that says the
solution cannot be determined, which is true either way.

#### Scenario: A solver gives up on a typed board

- **WHEN** a game's solver stops on a typed game ID without proving that it has
  no solution
- **THEN** the refusal says the solution cannot be determined, and does not say
  the puzzle has none

### Requirement: A fact a hint and Solve both meet is worded once

A fact a hint can also meet SHALL be worded the same for both: the finished
board, the puzzle that cannot be settled, the position nothing finishes from,
and the game ID with no solution are each one message whichever control asked.

#### Scenario: A hint and Solve name one dead end alike

- **WHEN** Inertia's ball can no longer collect every gem, and the player asks
  for a hint and then for the solution
- **THEN** both refusals are the same message

### Requirement: The status bar's completion words come from the engine

A status bar that says the board is finished, or that the solver was used,
SHALL take those words from the engine's one helper, which distinguishes four
states: neither; finished by the player; finished by the solver; and helped by
the solver but no longer finished. The midend SHALL prefix them to whatever else
the status bar says, from the board's status now and its own record
that the solver was used.

#### Scenario: A helped board the player has moved off

- **WHEN** a player uses Solve and then moves the board off its solution
- **THEN** the status bar says the solver was used, not that the board is
  solved

#### Scenario: Nothing follows the words

- **WHEN** a finished board's status bar has nothing else to say
- **THEN** it reads the completion words with no trailing space

### Requirement: No game writes the completion words itself

A game SHALL NOT write the status bar's completion words itself. This SHALL be
asserted by scanning the strings games write for what the words say, not for a
constant's name.

#### Scenario: A game spells the words in a string of its own

- **WHEN** a game's source holds a string saying the board is completed
- **THEN** the scan fails, whatever the string is named

### Requirement: A game's status is judged from the board alone

A game's `status(state)` SHALL report won, lost or ongoing from the position in
`state` alone, never from how it was reached, and SHALL NOT write into the
state. A fact the board shows (a revealed arena, a dead ball, a killed cell)
SHALL count as part of the position, which `status` reads.

#### Scenario: A board typed in already solved

- **WHEN** a game ID describes a board that is already solved
- **THEN** its status is solved at move 0, and the hint refuses it as already
  solved

### Requirement: No game's state records a solve or the solver's use

No game's state SHALL record that the board was solved, or that the solver was
used: the midend owns that history and derives it from the positions it holds.

#### Scenario: A record of completion on the state fails the build

- **WHEN** a game's state carries a field recording that the board was solved
  or that the solver was used
- **THEN** the cross-game guard fails, naming the game and the field

### Requirement: A board's status follows the board on display

A board typed in already solved SHALL be solved at move 0, a Solve move SHALL
complete the board because the board it leaves is solved, and a solved board
the player breaks SHALL read ongoing again. The rule SHALL be one for every
consumer, with no record of an earlier solve.

#### Scenario: A broken solved board

- **WHEN** the player makes a move that takes a solved board off its solution
- **THEN** the status is ongoing, and a board with a mistake on it is never
  reported solved

### Requirement: The engine derives a board's history from its position

The midend SHALL ask a game's `status` once per position and SHALL derive from
its own history everything about how the board got there: whether the solver
was used on this board, reported as solved-with-help on a solved board, when
the win flash plays, and the status bar's completion words.

#### Scenario: An expensive status is asked once per position

- **WHEN** the midend reads the status of a position many times, on every timer
  tick and every refusal
- **THEN** the game's `status` was called once for that position

### Requirement: The win flash plays on a forward move that solves the board

The win flash SHALL play on a forward move, other than the Solve command, that
leaves the board solved when it was not. A game SHALL NOT give it a length. A
game's `flashLength` SHALL be only for a flash the status does not show, and a
nonzero answer from it SHALL replace the win flash.

#### Scenario: The Solve command does not celebrate

- **WHEN** the Solve command completes the board
- **THEN** no flash plays, and the status is solved-with-help

#### Scenario: A hand solve after a Solve celebrates

- **WHEN** a player uses Solve, moves off the solution and completes the board
  by hand
- **THEN** the flash plays, and the status is still solved-with-help

#### Scenario: A broken solved board solved again celebrates again

- **WHEN** a player breaks a solved board and solves it again by hand
- **THEN** the flash plays again; undoing the break does not flash

### Requirement: Every game has a solve timer, and it runs while the board is undecided

The midend SHALL offer a `show-timer` boolean preference ("Show timer") in
every game, beside the game's own `prefs`, on by default; no game declares
anything to have it. While it is on, the midend SHALL count elapsed time only
while the player is solving: after the first move of the board, while the
board's status is `ongoing`, while the game's optional `timerHolds(state)` is
not true, and while the frontend has not paused it (`setTimerPaused`, which the
app sets while the page is hidden).

#### Scenario: A game that does not ask for a timer offers one

- **WHEN** a game with no `prefs` of its own, and nothing about a clock, is
  started
- **THEN** its preferences include `show-timer`, on, and the timer reports zero
  seconds

#### Scenario: The timer counts from the first move

- **WHEN** the timer is on and a new board is dealt
- **THEN** it does not count until the player's first move, and counts during
  play after it

#### Scenario: A hidden page does not count

- **WHEN** the frontend pauses the timer and later resumes it
- **THEN** no time is counted in between, and counting continues from where it
  stopped

### Requirement: The solve timer follows the board on display

Being decided is a fact about the board on display: a solved board the player
breaks, or undoes out of, SHALL count again. A new board SHALL reset the time.

#### Scenario: A solve stops the clock while the board stays solved

- **WHEN** a timed board is solved
- **THEN** the timer stops, and counts again once the board is broken or the
  solve is undone

### Requirement: The timer is reported when its readout changes

The midend SHALL report the timer as a `timer-change` notification carrying
either `null`, when the timer is off, or the whole seconds elapsed and whether
help was taken on the board. It SHALL send the notification only when that
readout changes.

#### Scenario: A helped time says so

- **WHEN** a hint is shown on a timed board
- **THEN** the timer's readout reports the board as assisted, until a new board
  is dealt

### Requirement: Help is the app doing some of the solving

The midend SHALL count as help: a hint step shown, the solver used, and the app
finding something wrong with the position, which is mistakes highlighted or a
dead end named. The last SHALL count alike whether Check, Check & save or the
Hint button asked, and in every game: it is one rule in the midend and no game
declares anything about it. A check that finds nothing, and a refusal that is
not a dead end, SHALL NOT count, so saving a sound board never marks it.

#### Scenario: A peek at the solution stays assisted

- **WHEN** a player uses Solve on a timed board and undoes it
- **THEN** the timer counts again, and its readout reports the board as
  assisted

#### Scenario: A check that finds something is help

- **WHEN** a check, or a press of Hint, highlights mistakes or names a dead end
- **THEN** the timer's readout reports the board as assisted

#### Scenario: A check that finds nothing is not

- **WHEN** a check passes a board, or cannot settle it past the search's reach
- **THEN** the readout does not report the board as assisted on that account

### Requirement: Solve leaves a solved board

Solve SHALL mean one thing in every game: it shows the finished board, or it
refuses with a reason. The midend SHALL hold every game to it. Without asking
the game, it SHALL refuse Solve on a board whose status is solved, with the
finished-board failure, and on one whose status is lost, with the game-over
refusal a hint gives there. When the game's solve move would leave a board
whose status is anything but solved, it SHALL throw before the move enters the
history, as a defect in the game.

#### Scenario: Solve finishes the board

- **WHEN** Solve lands in any game
- **THEN** the board's status is solved, and the midend reports it
  solved-with-help

#### Scenario: A Solve move that leaves the board unsolved is a defect

- **WHEN** a game's solve move would leave a board whose status is ongoing or
  lost
- **THEN** the midend throws, and the history is unchanged

#### Scenario: A lost board is refused

- **WHEN** Solve is invoked on a board whose status is lost
- **THEN** it is refused with the message a hint gives there, and the game's
  solver is not asked

#### Scenario: Solve on a finished board leaves the win alone

- **WHEN** the player's own moves have solved the board and Solve is invoked
- **THEN** it is refused as already solved, the game's solver is not asked, and
  the status stays solved and does not become solved-with-help

### Requirement: Solve by search finishes from the player's position, or else from the board as dealt

`solveBySearch` SHALL make the Solve of a game that is solved by a budgeted
search for a finishing line: the game's solve move of the line found from the
player's position, and failing that of the line found from the board as dealt.
Where neither has a line, Solve SHALL fail with `NO_SOLUTION` where the search
proved the dealt board has none, and with `PUZZLE_NOT_REASONABLE` otherwise.
The search, its budget and the move made of a line are the game's.

#### Scenario: A position the player has lost

- **WHEN** the search proves no line finishes from the player's position, and
  finds one from the board as dealt
- **THEN** Solve's move is made of the dealt board's line, and the board it
  leaves is solved

#### Scenario: A lost position on a board the search cannot settle

- **WHEN** the search proves the player's position lost, and spends its budget
  on the board as dealt
- **THEN** Solve fails with `PUZZLE_NOT_REASONABLE` and not `NO_SOLUTION`,
  since nothing was proved of the board itself

#### Scenario: A line from where the player is

- **WHEN** the search finds a line from the player's position
- **THEN** Solve's move is made of that line, and the dealt board is not
  searched

### Requirement: A Solve installs no route and reveals no loss

A Solve SHALL never install a route or marks for the player to follow, nor
reveal an answer as a loss. A game whose solver finds no finish from the
player's position SHALL refuse, or finish from the board as dealt where its
Solve is `solveBySearch`'s. A game whose answer is fixed SHALL replace the
player's mistakes with it, as it replaces a wrong entry.

#### Scenario: No finish within the rules is a refusal

- **WHEN** Flood's solver would finish only past the move limit, from moves the
  player has already spent
- **THEN** Solve refuses, saying no solution can be found from this position

### Requirement: Every game with Solve is solved by a test

Every game with Solve SHALL be solved, by a test, from its deal and from
positions reached by playing its own input into it.

#### Scenario: A solver fails from a played position

- **WHEN** a game's `solve` leaves an unsolved board from a position its own
  input reaches
- **THEN** the test fails for that game

### Requirement: A restart is a step of the history

`restartGame` SHALL enter the board as it started as the next step of the
history, after the cursor, keeping every step before it. Undo SHALL cross the
step back to the board as it was played and Redo SHALL cross it forward again,
as any other step; a step made after undoing a restart SHALL drop it, as it
drops any step ahead of the cursor.

#### Scenario: Undo after a restart returns the moves

- **WHEN** a player makes moves, restarts and presses Undo
- **THEN** the board is as it was before the restart, and further Undo walks
  back through the moves
- **AND** Redo restarts again

### Requirement: A restart returns to the board as it started

The board as it started SHALL be state 0, and for a game that has superseded
its description the board its public description builds ("A game can supersede
its game description mid-play").

#### Scenario: A plain board is restarted

- **WHEN** a game that never supersedes its description is restarted
- **THEN** the step the restart enters is state 0

### Requirement: A restart with nothing played does nothing

A restart SHALL do nothing where nothing has been played since the board
started or was last restarted: at the first position, and at a position a
restart reached. A step there would change nothing on screen and would cost the
steps ahead of the cursor.

#### Scenario: A restart with nothing played does nothing

- **WHEN** a restart is asked for at the first position, with moves ahead of
  the cursor
- **THEN** the history is unchanged and Redo still reaches those moves

### Requirement: The solver record belongs to a stretch of play

Whether the solver was used is one flag of the midend and no part of a state,
and a restart is where it begins again. Each restart in the history SHALL keep
the record of the play on the far side of it from the cursor, and the two SHALL
be exchanged whenever the cursor crosses the restart, so that a board solved
with help reads so again when its restart is undone, and a board solved by hand
after a restart is not marked by a solve made before it.

#### Scenario: The solver record returns with the moves it belongs to

- **WHEN** a board solved by the Solve command is restarted and solved by hand
- **THEN** its status is solved
- **AND** undoing back across the restart shows it solved-with-help

### Requirement: Only the Solve command sets the solver record

The midend SHALL set its record that the solver was used only when the Solve
command commits its move. A hint SHALL NOT set it, shown or played: a played
step's gesture goes through the game's `interpretMove`, and the moves it makes
are committed as the player's own. A hint is help ("Help is the app doing some
of the solving"), which is another record: it labels the timer and changes
neither the board's status nor the status bar's completion words.

#### Scenario: A board finished by hints alone

- **WHEN** every move of a board is made by playing a hint step, in a game
  with a status bar, and the last one solves it
- **THEN** the status bar reads `COMPLETED!` and not `Auto-solved.`, and the
  board's status is solved, not solved with help
- **AND** the timer's readout reports the board as assisted

#### Scenario: A hint after a Solve was undone

- **WHEN** the player uses Solve, undoes it, and then plays a hint step
- **THEN** the status bar still reads `Auto-solver used.`, the record being
  the Solve's and not the hint's

### Requirement: A restart starts the timer again and plays no animation

A restart SHALL start the solve timer and the record of help again, the timer
counting from the next move as from a new board's first. Each restart SHALL
keep the time and help of the play on its far side from the cursor, as it keeps
the solver record, exchanged whenever the cursor crosses, so Undo across it
brings back the time the moves took. Crossing a restart SHALL play no move
animation: the two boards are not one move apart.

#### Scenario: A timed board is restarted

- **WHEN** a board with time on its clock and a hint shown is restarted
- **THEN** the readout reads zero and unassisted, and the board appears without
  a move animation
- **AND** Undo brings back the time and the assisted readout

### Requirement: The state notification counts the run in play

A run is play from a fresh board: from the board's start, or a restart, to the
next restart or the history's end. The state notification SHALL count the
cursor's position and the run's moves (`currentMove`, `totalMoves`) from the
run's first position, so a restart is no move, and SHALL name what lies one
Undo before the run and one Redo after it (`boardBefore`, `boardAfter`):
`restart`, `board` for a kept board, or nothing.

#### Scenario: A board is restarted after three moves

- **WHEN** a player makes three moves and restarts
- **THEN** the state notification reads position 0 of 0, with `boardBefore`
  `restart`
- **AND** after Undo it reads position 3 of 3, with `boardAfter` `restart`

### Requirement: The save envelope carries a restart

A restart's entry in `moves` SHALL be `null`, and the envelope SHALL list each
restart apart from the moves (`restarts`: `at`, `cheated`, `elapsed`,
`hinted`), since no marker inside a game's moves could be told from one. A
restart without `elapsed` or `hinted`, written before a restart reset the
clock, SHALL be read as one the time and help ran on through. The envelope
version SHALL be 3; a version 2 envelope holds no restart and SHALL be lifted
by its version alone.

#### Scenario: A save holding a restart round-trips on either side of it

- **WHEN** a game with a restart in its history is saved with the cursor after
  the restart, or before it, and restored
- **THEN** the restored game has the same position, the same steps each way,
  and the same solver record, time and help on each side of the restart

#### Scenario: A save written before a restart was a step opens

- **WHEN** a version 2 envelope is loaded
- **THEN** it restores as it did, with no restart in its history

#### Scenario: A save written before a restart reset the clock opens

- **WHEN** a save whose restart has no `elapsed` is loaded and Undo crosses it
- **THEN** the readout keeps the save's time and help

### Requirement: A restart is replayed on load to the board it reached

On load a restart SHALL be replayed to the board a restart made at that point
of play reached: one logged before the description was superseded goes to state
0.

#### Scenario: A restart logged before the board was laid out

- **WHEN** a save holds a restart made before the game superseded its
  description, and moves after it that did
- **THEN** replaying that restart reaches state 0, and not the board the
  public description builds

### Requirement: The boards a new one replaces are kept, up to a hundred

When a board in play is replaced, by a deal, an id or a loaded save, the midend
SHALL keep it as a save of itself behind the boards already kept, up to a
hundred, and bring the last back on Undo at the new board's first position.
The board undone from SHALL be kept the same way, for Redo at the last position
of the board Undo returned. They SHALL be kept in the midend, where every way a
board is replaced ends in one function.

#### Scenario: Redo returns to the new board

- **WHEN** Undo has brought a board back and Redo is pressed past its last move
- **THEN** the board undone from is in play, and Undo there returns again

#### Scenario: A deal that finds no board keeps nothing new

- **WHEN** a New game finds no board
- **THEN** the board in play, and the boards kept before it, are as they were

#### Scenario: Two boards back

- **WHEN** a board is replaced, a move is made on the new one, and that is
  replaced in turn
- **THEN** Undo walks back through the second board's move to the first board

#### Scenario: The bound

- **WHEN** a hundred and one boards have been replaced
- **THEN** Undo brings back the last hundred and not the first

### Requirement: A kept board returns as it was left

A board brought back SHALL return as it was left: its history and cursor, its
time, its help and solver records, and its type as the type chosen.

#### Scenario: Undo on an unplayed new board returns the old one

- **WHEN** a board with moves on it is replaced and Undo is pressed
- **THEN** the old board is in play at the position it was left in, with its
  moves ahead of and behind the cursor, and its time

### Requirement: Undo and Redo keep one meaning

A step of the board in play SHALL be taken first in each direction; the other
board lies beyond the first position and beyond the last. No press SHALL mean
either of two things.

#### Scenario: Undo with a step behind the cursor

- **WHEN** a loaded save replaces a board, its cursor after its first position,
  and Undo is pressed
- **THEN** the cursor steps back on the loaded board, and the board it replaced
  stays kept

### Requirement: An unplayed copy of the replacing board is not kept

An unplayed copy of the board that replaces it SHALL NOT be kept: nothing of it
is missing. That is what a deterministic deal leaves, and what a page leaves
when it opens a board by id and then that board's autosave.

#### Scenario: A page opens a board and then its autosave

- **WHEN** a board is opened by its id, unplayed, and the same board's save is
  then loaded
- **THEN** Undo at the loaded board's first position brings no board back

### Requirement: The state notification reports the kept boards and numbers the board in play

The state notification SHALL count the kept boards in `canUndo` and `canRedo`,
and SHALL number the run in play (`board`). The number SHALL change when the
board is replaced or restarted, and a run brought back SHALL return under the
number it had, its restarts' runs included, so that what the app holds per run
can follow it. A run begun SHALL take a number higher than every run before it.

#### Scenario: A board is brought back by Undo

- **WHEN** a board is replaced and Undo at the new board's first position
  brings it back
- **THEN** `canUndo` was true there, and the returned board's notification
  carries the number it had before it was replaced

#### Scenario: A restart numbers its run

- **WHEN** a board is restarted, replaced, and brought back by Undo
- **THEN** the run after the restart has its own number, which it has again
  when brought back, and Undo across the restart returns the board's first
  number

### Requirement: A load reports the board once

While the midend replays a save's log it SHALL send no change notification.
When the board is as the save holds it, it SHALL send the board's id, its
params, its state and its status, once each. A replayed step is made as a
player's and is not one: a state reported midway carries a position the player
never sees, and the app keeps what it holds per board by the states it is told
of.

#### Scenario: A long save is one state

- **WHEN** a save of many moves is loaded
- **THEN** one state notification is sent, at the saved position

### Requirement: A mistake check compares with the one answer, hidden or not

A game's `findMistakes` SHALL compare the player's marks with the board's one
answer, including where the answer is hidden from the player. A hidden answer
SHALL NOT be a reason in `notApplicable.findMistakes`. Where the game's solver
or search did not establish exactly one answer, no mark SHALL be flagged
against an answer. A broken rule a game reports besides, with an answer or
without one, is the game's to state, and the result is empty without an answer
where its spec states none.

#### Scenario: A hidden answer is checked

- **WHEN** the player runs Check & Save in Mines with a flag on a square that
  has no mine
- **THEN** the flag is highlighted as a mistake and the board is not saved

#### Scenario: A board whose solver finds two answers

- **WHEN** `findMistakes` is asked on a Keen board whose clues solve two ways,
  with a digit entered that neither answer holds
- **THEN** the result is empty, since no one answer says the digit is wrong

#### Scenario: A broken rule on a board with no answer to compare with

- **WHEN** a Clusters board's solver cannot finish it from the givens, and the
  player's colors break the game's rule at two squares
- **THEN** `findMistakes` reports those squares, which its rule check finds
  with no answer, and flags no square for its color alone

### Requirement: A move that leaves the board as it was is no step of the history

The midend SHALL compare the state a player's move returns with the state
before it, part for part, and SHALL NOT record a move that leaves it the same.
It SHALL answer that input as a UI-only change, after the game's
`changedState`, with no animation. A game writes nothing for this. A state that
differs only where no frame shows it has changed, and its move is a step. A
move replayed from a save or through `playMoves` SHALL be recorded as written.

#### Scenario: An erase key on an empty square

- **WHEN** a game answers the erase key on an empty square with a move that
  empties the square
- **THEN** the input is claimed and the frame repainted, the move counter
  stays where it was, and the moves ahead of the cursor are kept for Redo

#### Scenario: A drag passes over a mark that changes nothing

- **WHEN** a drag marks one square, passes a square its mark leaves as it was,
  and marks a third
- **THEN** the two marks that changed the board are one step of Undo

#### Scenario: A drag whose first mark changes nothing

- **WHEN** a move is in the history, and a drag's first mark leaves the board
  as it was and its second changes it
- **THEN** one Undo takes back the drag and leaves the earlier move

#### Scenario: A save holds such a move

- **WHEN** a save whose move log holds a move that left the board as it was is
  loaded
- **THEN** it loads with every move where the save has it, and saves again as
  it was

#### Scenario: A hint asks for such a move

- **WHEN** the gesture of a hint's step makes only a move that leaves the
  board as it was
- **THEN** the step never completes, and the hint is thrown as the game's
  defect

### Requirement: An input that changes what the `Ui` shows is a UI-only change

Where `interpretMove` answers that nothing happened and what the `Ui` shows
has changed, the midend SHALL treat the input as a UI-only change: claimed,
announced and painted. A part of the `Ui` hidden before and after shows the
same wherever it sits. Where only such a part changed, the midend SHALL ask
for a repaint, claim nothing and announce nothing. A game writes nothing for
this, and the suite SHALL assert over every registered game that no input
left unclaimed changes the frame.

#### Scenario: A press that hides the cursor and is declined

- **WHEN** a game hides its shown cursor on a press and answers that nothing
  happened
- **THEN** the press is claimed, a transition is announced, and the cursor is
  gone from the next frame

#### Scenario: A declined press that parks a hidden cursor

- **WHEN** a game moves its hidden cursor to the pressed square and answers
  that nothing happened
- **THEN** the press is not claimed and no transition is announced
- **AND** a repaint is asked for

#### Scenario: A declined input that touched nothing

- **WHEN** a game answers that nothing happened and its `Ui` is as it was
- **THEN** the input is not claimed and no repaint is asked for

#### Scenario: A hint's drag from a press the midend claimed

- **WHEN** a hint's gesture drags from a press the game answered nothing to
  and that changed what its `Ui` shows
- **THEN** the drag and its release are played, as the view tracks that press

### Requirement: A game ID whose board is already solved opens

A game ID whose description is a solved board SHALL open, whoever wrote it,
and the player SHALL be shown the finished board as one they had just solved.
Passing a solved board over SHALL be a rule of dealing alone.

#### Scenario: A sorted Fifteen is typed in

- **WHEN** a player opens a Fifteen game ID whose tiles are already in order
- **THEN** the board opens, and its status is solved at move 0

#### Scenario: A generator's own solved board is opened by its ID

- **WHEN** a generator writes a board that is solved before a move, and that
  board's game ID is opened
- **THEN** the board opens, and its status is solved at move 0

### Requirement: The win flash is one traveling highlight in every game

The win flash SHALL be a highlight that travels the board's elements in the
order of their positions, lowest first. It SHALL last the same time on every
board of every game, light every element once for one stretch, and leave the
last element dark as it ends. The highlight SHALL cover a fixed share of the
route and never less than one step. It SHALL start when the winning move's own
animation has ended.

#### Scenario: A large board and a small one

- **WHEN** a 3x3 board and a 30x30 board of one game are won
- **THEN** both flashes last the same time, and at no moment between the first
  element lighting and the last going dark is the small board wholly unlit

#### Scenario: A win by a move that slides a tile

- **WHEN** the winning move animates
- **THEN** no element is lit until the tile has come to rest

### Requirement: The highlight leads in one color and follows in another

The highlight SHALL have two tones that travel together: a leading edge, a
fixed and smaller share of it, and a body behind. An element SHALL show the
lead as the highlight reaches it and the body after, on a route of any length.
The lead SHALL be the `FLASH_LEAD` role and the body the `FLASH` role, so that
an element resting in one of the two colors is seen under the other.

#### Scenario: A field of the body's color

- **WHEN** a board whose every element rests in the body's color is won
- **THEN** the leading edge is seen crossing it

#### Scenario: A route one step long

- **WHEN** a board with a single element is won
- **THEN** that element shows the lead's color and then the body's

### Requirement: A game gives each element a position, and the route is which position it gives

A game SHALL ask `Flash.win(position)` for each element it can light and paint
the element in the tone it answers. The position SHALL be its step from the
start where the board holds a path, its step clockwise from the bottom-left
corner where it holds a loop (`loopSteps`), its distance from the source where
it holds a network fed from one, and `sweepStep` of its center otherwise: a
diagonal from the bottom left to the top right.

#### Scenario: A board with no grid

- **WHEN** a game whose elements are points or regions is won
- **THEN** the sweep crosses them by where each is drawn, bottom left first

#### Scenario: A loop that does not touch the bottom row's left end

- **WHEN** a loop is won whose lowest row is reached only on the right
- **THEN** the highlight starts at the element of the loop nearest the board's
  bottom-left corner and leaves it clockwise as the player sees it

### Requirement: A player who asked for reduced motion sees a still win flash

Where the player's system asks for reduced motion, the win flash SHALL light
every element at once for a shorter time and SHALL NOT travel.

#### Scenario: The same win under reduced motion

- **WHEN** a board is won with reduced motion requested
- **THEN** every frame of the flash lights either every element or none, the
  whole board in the lead's color and then in the body's

### Requirement: A step drops the boards kept after the board in play

A step made on the board in play, a move or a restart, SHALL drop the boards
kept after it, as it drops the steps ahead of the cursor, and SHALL keep the
boards before it. Replacing a board SHALL drop the boards kept after it.
Neither SHALL be written to a save or survive the page: another board is no
part of this one's save.

#### Scenario: A move keeps the boards before

- **WHEN** a move is made on a board that replaced another, and undone
- **THEN** Undo at the first position brings back the board replaced

#### Scenario: A move drops the boards after

- **WHEN** Undo has brought back a board and a move is made on it
- **THEN** Redo at its last position returns to no other board

### Requirement: A reference shown counts as help

`getReference()` SHALL mark the board as helped, as a hint shown does, in
every game with a reference aid, for the reference is fetched only to be
shown. The board's time SHALL then read as assisted until a new board.

#### Scenario: Dominosa's list opened

- **WHEN** a Dominosa player opens the reference and then finishes the board
- **THEN** the timer reports the board as assisted

### Requirement: A hint step may name reference items

A `HintStep` MAY carry the keys of reference items its reasoning reads.
While such a step is displayed, `getReference()` SHALL return those keys as
the model's `hinted` items, and none otherwise.

#### Scenario: The words through a letter

- **WHEN** a Wordtrail step reasons from the words still fitting through a
  letter and the panel is open
- **THEN** the panel's model names those words' keys as hinted

### Requirement: A reference model may ask for a search box and filters

A reference model MAY ask for a search box, MAY declare filters, each a
label and the item statuses it shows, and MAY put each section in a named
group. A model with none of these SHALL be shown whole.

#### Scenario: A dictionary's filters

- **WHEN** Wordtrail's model is read
- **THEN** it asks for a search box and declares "Fits", showing outstanding
  words, and "Found", showing placed ones

#### Scenario: A dictionary's groups

- **WHEN** Wordtrail's model is read for a board asking for three- and
  five-letter words
- **THEN** its sections are in two groups, "3 letters" and "5 letters", and
  Wordguess's and Dominosa's sections are in none

### Requirement: A save opens where its moves no longer play

A save SHALL hold, beside its moves, the position at its cursor: every mark the
player made and nothing the board or another mark gives. Where the moves do not
replay, or lead to another position, the game SHALL open at that position with
its time, its help and its solver record, and with no undo to before it, and
the engine SHALL say so. Reading a position SHALL run no rule of the game.

#### Scenario: A move no build plays

- **WHEN** a save holding a move the game no longer reads is opened
- **THEN** the board is as it was left, Undo is not offered, and the engine reports that the moves are gone

#### Scenario: A rule has changed

- **WHEN** a save's moves replay and lead to a board other than the one saved
- **THEN** the board opens as it was left

#### Scenario: The game goes on

- **WHEN** a board opened so is played on, saved and opened again
- **THEN** the moves made since can be undone, and Start over returns to the board as dealt

#### Scenario: A dead board

- **WHEN** a Mines board saved on an opened mine is opened without its moves
- **THEN** it opens as it was before that press, the death still counted

#### Scenario: A save from before positions

- **WHEN** a save holding no position has a move the game no longer reads
- **THEN** it is refused

### Requirement: A board its hint can finish has a move target

The midend SHALL say a target beside the moves made: `min` where the game's
planner proves no line shorter, and otherwise `par`, the moves the hint
takes from the board as dealt to
the end. A board with neither SHALL have none, but where its deal states its
shuffle.

#### Scenario: A board that takes a search

- **WHEN** an Unreasonable board whose hint stops short of the end is opened
- **THEN** no target is said, and no moves in a game that does not count them

### Requirement: Going over a move target costs nothing

A target SHALL be one number, never padded, and passing it SHALL change nothing
on the board. No best count SHALL be kept between boards.

#### Scenario: A player goes over par

- **WHEN** a player makes more moves than the target
- **THEN** the board plays on, and the moves are counted beside the target

#### Scenario: Solve finishes the board

- **WHEN** the player asks for the solution
- **THEN** no target is said, since the count is not theirs

### Requirement: The midend counts the moves of a game that does not

A game without `Game.moveTarget` SHALL have its moves counted by the midend,
one for each made since the board was dealt or restarted, and said only
with a target.

#### Scenario: A game with no status bar of its own

- **WHEN** a Lamps board is opened whose hint finishes it in nine moves
- **THEN** the status bar reads `Moves: 0 (par 9)`

### Requirement: No player waits for a move target

A board dealt ahead SHALL carry its target; any other board's SHALL be worked
out once the board is on screen, a part at a time, so that a press is answered
between.

#### Scenario: A board opened by its ID

- **WHEN** a board of a game with a target is opened by its ID
- **THEN** it is drawn and can be played, and its target is said soon after

### Requirement: The move target is a preference of every game with a hint

The midend SHALL offer a `show-target` boolean preference ("Show move target")
in exactly the games with a hint, on by default, and SHALL look for no target while it is
off.

#### Scenario: The preference is off

- **WHEN** the player switches `show-target` off
- **THEN** the status bar gives the moves alone, and so does nothing else say a
  target

### Requirement: The solved message sets the moves against the target

The message on a solved board that has a target SHALL give the moves made
against it, beneath the time: under, over or right on par, or the fewest
possible, or what the fewest is. With the timer off it SHALL say whether the
app helped, as the time's line does.

#### Scenario: A board finished under par

- **WHEN** a board of par 17 is finished in 16 moves with the timer on
- **THEN** the message says `16 moves, 1 under par`

#### Scenario: With the timer off, after a hint

- **WHEN** the same board is finished so with the timer off and a hint taken
- **THEN** the message says `Finished in 16 moves, 1 under par, with help`

### Requirement: The status bar is put together by the engine

A game SHALL give what it alone has to say in the status bar as parts
(`Game.statusParts`), an empty one left out. The engine SHALL say the moves and
the target first, then the parts in their order, with the same gap between any
two. A game SHALL say no moves and no target.

#### Scenario: A game with two parts

- **WHEN** a board of regions of five opens with seven numbers unmet and a par
  of 27
- **THEN** the status bar reads `Moves: 0 (par 27)   Region size: 5   Clues left: 7`
