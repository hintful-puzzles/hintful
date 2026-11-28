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

The example view is a component of its own that renders, in the board area's
place, its own `<puzzle-context>` with a non-interactive `<puzzle-view>`: a
second `Puzzle`, on a second worker. It stops the three puzzle events at its
root, so none of the screen's handlers runs for it.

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
names a fixed board. A fixed board stays the fallback for a game whose
callout target is not guaranteed on a played board; none is known yet.

For that method, read from the midend on 2026-11-28:

- `executeHint` is not the way: it plays a step's gesture in slow motion and
  needs a draw state. `engine/testing/plan-walk.ts`'s `walkHint` has the
  loop to follow: ask, play each step's `move` with `executeMove`, stop once
  solved. It is test code, so the midend gets its own.
- Ask through `askHint`, not `computeHintPlan`, which marks the board helped
  and throws where the tier promised deduction. A refusal goes to Solve.
- `load` shows how to arrive at rest: commit under `replaying`, which
  silences the notifications, then `clearAnimation`, `emitIdChange` and
  `afterTransition`. A win's flash is armed by `setupAnimation` like any
  other animation, so `clearAnimation` drops it.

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
planning game's reads its position, as `claimWitnesses` does. This was read
from the code and has not been compiled yet. 2.3 tries Mines first, then
Pegs, before any other game's callouts are written.

**What a game supplies** is how its state reads, and what each sort is drawn
on. Neither finds the part:

- *The reading.* A game with `Game.rules` already has it, every fill game
  and Mines included (the earlier draft said Mines had none, which is no
  longer so). `describedRules` gains the finders beside `violations`, from
  the same `grid`, `space` and `deals`. Guess, Wordguess, Blackbox, Galaxies
  and Rectangles declare no `rules`, but each builds its module's `Dealt` in
  its hint or solver, apart from Wordguess, which 2.3 reads first. Whether
  they take `Game.rules` or a reading of its own is 2.3's to settle: `rules`
  also feeds the live error marks and the violation guard, and a query game
  may want neither. A planning game's reading is its position.
- *What a sort is drawn on.* A cell is the engine's `CELL`. Any other sort
  needs the renderer's own `MarkKind` and the element it is drawn as (Guess'
  scored row is `ROW`, by index). A voice's `kinds` maps a sort to a kind,
  but takes elements the planner has already made, so it is not enough by
  itself: the missing map from a description's index to the drawn element
  is the engine capability 2.3 adds.

**Two guards, both deriving their population from the descriptions:** every
callout finds an instance on finished examples of every preset, and showing
it changes the frame the renderer draws. The second catches a role or sort
the renderer does not paint, which the compiler cannot see.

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
only read (`src/dialog-dismissal.test.ts`). **The handover from the card is
2.2's to test**: the history entry is kept only where the example's
`wa-after-show` comes before the deferred check that follows the card's
`wa-after-hide`.

**The chords are not covered by that.** `handleBubbledKeyDown` listens on
`window` and asks about no dialog, so Ctrl+Z over a modal still undoes on the
player's board. The view stops `keydown` at its root, and 2.2's test presses
a chord over the example and compares the player's board. Whether the other
dialogs let a chord through to the board is the same defect: 2.2 checks them,
and if they do, the fix goes in the handler, for every dialog, instead.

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
  view pauses it. `setTimerPaused` holds one flag, which
  `<puzzle-context>` also sets from the page's visibility, so a tab hidden
  and shown again would restart the clock under the view: the pause needs
  both reasons, not one flag two callers write.

None of these is a close call to bring to the owner now. 3.1 looks at them
in the app.

## Open

- Whether a part with no instance on a played board (a Guess color never
  guessed) needs the fixed-board fallback.
