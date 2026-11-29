## Context

Read from the code on 2026-11-23 (re-check before relying on it). The card is
`src/components/first-open-card.ts`, opened by `showFirstOpenCard` in
`src/screens/puzzle-screen.ts` once the first board is on screen. The screen's
`<puzzle-context>` owns one `Puzzle` (one worker, one midend); everything the
screen remembers (last board, autosave, played date, params) is done in
handlers on that element's events (`puzzle-loaded`, `puzzle-game-state-change`,
`puzzle-params-change`), which bubble and are composed.

## Decisions

### The example is a second puzzle, not the live one with the board set aside (1.1)

The example view is a component of its own that makes a second `Puzzle`, on a
second worker, and provides it to a non-interactive `<puzzle-view>`. There is
no `<puzzle-context>` between them (2.2; the first design had one, and stopped
its events at the view's root): that element dispatches the three puzzle
events, so without it none of the screen's handlers can run for the example.
The second `Puzzle` deals nothing ahead (`dealsAhead: false`), so it takes no
board kept for the player's next New game. Closing the view ends its worker
even in the middle of a deal (`Puzzle.delete`).

Why: "counted for nothing" is then structural. No flag has to reach the
autosave, the last-board record, the timer, the status line, the end
notification or the hint words, each of which reads the screen's own
`Puzzle`. The player's board is never touched, so a shared link's board, a
remembered board and a board dealt for this visit all come back as they
were, with no save-and-restore. Setting the live board aside would need a
save, a flag in each of those places, and a restore that can fail. The cost
is a second worker's start, once, on a first open.

**Play from the example** removes the view, and the screen's board is shown
again. The owner's first lean was to deal another where the board behind the
card was dealt for this visit. With a separate example that board was never
solved, so it is kept: the player plays the board they would have had.

### The example is played to its end by the game's own hint (1.1)

The example is dealt at the params the screen's puzzle has (the size being
opened), then finished in its worker without animation: hint steps are
applied one after another until the board is solved, and Solve finishes any
part the hint refuses. A new midend method does this, with a step budget,
and arms no flash: the example is shown at rest.

Why the hint and not Solve alone: a query game's finish is its questions.
Mines' board has no mines until the first square is opened, so Solve alone
has nothing to show; its hint opens the middle and deduces the rest. Guess's
hint makes the guesses that find the code, so the rows are there to point
at. A fill game's hint ends at the same board Solve gives. A moving-pieces
game's hint ends at its goal. So one rule serves every kind, and no game
names a fixed board.

The method is `Midend.playOut`. It asks through `askHint`, not
`computeHintPlan`, which marks the board helped and throws where the tier
promised deduction. A game its hint loses goes back to the start for Solve.
**A size that cannot be dealt or finished gives way to the first preset**
(`dealSolved`): a shared link may hold a board no generator makes, and a
smaller example teaches more than none.

Measured on 2026-11-28 over the 267 boards of `gatePresets`: every one ended
solved and none was lost, Solve was needed on Unreasonable tiers alone, and
the dearest (Pegs' 7x7 Octagon) took 1.4 s of CPU. The slice leaves out each
game's largest board, so a shared link to a large board of a searching game
may take longer. The view opens at once and Play ends the wait.
`src/guards/play-out.test.ts` holds the first three.

### A callout is a narrated step with no move (1.2)

The midend gains an active callout, narrated and drawn as a Check's verdict
is (`activeCheck`, read by `narratedStep` and `drawnHintStep`): a `Sentence`
whose references mark the part. The game's renderer paints it from
`stepMarks`, the app measures and colors its marks through
`HintPresentation`, and picking the reference's pill flashes it. A callout
therefore reads exactly as a hint does, and no renderer changes.

### A callout is a binding, its marks and its words (1.2)

Settled 2026-11-28. Under `help:`, each callout is what a technique's `says`
is, without a conclusion:

```yaml
help:
  callouts:
    - for: "k in clues(count), c = at(k), M = {d in adj8(c) where value(d) = 1} where |M| > 1"
      marks: { outline: { number: "{c}" }, stripes: { mines: "M" } }
      says: "{outline number: a number} counts {stripes mines: the mines} around it"
```

- **`for` is the binder list a technique has**, in the formula language, so
  a part is named in the description's own terms (a clue kind, a value, a
  unit, a layer of a position). The instance shown is **the first binding
  that holds on the finished example**. A `part:` name alone, the earlier
  draft, could mark a number but not the mines it counts, and that relation
  is what a newcomer needs to see. It was also a second vocabulary beside the
  formulas.
- **`marks` is by role and sort**, as `steps` declares marks. Only `outline`
  and `stripes` are allowed: a `ring` is what a step decides, and a callout
  decides nothing. This narrows the task's list of roles.
- **`says` is a stated clause with references and literal words only**: no
  number terms, `if`s or counts. The help page has no board to read them
  from, and it shows the same words with the references as plain text. So a
  reference's words must read without the mark ("a number", never "this
  number" or "the outlined number").
- **The compiler refuses** a `for` that names anything the description does
  not have, a set that is not of its sort, a reference to a mark the callout
  does not state, and a mark that no words name.

**It compiles to a finder**, one function a callout, giving the elements by
role and sort, or `null` where no binding holds. An answer game's finder
reads the whole grid, in the answer check's environment (`answerCheck`,
`bindingLoops`), so it may read `value` and the deal but not `cand`. A
planning game's reads its position, as `claimWitnesses` does. Both compile
and draw (Mines and Pegs, 2026-11-29). **A game with `Game.rules` wires
nothing**: `describedRules` runs the finders, and the midend speaks them
with each cell on `CELL` (`rulesCallouts`, `engine/hint/callouts.ts`). Any
other game declares `Game.callouts`, a planning game with
`positionCallouts`. A line of wiring in every game would go over the
`game-lines` ceiling, which only goes down. **The midend shows one with
the last move as its move**, as a check's verdict has, so a renderer that
reads a step's move finds one. **The help page unwraps the references
itself** (`calloutText`), since the build configuration imports nothing of
the engine; the guard holds its sentence to the one the midend says.

**What a game supplies** is how its state reads, and what each sort is drawn
on. Neither finds the part:

- *The reading.* A game with `Game.rules` already has it, every fill game
  and Mines included (the earlier draft said Mines had none, which is no
  longer so). `describedRules` gains the finders beside `violations`, from
  the same `grid`, `space` and `deals`. Guess, Wordguess, Blackbox, Galaxies
  and Rectangles declare no `rules`, but each builds its module's `Dealt` in
  its hint or solver, apart from Wordguess, which 2.3 reads first. Whether
  they take `Game.rules` or a reading of its own was 2.3's to settle: `rules`
  also feeds the live error marks and the violation guard, and a query game
  may want neither. **Settled 2026-11-29: a reading of its own**, a
  `describedRules` given to `rulesCallouts` and not to `Game.rules` (Guess,
  whose rows include a won board's last). A planning game's reading is its
  position, and its compiled rules find the callouts, so what the board
  deals and its variations are the ones its moves read (Flip's `flips`,
  Twiddle's `orientable`).
- *What a sort is drawn on.* A cell is the engine's `CELL`. Any other sort
  needs the renderer's own `MarkKind` and the element it is drawn as (Guess'
  scored row is `ROW`, by index). A voice's `kinds` maps a sort to a kind,
  but takes elements the planner has already made, so it is not enough by
  itself: the missing map from a description's index to the drawn element
  is the engine capability 2.3 adds: `drawnAs(kind, at)`, by the sort's
  name (Guess' `clue score` on `ROW`).
- *A variation's part.* A callout names its variation in `on`, and a finder
  takes the board's variations last. On a board without it the finder gives
  `null`, as for no instance, and the view leaves it out. So the guard lets
  such a callout be missing from a board, and needs one board that shows it.

**Two guards, both deriving their population from the descriptions:** a
callout finds an instance on finished examples, and showing it changes the
frame the renderer draws. The second catches a role or sort the renderer does
not paint, which the compiler cannot see (Map stripes no region). With 2.4
every game states a callout, and the first guard refuses a description
without one. It reads the skeletons' too, so that `new-game.sh` makes a game
that has one.

**A part may be missing from a board, and the view leaves its callout out**
(settled 2026-11-29; this was the open question of a fixed-board fallback).
A fixed board would not be of the size being opened, and some sizes never
have the part: none of 40 deals of Unequal's 5x5 Easy had a sign. So the
first guard asks for a callout on every board, and for each callout on more
than half of its game's boards, or on one where it is a variation's. A game
whose part can be missing states a rule every board has as well. What is
given up is that every callout shows on every board; a flag for the ones
that may be missing would be read by the guard alone.

**One deal of a type does not show that a filter always binds.** Over up to
40 deals of each type (2026-11-29), Mosaic's "two shaded squares or more"
left 5 of 40 3x3 boards with no callout, where the guard had passed. ABCD
(1 of 40) and Mathrax (2 and 3) lost theirs too, and are fixed the same day.
The other games that had callouts then showed one on every board, though the
dearest types dealt fewer than 40 (Group's as few as one).

`help-pages` owns the callouts and their words, `build-pipeline` the
compiler's refusals, and `app-shell` the view that shows them. 2.3 writes
the first two deltas.

### The example view is a modal over the whole screen (1.3)

Settled 2026-11-28, from the code. The example view is a `wa-dialog` the
size of the window. Its board takes the room the panels would
have had, so it is at least as large as the board it covers.

Why a modal, and not a swap inside the screen's grid: the controls, the Bar,
the Menu and the type chips all act on the screen's own `Puzzle`. Left live
beside the example, Hint or Undo would change the player's hidden board. A
modal makes all of them inert at once and closes on Escape. It is a
`wa-dialog` and not a native `<dialog>` because `utils/back-closes.ts` closes
only Web Awesome's on Back. It needs `light-dismiss`, as a dialog that is
only read (`src/dialog-dismissal.test.ts`). **In the handover, the card closes
only after the example's `wa-after-show`**: the history entry is kept only
while some dialog is open, and the example's code may still be loading when
its button is pressed.

**The chords are not covered by that.** `handleBubbledKeyDown` listens on
`window` and asked about no dialog, so nothing kept a chord over any Web
Awesome dialog from the player's board, or from taking a text field's own
undo. The fix is in the handler, for every one of them (`dialogIsOpen`). The
native `<dialog>`s are left out: the switcher stops its own keys, and a chord
over the Menu is a command chosen from it.

- **Layout.** Top to bottom on a `tall` window: "*Game*: a solved example",
  the board, the callouts, and Play. On a `wide` or `short` one the
  callouts and Play are a column beside the board. The shape comes from
  `windowShape`, as the screen's does. The callouts scroll in their own area
  when there is no room, so the board and Play are always in view.
- **The callouts are a list of buttons**, each showing its whole sentence,
  and all are visible at once: a stepper would hide how many there are.
  Picking one marks its parts and replaces the last one's marks, and picking
  it again clears them. The sentence's references are colored as a hint's
  are once it is picked. The first is picked when the view opens, so the
  player sees what picking does.
- **Keyboard and screen reader.** The buttons are ordinary tab stops with
  `aria-pressed`, and Play has the focus on opening. The board is a figure
  labeled "a solved example of *Game*". A picked button's sentence is read
  as its name, so no live region repeats it. A mark's place is not spoken,
  as a hint's is not.
- **The player's timer.** It runs only once the board has a move
  (`timerRunning`), so it can tick under the view only over a board already
  played. Time spent on the example is not time spent on the board, so the
  view pauses it. `setTimerPaused` holds one flag, so `<puzzle-context>`
  alone sets it, from both reasons: the page's visibility and its
  `timer-held`. With two callers, a tab hidden and shown again would restart
  the clock under the view.

None of these is a close call to bring to the owner now. 3.1 looks at them
in the app.

### What each kind's example teaches (3.1, judged in Chrome 2026-11-29)

- **A fill game** (Solo): the rule, on a finished block whose numbers can be
  counted. Enough to start.
- **A lines game** (Pearl): what each circle asks of the loop, beside the loop
  itself. That the line is one loop is shown and not said.
- **A moving-pieces game** (Pegs, and 2.4's last ten): where it ends, and not
  how a piece moves.
- **Mines**: a number beside the mines it counts. Enough to start.
- **Guess**: how a row is scored and what a won one looks like, on the rows of
  a whole game.

## Open

None.
