# Testing a game

How a game change is verified: which tier a test belongs in, what a new game
ships, how a hint's positions and a frame are pinned, what to do when the
boards a seed deals move, the rules that keep the suite deterministic, what
runs at a commit and at a push, and what a game and a new guard owe the
cross-game guards. Writing tests is here; assessing them (the mutation probe,
`npm run probe`) is [`test-strength.md`](./test-strength.md). The specs are
[`testing`](../openspec/specs/testing/spec.md) (the tiers, the render
harness, determinism under load, a hint test's pins,
the boards a cross-game sweep walks) and
[`build-pipeline`](../openspec/specs/build-pipeline/spec.md) (what the gate
runs, and what a commit may leave to the push and to CI).

## What every game does

1. A game ships test data, not tests: its `<game>.cases.yaml`, with a `hint`
   pin for every rung and its `tiers`. See "What a new game ships" and
   "Pinning a hint's positions".
2. Write the game's first save with `npm run save-fixtures`, and commit it.
   See "A save an earlier build wrote".
3. Run `npm run game -- <id>` after each concern you change: every
   cross-game guard's cases for the game. See "A game's verdict in one
   command".

A change to the engine is tested in the engine:

4. Test a capability on a fixture game, at the lowest tier that fits. See "A
   capability is tested on a fixture" and "The test tiers".
5. Deal every board from a fixed seed or write its desc down. Give no test a
   timeout or an elapsed-time assertion. See "Seed-deterministic, never
   clock-gated".
6. Break the line each new test is for, see it fail, and put it back. See
   "Break the code under a new test".
7. Run the app, commit, and push once when the session's work is done. See
   "What runs when".

## Sections

| Section | Read it when |
| --- | --- |
| The test tiers | you are deciding where a test goes, or which environment and setup file it needs |
| – Stand in for a module with a spy | a test must replace or observe another module's export |
| – Focus after a pointer press | a component test asserts where keyboard focus lands after a press |
| Pinning a hint's positions | your game gains a hint rung, or a hint test needs the board a sentence fires on |
| – A rung the scan finds no position for | `npm run hint-scan` exits 1, or you are about to list a rung in `unreached` |
| – A kind a rung id does not say | a test needs a case of a rung, a step's shape, a later leg, or a position off the hint's own line |
| – Follow a plan through `walkHint` | a game's own test follows its hint, or its internal firings, from a position |
| A game's verdict in one command | you are writing or changing a game and want everything the collection asks of it, in a minute |
| A game played in the browser | a game's play changes in a way a player sees |
| Render scenarios | your game draws a highlight, an overlay, a cursor or an animation frame |
| – A frame that needs the browser | a check has to be made in the running app and the frame is deep in a game |
| – Watching an offline update | a change touches the service worker, `pwa.ts`, the precache's build plugins or the offline status in Preferences: the push runs `npm run offline-smoke` |
| – A snapshot cannot see a hole | a change moves the canvas geometry: a margin, an origin, `computeSize` |
| Observing a midend | a test asks what the midend told the app: status bar, timer, repaint requests |
| – A double of a game | a test needs a game that is none of the real ones |
| Render-op vocabulary | an op assertion never matches, or you are matching a ring, a circle or a color |
| What a new game ships | you are writing a new game's tests |
| A save an earlier build wrote | you add a game, or change the shape of a move, of the save envelope or of what a board holds of the player's |
| When the boards a seed deals move | you change a generator, a solver it gates on, a codec or an RNG-drawing library, or a hint-walk snapshot moves |
| – Finding why a deal moved | a change meant to move no board moved one |
| Seed-deterministic, never clock-gated | a test needs a particular board, is slow, flaky under load or hangs, or you want to give it a timeout |
| – A test that fails only in a full run | a test passes alone and fails in the suite |
| Right-sizing the gate | a test is expensive and you are deciding whether to shrink, defer or retire it |
| – What runs when | you want to know what a commit, a push and CI each test |
| – Committing while you work | you are about to commit or push, or a `npm run beside` stopped |
| – Running the slow tier | a refactor moves a solver, a generator or a hint planner |
| – Showing a refactor changed nothing | a split or rewrite should leave what a game does exactly as it was |
| – Narrowing a game's own sweep | a game's own property test is expensive |
| Break the code under a new test | you have just written a test, or made one cheaper |
| A shared module needs its own tests | you extract logic from a game into `src/engine/` |
| – A capability is tested on a fixture | an engine test runs on a game's compiled module, or a born game names a capability no fixture does |
| What a game owes the cross-game guards | you add a game, a hint, a difficulty contract, a `Ui` field or a mistake overlay |
| – How a cross-game guard finds its population | you are writing a cross-game guard, not a game |
| – Slicing a preset sweep for the gate | you are writing a cross-game guard, not a game, and it walks boards |
| – Deal through `dealt` | you are writing a cross-game guard, not a game, and it deals boards |
| – Walk a midend's hints through `walkHints` | you are writing a cross-game guard on what pressing Hint shows or plays |
| – One board of each kind, and the rest in the slow tier | you are writing a cross-game guard, not a game, and it could walk more of the same |
| – A cross-game guard the hooks can narrow | you are writing a cross-game guard, not a game: its case titles and whole-sweep assertions |
| – A sweep too long for one worker | a cross-game sweep alone would take more than half a CI shard's run |
| – A rule about source shape | you want to refuse a way of writing our own code, or a guard would read source text |
| – A script under `scripts/` | you add a script, or convert or delete one |
| – One concept under several names | you suspect games name the same `Ui` or draw-state field differently |
| Metrics and instruments | you start or end a refactoring change, read a jscpd, madge or biome figure, or choose a game by what it would share |
| – Timing anything under vitest | you are about to time a test, a generator or a refactor |

## The test tiers

Reach for the lowest tier that fits; Playwright is visual and integration
smoke only. The tiers are the
[`testing`](../openspec/specs/testing/spec.md) spec's:

- **Tier 1**, pure logic (the `Game` implementation, solver, generator,
  codecs): the default `node` environment, no setup.
- **Tier 2**, render ops: drive `redraw` against the shared recording
  `GameDrawing` and assert draw calls. Still `node`.
- **Tier 2.5**, render scenarios and snapshots through
  [`src/engine/testing/`](../src/engine/testing/): a real `Midend` driven to
  a frame. New render code should ship one (§ "Render scenarios").
- **Tier 3**, components and persistence: opt the file into `happy-dom` for
  Lit components. Every file has a fake IndexedDB
  (`src/test-setup/indexeddb.ts`); import that module only for `resetDb`.
  Every `happy-dom` file gets the stubs Web Awesome needs to mount and open,
  and an empty body after it (`src/test-setup/dom.ts`), so do not import
  them. A component one file defines is defined in every later file in its
  worker, so a bare `<wa-dialog>` stand-in can be the real one.

### Stand in for a module with a spy

Replace another module's export with `vi.spyOn` in a `beforeEach` and restore
it in `afterEach`; never `vi.mock`, `vi.doMock` or `vi.hoisted`. The suite
runs with `isolate: false`, so a worker's module graph outlives each file and
a mock misses any importer an earlier file already loaded. Spy on the real
export (`vi.spyOn(toast, "showToast")` after `import * as toast from …`), or
on a shared object's method. `lint/no-module-mocks.grit` refuses the three
calls; `src/screens/puzzle-screen.test.ts` is the exemplar.

### Focus after a pointer press

Do not assert where focus lands after a press in `happy-dom`: it focuses
nothing on `mousedown`, so "this press does not take focus from the board"
passes whether or not the code is right. Assert the cause the code controls
(the `mousedown` default was prevented), and say in the test that it is a
proxy. Check the consequence in Chrome: `document.activeElement` after the
press, and a physical key reaching the game straight after. Exemplar:
`src/puzzle/components/keys.test.ts`.

## Pinning a hint's positions

Pin one position for every rung the game declares, with one
`describeHintPins` call in `<game>-hint.test.ts`, and let
`npm run hint-scan -- <the test file>` write the pins; a born game's pins
are its cases file's `hint` section, and the scan takes that file. Never
write a seed scan for a hint position. The scan prints a line a board, and
`hint.seeds` (12 when omitted) bounds it: a first scan of a large game is
quicker at 3. It ends by running `hint-quality` scoped to the game, and
names each wording that guard refuses.

`describeHintPins`
([`testing/hint-positions.ts`](../src/engine/testing/hint-positions.ts))
keys each pin on a rung's id ([`hints.md`](./hints.md) § "Name the rung a
step speaks"); its doc says the tests it declares, the sentence snapshot that
holds a rung's wording among them.

- **Adding a rung is: name it, run the command, read the count.** The scan
  writes each pin under how many of the positions walked it held on, which
  is the power argument the pin owes ([`method.md`](./method.md)): a rung
  that held on a handful of several hundred is the one to watch.
- **A pin that still fires is left alone**, since tests and snapshots are
  written against its board; `--all` replaces every pin the scan found.
- **Draw a pin with `renderPinnedHint(game, pinned(kind))`**
  ([`render-scenario.ts`](../src/engine/testing/render-scenario.ts)), not
  with a `renderScenario` fed the pin's `id` and `moves`, which shows the
  step the plan opens with, not always the pin's.
- **A game whose mid-game board is itself a desc passes `descOf`**.
- **Prefer `pinned(kind)` inside a test to one in a `describe` body**, which
  runs at collection, where a pin that does not load fails the whole file.
- **A refusal is not pinned**, having no step to return. A test that wants a
  lost board keeps the desc by hand and says why beside it
  (`pegs.cases.yaml`'s lost board, an `ids` case).
- **A pin does not keep `aux`.** The scan asks the hint with none, so a kind
  that needs the generator's answer to fire cannot be pinned.

Exemplars: `pegs.cases.yaml` (a born game's pins, one kept by hand), `galaxies-hint.test.ts` (a ladder's rungs,
pinned mid-game) with `galaxies-hint-render.test.ts` (a frame from a pin).

### A rung the scan finds no position for

When the command names a rung with no pin and no position and exits 1, widen
the scan (`params`, `seeds`, `stray`), or build the board by hand and pin
that. A technique no board fires is removed, and
`excused-techniques.test.ts` refuses the excuse. List any other rung in
`unreached` with its reason only when no board is known to fire it. That is a shortfall on show, and empty is the goal. The
scan walks the excused rungs too and says when one fires.

The scan's zero cannot say why a rung did not fire: it follows the hint's own
play, cheapest rung first, on boards the generator deals at the sizes it was
given. "Rare" and "a cheaper rung gets there first" are seldom the true
reason. Before writing an entry:

- **Ask the hint from positions its own play does not visit.** Play random
  shares of the answer and ask from there, give the board the marks only a
  player makes, deal the sizes the scan was not given, and for a generator
  that places pieces only where they are safe, build boards it does not deal.
- **Build the rung's shape and see what decides it.** Where nothing fires
  across thousands of positions, construct the position the rung reads and
  record which rung speaks in its place. A harder rung speaking there is a
  defect.
- **A rung proved dead leaves the list**, with its sentence, and the proof is
  the comment where its reason was. Prove it from the code, then measure it
  off the hint's line too.
- **A rung the game's plan cannot speak is removed from the list, not
  excused by the test.** Where a shared list or type put it there, fix it a
  layer down ([`hints.md`](./hints.md) § "Name the rung a step speaks").
- **What may stay** is a rung on a board no pin can hold, saying so and
  naming the test that builds the board.

A pin found this way is kept by hand, under a comment saying where it came
from and out of how many.

### A kind a rung id does not say

Pin what a rung id does not say as a predicate under `kinds`, over the
opening step, its board and its plan: a step's shape, which of a rung's cases
it is (`step.rung === "trap" && ownRival(step)`), the board's, or the plan's.

- **The plan is the third argument**; a predicate that calls the game's
  `hint` to see it pays for the plan twice.
- **`{ leg: predicate }` is held by any step of the plan**, as a rung id is,
  for a case of a rung that is only a later leg.
  The board a `leg` is given is still the
  one the plan was asked from, so it reads only what play does not change.
- **A predicate reads the step's fields, never its sentence.** A regex over
  `step.explanation` is a name-keyed scan of our own output
  ([`method.md`](./method.md) § "Our own code keys on a reference, a type or
  an id"), and `HintKind` does not take one.
- **A kind may read the board and ignore the step**, for the board on which a
  solver rung fires where no step says so:
  `(_step, state) => firstFiring(state)?.kind === "…"`.

What a scan can be told:

- **`opening`**: moves played on a fresh board before the first hint, for a
  game whose deductions want a mark-all or whose board is dealt by the first
  click (`solo-hint.test.ts`, `mines-hint.test.ts`). Give the callback its
  return type (`(): SoloMove[] => …`): a bare literal widens to
  `{ type: string }` and every kind then fails to typecheck.
- **`ui`**: the `Ui` the hint is asked under, for a kind a candidate reading
  decides (`rome-hint.test.ts`).
- **`stray`**: a second line of play on every board, steered by the game, for
  a rung spoken only off the lines that finish (`guess-hint.test.ts`).

A test file's positions of its own, a render test's frames for one, are the
call's `kinds`: rung ids or predicates under other names, pinned by the same
command.

### Follow a plan through `walkHint`

Do not write the loop that asks a plan, plays it and asks again: hand
`walkHint` ([`testing/plan-walk.ts`](../src/engine/testing/plan-walk.ts)) the
game, a position, a limit on the plans asked, and a visitor for each position
asked, each plan and each step played. It ends on a solved board, on the
test's own `done` (`validateBoard`, a lost game), or on an empty plan, and
says which; a refusal fails the walk unless `refuse: "stop"`, and so does the
limit with `limit: "throw"`. `mistakes: true` is the answer check after every
step. A walk over a game's internal firings, or one that plays a step its own
way, is `walkPlan` with the `plan` and `apply` it needs. A walk through the
midend, as the player meets it, is the cross-game guards'
(§ "Walk a midend's hints through `walkHints`").

## A game's verdict in one command

Run `npm run game -- <id>` while you write a game, after each concern you
change. It takes about a minute and runs what a commit staging the game
would, with the other games' cases and the fixtures' skipped; its header in
[`scripts/game.ts`](../scripts/game.ts) lists the steps. It starts with
`npm run fast-checks` (§ "What runs when"), so it formats every file the
work changed, the engine's included, and its checks read the whole tree:
a refusal there may be another file's, and they read files git does not
track yet. Edit nothing while it runs: it formats and reads the files as
they stand, and a file changed under it reports a refusal that is the race's.

Do not take a green `vitest run src/games/<game>` as the game's coverage. Its
input paths, save round-trip, params codec and its source text (color
literals, hint wording, note vocabulary) are checked by guards outside
`src/games/` (§ "What a game owes the cross-game guards").

- **It names every refusal at once**, each with the guide sections the
  refusing guard cites. A guard that cites none says what it asks in its
  header.
- **A game it has never seen is refused by the records kept by hand**: the
  snapshots of `capability-surface.test.ts`, `params-stability.test.ts` and,
  for a hinted game, `hint-walk-fingerprint.test.ts`, which you write again with `npx vitest run <file> -u` after reading the
  diff, and the ledgers of § "What a game owes the cross-game guards".
- **Green here is a commit's verdict and not the gate's.** It ends by saying
  what it did not run: the other games' cases, the floors over the whole
  collection, the later boards of each kind that CI walks, the gate's checks
  that read no game, and the app.
- **It does not narrow by `-t <game>`**, and neither should you: a name
  filter alone runs a floor over the collection against one game. The scope
  travels as the commit hook's does (§ "A cross-game guard the hooks can
  narrow").

## A game played in the browser

`npm run play-smoke -- <game> [--type <params>]` plays a deal in Chrome, as
`playwright-cli` drives it, on a dev server of its own: a press and a right
press on the board, each with `1` after it, then arrow keys on the zoomed
board, then the hint walked through its beats to the solve. It prints the
moves it saw, how many arrow keys the game took, the hint's sentences and
every error: the console's, an exception, a failed request, or a zoomed board
that lost sight of where the keys act. It exits 1 on any of those, or where
the walk did not solve the board, and screenshots the deal, the zoomed board,
the finish, and the solved board in both schemes. A flip runs it before it is
done, and so does any change a player sees on the board. Look at the
screenshots: the smoke checks that the game plays, never how it looks, and
the traps it handles are in its header
([`scripts/play-smoke.ts`](../scripts/play-smoke.ts)).

It plays the default board, the `--type` given, or the `--id` of one board.
**To look at one position, or at how a move is shown, add `--look <n>`**: it
applies n steps of the hint, screenshots the board and the next step's words,
and films that step being applied into `film.png`. `--phone` shows the page as
a phone in the dark scheme does. A frame no hint leads to is § "A frame that
needs the browser".

## Render scenarios

Test any highlight, overlay or animation frame with `renderScenario`
([`render-scenario.ts`](../src/engine/testing/render-scenario.ts), whose
options type says what it takes). It drives a real `Midend` to the frame by
replaying `Move`s, with no pointer events and no coordinates, and captures
`redraw` through
[`recording-drawing.ts`](../src/engine/testing/recording-drawing.ts). A
pinned hint step, at any leg, is `renderPinnedHint` (§ "Pinning a hint's
positions").

- **Assert what matters with targeted op checks.** They are the guarantee.
- **Keep a `toMatchSnapshot` small**: one settled frame, per capability and
  scheme, as the net for what no assertion names. A record of every scene is
  re-baselined unread. Re-baseline an intended change with
  `npx vitest run --update=all <file>` and commit the regenerated
  `__snapshots__/*.snap`. Pair every snapshot with a targeted assertion, so a
  careless `-u` cannot erase the guarantee.
- **A snapshot names a color by what it paints**, never by its palette index
  ([`draw-op-snapshot.ts`](../src/engine/testing/draw-op-snapshot.ts)), so
  removing a color changes only the frames that painted in it.
- **The recorder refuses what the canvas refuses**: a color the palette lacks
  throws, as it would in the app, and a call the canvas paints nothing for
  (a zero-size rect, a zero-thickness line) is not recorded. Both read
  [`drawing-rules.ts`](../src/engine/render/drawing-rules.ts). A fixture with no
  game gives the recorder a palette as long as its indices reach.
- **The gate writes no snapshot and keeps no orphan.** It runs vitest with
  `--update=none`, as CI does: run a new snapshot's file yourself before
  committing, and after renaming or deleting a snapshotting test, drop its old
  entry with `npx vitest run --update=all <file>`. A bare `-u` takes the next
  word as its value and runs every file.
- **`toSvg(ops, size)`**
  ([`svg-drawing.ts`](../src/engine/testing/svg-drawing.ts)) renders the
  record as SVG for a frame that needs eyeballing. Keep it out of committed
  tests.
- **`moves` reaches a board state; `presses` reaches a `Ui` state.** Prefer
  `moves`. A keyboard cursor lives on the `Ui`, so no `Move` can place it:
  send buttons through `presses` (at `at`, default the origin). Use `presses`
  for a pointer button only when the coordinates are under test. Exemplar:
  `tracks-render-scenario.test.ts`'s cursor frame.
- **On an animated game `moves` lands on animation frame zero**, with the
  previous state still on screen. Pass `settle: true` to run the animation
  and flash clock out first. Asserting both frames from the same `moves`
  pins an animation's endpoints.

Exemplar:
[`render-scenario.test.ts`](../src/engine/testing/render-scenario.test.ts),
a mid-plan hint frame.

### A frame that needs the browser

When a check needs the running app, choose the board so the frame is one
press deep, and do not walk in from a default board. Scan seeds in a
throwaway vitest file for a board whose first press is the frame under test,
or print one seed's board with `npm run game-id -- <game> [<params>] --seed
<n>`, and open `/<game>.html?id=<id>` (`routing.ts` reads `type` and `id`
off the query string).

### Watching an offline update

`npm run offline-smoke` ([`scripts/offline-smoke.ts`](../scripts/offline-smoke.ts))
installs, updates and stalls an update in Chrome, from a server that
redirects and alters pages as the live host does, and fails on a download
that does not end as it should. No test under vitest has a service worker,
and a host that served the build's bytes exactly hid a failure every install
on the live site met. The push hook runs it, about five minutes, when the
push changes a file `UPDATER_ROOTS` in the smoke reach by import
(`scripts/checks/updater-changed.ts`); a module the updater needs that those
roots do not import is added to them. Run it yourself sooner while working
on the updater. What follows is for watching what the smoke does not.

The offline download only shows in a service worker's lifetime, so it is
checked in the running app: build twice, serve both from one static server
that can switch which build it serves and delay every asset (not `sw.js` or
`precache-size.json`), and watch Preferences > Advanced while the second
build installs over the first.

- Label the builds apart with `VITE_APP_VERSION=<YYYYMMDD.sevenchars>`; with
  none, both carry the same default and no update is seen. Build into `dist`:
  `precacheSizes("dist")` writes there whatever `--outDir` says, and the build
  fails after the bundle.
- Leave the page open more than a minute before the second build is served.
  Workbox counts only the first update in 60 seconds of a page as its own and
  drops the worker's messages from any other, so a quick run passes where a
  phone, with a game open, does not. `pwa.ts` therefore listens to
  `navigator.serviceWorker` itself.
- A navigation starts the browser's own update check, so to watch the click
  path switch the build after the page has loaded, then click "check for
  updates".
- Two builds of one tree differ only in the version label, so the game
  worker's chunks keep their hashed names and the update never fetches them:
  the update under test is then a pile of small files. To watch a real
  update, build the second from a source change, a string in
  `src/puzzle/worker/worker.ts` say, reverted after: every chunk that imports
  the worker's entry takes a new name with it. The update rebuilds such
  chunks from the cache (`src/services/precache-rebuild.ts`) and fetches only
  the files whose own content changed, so the server's log lists those. To
  watch a rebuild refused, alter a cached file through the Cache API from the
  page before switching the build: the update fetches that file too, and
  completes. Do not rename files in a build's copy. A chunk whose text changes under its old name is kept from the
  first build, since the precache takes a hashed name as fixed content, and
  the old text cites a file the update deleted.
- Throttle each response's bandwidth as well as delaying it. Progress inside
  a file only shows while its body streams, and a local server sends the
  worker in one gulp. Workbox fetches the files one at a time, in manifest
  order.
- With auto-update on, the page reloads as soon as the update lands, and
  anything logged in it goes with the reload.
- To watch the download's fallback, have the server refuse each path's first
  request: the worker's prefetch takes the refusal and Workbox's own fetch
  gets the file, so the server's log shows each path twice and the update
  completes. To watch an update fail, refuse one path on every request, and
  pick a file under a name the browser has never fetched: an `/assets/` file
  is cached as immutable, so a name seen before never reaches the server.
- To watch a stall, have the server send a file's headers and first bytes and
  never end it: the update fails after the limit twice over, and Preferences
  > Advanced > "show download log" names the file. The log is also how to
  read a failure on a player's device.
- A local server serves the build's bytes; the live host does not.
  Cloudflare rewrites an `http://` link in a page to `https://` on
  `hintful.click` but not on `hintful-puzzles.pages.dev`, so check served
  bytes against the address players use, and have the server alter each page
  to watch a download under a host like that. A device's own network record
  (`chrome://net-export` on Android) shows what the host sent.

### A snapshot cannot see a hole

When a change moves a canvas's geometry (a new margin, a shifted origin, a
grown `computeSize`), look at the frame in the app. A snapshot records the
ops a frame drew, so a region left unpainted has no op to miss and the diff
is clean.

Where a game paints a ground layer of its own (a whole-board repaint, or a
ground in a color other than 0), assert the flood covers the canvas and not
the board: a `rect` op at `(0,0)` the size of `computeSize`.

The midend lays a color-0 ground over `computeSize` on a fresh draw state's
first frame ([`rendering.md`](./rendering.md) § "The first frame and a fresh
draw state"), and `src/guards/first-frame-coverage.test.ts` fails on a bare
pixel in any game's first frame at its default params. Neither sees a margin
only a later frame opens, nor whether color 0 is the color the margin should
be.

## Observing a midend

Ask what the midend told the app (the status bar, the game state, the id, the
timer, whether it wants
the clock, how often it asked for a repaint) through `driveMidend(game)`, or
`observeMidend(midend)` for one you hold
([`drive-midend.ts`](../src/engine/testing/drive-midend.ts)).

`last(type)` returns the last notification of that type, typed from its
argument, or `null` when none was sent; never restate a notification's shape
in a cast. Clear `notes` to look only at what follows. A test that only needs
the midend to run passes no callbacks: they are optional. Exemplar:
`src/engine/midend/midend-prefs.test.ts`.

### A double of a game

Take one from [`fake-game.ts`](../src/engine/testing/fake-game.ts), and never
cast a game to another's type: the compiler then cannot say that a new member
of `Game` is missing from it.

- `fakeGame` is a counter that has everything the midend asks for.
- `fakeGameWithUi` is the counter with a `Ui` of the test's own.
- `blankGame` is for a board of the test's own. It asks for what only the
  double's types can answer, and the rest does nothing.

One with more params or moves than the counter spreads it, under its own
`Game<…>` type. What the midend keeps private is read as `m["drawState"]`,
which the compiler checks.

## Render-op vocabulary

Match an op by the name the shared `RecordingDrawing` records it under, and
use that recorder, not a local double. Its op types say what each records;
these are the ones that mislead:

- A filled `drawRect` is `op === "rect"`. `drawRectOutline` (an error outline, a
  cursor frame) records as `op === "line"` segments.
- A `drawCircle` records `fill` and `outline`, not `color`.
- `paintsWith(op, color)` answers "is anything painted in this color"
  whichever primitive carries it, and `opsOfKind(ops, kind)` narrows a list
  to one op.
- An op carries `color`, the palette index the game passed, and `rgb`, the
  resolved label. Assert against the slot's name, a role's from
  `engine/color/roles.ts` (`o.color === COL_HINT_OUTLINE`) or the game's
  own; a snapshot prints only `rgb`. A polygon or
  circle with no fill has `fillRgb` `NO_FILL`.
- A `drawRing` records a `ring` op in the engine's ink, followed by what its
  `inside` draws between a clip and an unclip; `ringsOf` and `expectRing` in
  `testing/mark-shape.ts` read them.
- `DrawOp` is a discriminated union, so chained `.filter` calls do not
  narrow. Put the whole predicate in one `filter`, or use a type guard.

## What a new game ships

**A game born from its description ships test data, not tests**: its
`<game>.cases.yaml`, which
[`testing/game-cases.ts`](../src/engine/testing/game-cases.ts) reads (its
header says what each section holds) and
[`born-game-cases.test.ts`](../src/guards/born-game-cases.test.ts) runs.
Every assertion is the engine's. A case the file cannot state, one that
would need a loop or a branch, is an engine check missing: write it in the
engine, for any game to name. An expectation written from the engine's own
output, rather than known apart from it, says `recorded: true`.

A game has no oracle to compare with, so its floor is a generation invariant:
every generated board is uniquely solvable at exactly its stated difficulty,
across a fixed-seed sweep. The engine holds every game to it.

**Hold a game's own cases to seconds in CI**: they are the engine's cases run
once a game.

**Play a move through `executeMove` to a completed board in a tier-1 test**
of a completion path the engine gains. A generation check runs the solver's
verdict-only completion. The interactive completion path (error marking, loop
and path marking, flash labeling) is other code, and no generation check runs
it.

## A save an earlier build wrote

`src/guards/__fixtures__/saves/<id>.json` is one save of each game, as the
build of the day wrote it, with the positions its history stood on.
[`old-saves.test.ts`](../src/guards/old-saves.test.ts) opens each and compares.
A game with none fails it: `npm run save-fixtures` writes the missing ones and
touches no other.

**A committed save is never rewritten to make the guard pass**, neither by
hand, by deleting it nor with `vitest -u`. It stands for what players hold.

`__fixtures__/positions/<name>.json` holds the same games with logs no build
plays, so that each opens at the position beside it. The same rule holds, and
the same script writes the missing ones. An engine layer that no committed
position holds fails the guard: it owes a save, `<id>.<what>.json`, that has it.

- **A move changed shape**: register an upgrade in
  [`move-upgrades.ts`](../src/engine/midend/move-upgrades.ts), which says how
  one recognizes the move it reads.
- **A board holds the player's marks elsewhere**: the change is in how the
  guard reads a position (`PLAYER_FIELDS`), which must give the same words for
  the same marks.
- **A game gained a move the save does not hold**: nothing is owed. The
  committed save covers what was shipped when it was written.

## When the boards a seed deals move

Which board a seed deals is no one's promise: the app hands out boards, never
seeds ([`doctrine.md`](./doctrine.md) § "Where the first games came from"). A generator may change
its draws, its order or its solver gate, and the boards it deals move with
them. Nothing here holds a generator to upstream's C. What a change must keep
is held by tests that re-record:

- **Every board is dealt at exactly its tier**: `describeDealtTiers` and the
  tier gate (`guards/difficulty-contract.test.ts`), with `npm run hint-scan`
  still finding a pin for every rung.
- **Every game ID keeps loading**: the game's own codec round-trips, and
  `guards/old-ids.test.ts` loads a corpus of IDs earlier builds dealt. A grid's
  numbering is in every Loopy game ID, so `grid-numbering.test.ts` holds it.
- **Which boards exist is noticed when it moves**: the hint-walk snapshots
  (`guards/hint-walk-fingerprint.test.ts`) walk the boards each preset deals,
  so a change that moves a deal moves a walk. A change meant to move none is
  shown by none moving; one that moves some is re-recorded with `-u`, after
  § "Finding why a deal moved" says why.

Three habits follow:

- **RNG draws are observable side effects.** A loop that rejects a candidate
  has already spent its draws, so "pick only legal candidates in the first
  place" moves every later board. That is allowed, but it is not a pure
  refactor: expect the walks to move. The tell is a loop whose counter
  increments conditionally, or a draw skipped "because n === 1".
- **An output with no right answer gets a ratchet, not an answer key.** Where
  an approximate optimizer has many equally good outputs, assert the result
  is legal, complete and no worse than today's, and lower the ceiling when it
  improves. Exemplar: "finds the tours the hand-written Inertia's found, as short" in
  [`tours.test.ts`](../src/engine/position/planners/tours.test.ts).
- **Read what the reader accepts before deciding what a writer owes it.** An
  encoder that never flushes its trailing run is a format, and "completing"
  it diverges every desc. Where a writer can emit what its own reader
  mis-parses, the undefined range is free to fix. Validate the fix by
  round-tripping through a decoder written strictly to the reading rules,
  never encoder against its own decoder. Exemplar: `encodeWallRuns` and
  `readRegionWalls` in
  [`engine/game-id/wall-runs.ts`](../src/engine/game-id/wall-runs.ts).

### Finding why a deal moved

Treat the walks as the instrument and your change as the suspect: a change
meant to move no board that moves one changed which boards exist, most often
because a solver the generator gates on got stronger or weaker. Find the
first board whose walk moved, run its generation at the commit before and
after, and binary-search for the first intermediate board whose solver
verdict differs. Toggle techniques off one at a time to find which one
moved, then diff it against its earlier self. Two things to check first:

- **A sentinel imported from the wrong module reads as `undefined`** and
  weakens a `diff >= X` gate with no type error. Check a difficulty
  sentinel's import source before the solver.
- **A translated C loop whose increment clause had a side effect**
  (`for (…; …; ++j, board[i] = 1)`) ran that effect after the final iteration
  too. The surviving sites are commented; the after-last-iteration effect is
  part of the behavior.

## Seed-deterministic, never clock-gated

Make a heavy test's work identical every run, so that only the clock moves.
The requirement is `testing`, "The test suite is deterministic under parallel
load".

- **Drive generation from a fixed seed** (`randomNew("…")`), so the work and
  the verdict do not depend on load.
  `seeded(game, params, seed)` deals and loads it, and `opened` puts a board
  written out in front of a press
  ([`dealt.ts`](../src/engine/testing/dealt.ts)).
- **A test that needs a specific board finds it once and writes it down**; it
  does not scan further each run. Loop fixed-seed ids, keep the first whose
  state matches, and put the board it found in the test. A hint sentence's
  position is pinned instead (§ "Pinning a hint's positions").
- **Never give a test its own timeout.** The one ceiling is `testTimeout` in
  [`vitest.config.ts`](../vitest.config.ts), a runaway backstop and not a
  gate. A per-test ceiling is a guess about contention.
- **Never assert `elapsed < N ms`.** Assert a load-independent proxy: a
  bounded expansion count, an iteration count, or the result's shape.
- **Bound non-termination in the code, not with a timeout.** These tests are
  synchronous, so a runaway loop blocks the event loop and no timer fires.
  Use [`step-budget.ts`](../src/engine/solve/step-budget.ts) for solver and hint
  fixpoints and [`retry-limit.ts`](../src/engine/contract/retry-limit.ts) for
  retries.
- **Do not judge a generator's cost from a vitest run.** Measure outside the
  runner before designing a fix (§ "Timing anything under vitest").

A heavy generation or exhaustive solve takes 1 to 3 s alone and 5 to 10 times
that in a saturated full run. "Contention on work that terminates" is a
complete diagnosis, and its fix is removing the clock gate. Look for shared
state, order dependence or non-termination only when evidence points there,
and re-run the file alone first.

### A test that fails only in a full run

Localize a suspected cross-file leak by forcing the suspected files into one
worker and running them in both orders:
`VITEST_MAX_WORKERS=1 vitest run <a> <b>`, with `--sequence.shuffle.files`
under recorded seeds. One worker still runs its files in the order the
sequencer picks, so a pair run once can pass by scheduling the victim first.

## Right-sizing the gate

Hold every test to what it would catch in a refactor that no cheaper test
would; one that cannot answer is a candidate for retirement whatever it cost
to write.

- **Retire by measurement, never by category.** "It was a porting test" is
  not a reason. Answer per test.
- **Say what still covers the configuration**, at the site, when you defer or
  delete the only case covering a mode, a grid type or a difficulty.
- **A guard that catches what the author just wrote stays on the per-commit
  path, on one board of every kind it walks.** More boards of the same kind go
  to the slow tier (§ "One board of each kind, and the rest in the slow
  tier"); the conditions are in the `build-pipeline` spec.

**The gate holds every test file to a budget of CPU time, and CI's shards to
one on average.** The budgets, and the margin past which a cost fails, are
in [`scripts/checks/test-cost.ts`](../scripts/checks/test-cost.ts)
(`BUDGET`, and `MARGIN` with its reason; the header says how a cost is
scaled to the reference runner). A spread file's share counts as one
file.

- **The suite as a whole has no budget; it grows a shard at a time.** CI runs
  the tests in shards on runners of their own, so a run takes as long as its
  dearest shard. When the shards' mean nears its budget, the gate says so, and
  the answer is one more shard in the matrix of
  [`gate.yml`](../.github/workflows/gate.yml), the one place the count is
  written. A file over its budget is still cut, never given a shard.

- **The seconds are a reference runner's.** Each run times a fixed workload
  (`cpu-unit.ts`) and scales its costs by it, since GitHub's runners differ by
  nearly twice in speed from run to run.
- **A cost over its budget is named, and fails only past the margin**, since
  scaling leaves an error between runners. Treat a named cost as the one to
  cut: the next runner may be the slower one.
- **CI is the stricter judge.** A laptop without hyperthreads reads lower than
  CI after scaling.
- **CPU time is the work, not the clock.** A loaded machine does not fail a
  good file, though heavy oversubscription can raise one by a fifth, which the
  margin above "near the budget" absorbs.
- **The CPU is the main thread's.** V8's helper threads collect a heap that
  earlier files in the worker filled, and the process's time charged that to
  whichever file was running: up to twice its own.
- **A file is charged for every shared board it used** (`dealt`), whichever
  file or worker dealt it, and the suite for each board once. The gate prints
  each file's cost after the suite.
- **Cut a file that goes over by one of the treatments below; never raise the
  budget to fit it.** A file that is useful for development but too heavy for
  every commit keeps its full amount in the slow tier.

Three treatments for an expensive test, in order of how little they lose:

1. **Run a deterministic search once.** A loop that scans seeds until a board
   shows a technique finds the same board every time, so write the board
   down. For a hint's rung that is `describeHintPins`; a
   born game's `hint.pins` are the same, written by `npm run hint-scan`.
2. **Turn a seed count down** with `seedBudget(gate, full)`
   ([`slow.ts`](../src/engine/testing/slow.ts)), only for a property whose
   violation would be systematic, and say at the call site how many
   assertions the reduced count still executes.
3. **Defer to `npm run test:slow`** (`itSlow`), only
   where the cost is board size and not configuration. Never defer the only
   board covering a configuration, and state what still covers it.

**For a game's own cases, the first lever is the game's deep tier**
(`deepBudget(ci, deep, id)` in `slow.ts`): CI's time is the engine's, and a
game's depth is the session's that works on the game (§ "Narrowing a game's
own sweep").

### What runs when

Run the sweep that guards what you changed before committing, and push once,
when the session's work is done or the owner asks to see it sooner.
`scripts/gate.sh` is all three runs below, and its comments give the steps
and their reasons.

| Run | When | What it tests |
| --- | --- | --- |
| The commit hook | every commit | The tests that reach what the commit stages, with per-game work for the games it stages and for the born games its paths reach, and no other, up to a ceiling of CPU time. |
| The push hook | every push | The gate's fast checks, and the guards outside the games that hold a snapshot, over every game that reaches a path the push carries: under a minute. Asked with `GATE_PUSH_TESTS=1`, it runs all of what the commits left out instead, with the build: the own tests and the cross-game cases of every such game (nothing, when every commit was a game's own or documentation), up to its own ceiling. A push that changes the offline updater also runs `npm run offline-smoke`, about five minutes. |
| CI | every push | Everything but the games' deep tiers, in parts: the fast checks and the build in one job, the tests in shards beside it, and their costs summed once every shard passed. Never canceled by a newer push. |

- **The gate's fast checks all run before it stops.** A refusal is named
  with every other one, each with the command that reruns it, and the tests
  and the build do not start. `npm run fix` writes the fixes with one right
  answer (formatting, import order, a game spec's subject order) into the
  files the working tree changed, and names them.
- **Before a commit, `npm run fast-checks`** runs the same checks over
  everything the working tree changed, staged or not, after `npm run fix`,
  in under a minute, with no test.
- **Each hook's run has a ceiling of CPU time** (`test-cost.ts`'s `BUDGET`).
  Before any test runs, the hook prices its plan from what the last runs
  recorded here and keeps the cheapest files that fit. A test file the commit
  stages always runs, outside the ceiling: charged against it, a game's dear
  tests once crowded out the cheap guard on that game's own capabilities. So
  do the tests that import `OPTIONAL_GAME_MEMBERS`, in a commit that changes
  code in `game.ts`: each can fail on a new member. A hook names what it
  leaves out, which is CI's (and `GATE_PUSH_TESTS=1 git
  push`'s, which runs a commit's leftovers whole). The first run on a machine
  records everything it runs.
- **A commit is tested as it will be committed.** Under a plain `git commit`
  (`npm run beside` has none of this) every check reads the working tree, so the commit hook refuses a staged file that differs there
  (edited after `git add`, part-staged with `git add -p`, or deleted from the
  index but still on disk) and names it, and so it refuses a snapshot changed
  or new in the working tree that the commit does not stage: a rebaselined
  snapshot left unstaged passed its commit and failed CI. Other unstaged
  edits to files the commit does not stage are named and allowed; the gate
  reads them as they stand, so a commit that depends on one passes here and
  fails in CI.
- **Per-game work** is a game's own test files and the cases a cross-game
  guard titles `<id>: …`, and it is nearly all of the suite's time.
- **A commit to the engine tests no hand-written game's boards.** It runs
  the engine's own tests, the whole-collection tests that are not split by
  game, and the cases of every game born from its description that reaches
  what it stages: a born game's code is the engine's and the compiler's, so
  no other commit tests it. A compiler path reaches every born game, since a
  compiled module reads what the compiler wrote. Run the guarding sweep
  yourself first: `npx vitest run src/guards/hint-resume.test.ts` for a hint
  planner, the file named for the mechanic otherwise. A bare `vitest` is the
  wide run, since only the hooks narrow.
- **A staged test file runs with every game's cases**, being what the author
  just wrote.
- **A push asked to run its tests is one whole run**, and it will not run
  over uncommitted changes to tracked files; unasked, it names them. It
  judges only `HEAD`: a push of another commit runs nothing here.
- **A commit that stages only documentation** (`doc_only` in `gate.sh` lists
  the paths, `docs/` and `openspec/` among them) runs the gate's fast prefix and no test or build. `help/` and
  `README.md` are not documentation here: a test or the build reads them.
- **A change to nothing but comments** in a source file outside the games
  selects only the guards that read the file as text.
- **A path the selector does not model** (a config file, `package.json`, a
  script) has a commit run every test file outside the game directories, and
  the push run the rest.

The selector is `scripts/checks/select-tests.ts`, and its `--verify` holds
both plans to known cases. The spec is `build-pipeline`, "A commit runs the
per-game work of the games it stages" and "The push runs what its commits
left out, and nothing when they left nothing".

**Why the push runs its snapshot guards** (2026-11-24, over CI's runs of
2026-11-22 to 11-24: 13 red after green hooks). The capability surface was
red in eight, beside params stability and the note-taking frames: snapshots
that record every game, moved by an engine or compiler commit in games it
did not stage. Together they cost a push about 15 seconds of CPU, and the
push about 25 seconds more than its fast checks alone.

**Why the push runs no other test by default** (measured 2026-11-15 over the last 100
runs of CI's gate: 71 green, 19 red, 10 canceled). Of the 19, sixteen were a
cross-game hint sweep (the hint text convention 5, hint quality 5, the hint
walk fingerprint 3, firing replay 2, the hint frontier 1, ladder continuity 1;
all under `src/engine/`) and three a cost budget that only CI's runners can judge.
Those sweeps are narrowed to the games a push reaches and cut to the push's
ceiling, so the push's tests found them no sooner than CI did, at minutes a push.
`npm run test:hint-sweeps` runs the sweeps over the games that what you changed
since the last push reaches, and names them (`-- --all` for every game,
`-- keen solo` for those): run it after a change to a hint planner, a sentence
engine or a hint guard, before a plain `git push` (`npm run beside -- push`
runs it for you). A planner's 22 games took 34 s, and every
game four minutes (2026-12-28). A run just made of `npm run game` on
the one game a change touches has walked the same cases, and the commit hook
walks them again, so run one of them and not all three.

### Committing while you work

**Commit and push with `npm run beside`.** The gate reads the tree it runs in,
so under a plain `git commit` nothing may be edited until it ends. This gates
the commit in a worktree, through the same hook, and moves your branch onto it
once it passes; your files and what you staged since are not touched.

1. Stage what the commit carries, a file with later edits included, and run
   `npm run beside -- commit -F <message file>` (or `-m`; `/scratchpad/` is
   ignored, so the file can lie there) **as a background task**, since it takes
   minutes. Its last line says `landed`, or why it stopped; look above that for
   a notice that CI is red.
2. Go on working. What is staged, and the message, are read as the command
   starts, even where it then waits, so a sent file can be edited and staged
   again. Until it lands, `git status` still shows the commit's files as staged.
   Stage the next commit on top and leave what was sent staged; make no plain
   `git commit`, which moves the branch and stops the landing; and install no
   dependency, since the worktree links to this `node_modules`.
3. When the session's work is done, `npm run beside -- push`, in the background
   too. It walks the hint sweeps over the games the push reaches, which after a
   change to shared code is every game (four minutes on a quiet machine, a
   quarter of an hour on a busy one), and then pushes. Edits made meanwhile are
   not read.

One runs at a time and one more waits by itself, so the next commit or the push
can be started at once, and stops too if the commit it waits for is refused. A
third is refused: start it once one has ended. What to do when one stops:

| It says | Do |
| --- | --- |
| the commit was refused | Fix it in `scratchpad/beside/tree`, which holds exactly the commit (nothing need be staged there); then `-- carry`, and `-- commit` with no message, which reuses the last. |
| the fix meets a later edit | The fix is staged. `-- commit` can run at once. Resolve the conflict marks in your working copy, or make the fix there by hand where the file was added or deleted, and do not stage that file again until the commit has landed. |
| the worktree holds a fix not carried back | `-- carry` it, or drop it with the command it prints. |
| what is staged has changed under the fix | Make the fix in the main tree, stage it, and drop the worktree's. |
| the commit it waited for did not land | Mend that one first, by the first row. What is staged now holds both, so unstage the second, or land them as one with a message for both (`-F` again: the one kept is the first's). |
| the branch moved, or `update-ref` failed | Something else committed. Check that `git diff --cached` shows only your change, and commit again, with `-F`. |
| a run was cut short and is still going | End its process group with the command it prints, then run yours again. |
| the hint sweeps failed | Nothing was pushed. Fix it as a commit of its own, and push again. |
| the push was refused | Its hook's refusal or git's is above: fix the first as a commit of its own, and for the second see what the remote has (`git fetch`). |

A plain `git commit` and `git push` run the same hooks and stay right where
nothing is left to do beside them.

### Running the slow tier

Run the slow tier with a path, for the games a refactor could have moved,
when you move a solver, a generator or a hint planner:
`npm run test:slow -- src/games/bridges`,
`npm run test:slow -- src/guards/hint-resume.test.ts`. The bare command
re-runs every gate test as well, with the widened seed budgets on top. The
deferred cases are
`git grep -n -e 'itSlow(' -- src`.

**A slow case keeps no snapshot.** No hook and no CI job runs it, so it goes
stale unseen. To compare more than the default boards, write both sides afresh, at
HEAD and in the tree (`research/hint-walk-dump/` for a hint's walks).

### Showing a refactor changed nothing

A green suite says only that nothing it checks moved. Where a refactor should
change nothing at all, compare its output with HEAD's on the same inputs:

- **A description's compiled modules**: run `node scripts/describe.ts --quiet`
  and diff `src/generated/` against a copy taken at HEAD.
- **A generator**: a temporary test deals from HEAD's copy of the file
  (`git show HEAD:<path>`, beside the new one) and from the new one, over many
  seeds and sizes, and expects the same boards.
- **An input or a renderer**: a temporary test writes a trace (each
  `interpretMove` result and the `Ui` after it, or a hash of each frame's
  `RecordingDrawing` ops) for the same random inputs over every game that
  uses it. Run it in the tree and in a worktree of HEAD in the scratchpad,
  with `node_modules` linked in, and compare the two files.

Plant a change in the new code and see the comparison report it before
trusting a match. Delete the temporary files before committing.

### Narrowing a game's own sweep

**CI runs a game's own cases shallow.** What only adds confidence about one
game (more boards, larger ones, longer walks) is the game's deep tier:
`deepBudget(ci, deep, id)` in
[`slow.ts`](../src/engine/testing/slow.ts), whose comment says which runs
include it. CI keeps one board on which each of the game's rules decides
something; the commit that stages the game runs the rest.

Before choosing a treatment for a game's expensive property test, time the
items inside one run and plant the defect the test is named for. Never settle
it by reading the test. Four shapes to look for:

- **Dealing costs more than the property.** A sweep that deals a board per
  case can spend most of its time in the generator. A test that wants a board
  only to plan on writes the descs down; a desc stays a board of its tier
  whatever the generator later deals.
- **"Systematic" is a claim about one rung, and it is planted, not argued.**
  A seed count is a confidence dial only for a defect that shows on most
  boards. Lift each guard the property rests on and count the boards that
  show it, per tier. Where few do, write down boards on which that guard
  decides something; where a tier shows nothing, it is not earning its cost.
- **A rule that rarely decides anything needs a board where it does.** Lift
  the rule, scan for the positions where the outcome changes, write those
  down, and have the test hold a written-down board to being such a board
  where it can ([`method.md`](./method.md) § "A sweep that finds zero owes a
  power argument").
- **A game's own walk follows the plan.** Follow each plan to its end and ask
  again when it runs out. Asking again after every move is
  `hint-resume.test.ts`'s, unless the recomputation itself is under test: a
  cycle, or a plan length that must fall by one.

## Break the code under a new test

Flip the line a new test is for, watch it go red, and put it back. Do it
again for a test you just made cheaper, since what an optimization breaks is
a test that still passes and catches nothing. The principle is
[`method.md`](./method.md) § "See a guard fail before trusting it"; the
shapes of a test that passed at once and caught nothing, and the mutation
probe that is the systematic form, are [`test-strength.md`](./test-strength.md).

## A shared module needs its own tests

When you extract logic from a game into `src/engine/`, write the extracted
module's tests in the same change, stating the rules its doc comment claims
and not pinning values. The games' tests may still catch a defect in the
module, but as a moved hint walk or a failed tier and not as a named rule in
100 ms. Exemplar:
[`wires.test.ts`](../src/engine/mechanics/wires.test.ts).

### A capability is tested on a fixture

What a description names for the engine to run (a key of `play`, `deal` or
`space`, a painter) is tested on a fixture: a description under
`src/engine/testing/fixtures/<name>/`, naming no game, that `npm run
describe` compiles like any other. Build it with `fillGame` in the engine
test and load boards by ID. A board loads only where its techniques solve
it, so a fixture states the few it needs, with their plants and soundness
verdicts. `capability-fixtures.test.ts` counts the capabilities born games
name that no fixture does, against its ledger, and holds each fixture to a
test that imports it. Exemplar: `joining`, run by
[`render.test.ts`](../src/engine/fill/render.test.ts).

**A fixture that states `deal` is a game to the born-game guards**
([`fixture-games.ts`](../src/engine/testing/fixture-games.ts) derives them):
`play-out`, `warm-repaint`, `mark-collisions` and the tier cells. So each of
its menu boards deals at its tier, is dealt unsolved, and plays out on its
hint. `warm-repaint` holds it to the warm and fresh frames alone, not to
what a run must have shown. One that cannot deal is named in `UNDEALABLE`
with why, and `fixture-games.test.ts` fails once it can. A new collision is
declared in `mark-collisions.test.ts` as a game's is.

**Test a kind at a tier that reads it.** The hide keeps or drops a clue by
whether the ladder read it, so a test of how a kind is hidden, at a tier
whose techniques read none of it, sees nothing move whatever the code does. `cornering`'s Easy reads a parity and no other
corner clue; its `pair`, at Normal, reads the rest. The compiler refuses a
hidden kind that no tier reads at all.

**An engine fix is verified on a born game that reaches it, too.** Run the
fixture's test, then deal the born games whose descriptions take the path
(`deal-compare` against HEAD, or the game's own tests) and say what moved.
A fixture states only the few techniques it needs, so the board it deals can
leave the path untested where a game's full ladder would reach it: a hide fix
that moved nothing on `cornering`'s Easy moved every Mathrax Easy deal.

## What a game owes the cross-game guards

A game joins a cross-game guard by declaring or having the thing the guard
reads; no list is edited, and `npm run game` names every guard that refuses
it, with the sections it cites. What the author knows beforehand:

- **Declaring `hint()` or `deal.tiers` enrolls the game** in every guard
  of that concern (`git grep -l HINT_GAMES -- src scripts`;
  [`difficulty-contract.test.ts`](../src/guards/difficulty-contract.test.ts)).
- **No game imports another game, and the engine imports none**
  ([`module-layering.ts`](../scripts/checks/module-layering.ts), one of the
  gate's fast checks).
- **The mistake overlay's test paints it and asserts what it drew**; its
  warm repaint is `warm-repaint.test.ts`'s ([`rendering.md`](./rendering.md)
  § "Prove the overlay repaints").
- **A new `Ui` or draw-state field**, or a new optional `Game` method, moves
  [`capability-surface.test.ts`](../src/guards/capability-surface.test.ts)'s
  snapshot. Re-baseline with `vitest run <path> -u` and say so in the change.
- **A ledger entry**, where the game is an exception a guard cannot read off
  it; the failure names the line to add. Before adding one,
  ask whether the game already says it: a game whose rules make no move wrong
  declares `notApplicable["mistakes.find"]`, and every guard that asks about a
  wrong or forced move reads that. A pinned board is written as `params:desc`,
  printed by `npm run game-id -- <game> [<params>] --seed <any>`.
- **A function inserted directly above another, or split out from under its
  doc comment**, strands the comment on the wrong member
  ([`orphan-doc-comments.mjs`](../scripts/checks/orphan-doc-comments.mjs), one
  of the gate's fast checks).

The last two take their population from the whole tree, so an edit inside one
game's directory can move them (§ "A game's verdict in one command").

### How a cross-game guard finds its population

For the author of a new cross-game guard. The normative form is the
`ts-engine` spec, "A shared mechanic is joined by having it".

1. **Derive the population from what the game is**: the object it registers,
   a method's presence, the `Ui` its `newUi` returns, its comment-stripped
   source. Ask through
   [`testing/enrollment.ts`](../src/engine/testing/enrollment.ts), whose
   `REGISTERED_GAMES` is "every game" for every guard; a guard does not read
   the registry itself. Never a roster of opted-in names: a game left off one
   gets none of the guard, silently.
2. **Put a floor under the population you drew from**
   (`Enrollment.population`), not only under the set you filtered out of it.
   The gate passes `--passWithNoTests`, so a loop of `it()` over an empty
   array is green.
3. **An exception lives with the game where it can.** A board, or anything
   else that is data about one game, is a case in its `<game>.cases.yaml`
   (`no-solution-load.test.ts` and `orientation.test.ts` read theirs there),
   and what every game of a mechanic has by construction is derived from the
   mechanic, so a new game edits no guard. A ledger in the guard holds what is
   left: a shortfall the guard tolerates, or a fact about a game that no game
   says and only this guard reads; where a second guard wants it, it becomes a
   description key.
   **State that as a ledger, never as the enrollment key**: one entry per member with its reason, asserted equal to what the
   derivation found, with `expectLedger`
   ([`testing/ledger.ts`](../src/engine/testing/ledger.ts)), so a porter who
   has never seen the guard is told which table to open and what to write.
   Exemplars: `position-status.test.ts`'s `UNBREAKABLE`,
   `move-judge-games.test.ts`'s `UNJUDGED`. First ask whether the game
   already states the fact, in a member's presence or a `notApplicable`
   reason, and read that instead. A reason true of every game sharing a
   mechanic is no entry: pass `expectLedger` a `KindExemption` derived from
   the mechanic (`workingRowExemption` excuses the code-breaking games), held
   in both directions as an entry is. An empty ledger meant to stay empty is a real assertion. An
   excuse that the game has no such section is not an entry: it is the game's
   `notApplicable` reason, read with `sectionState`
   ([`mechanics.md`](./mechanics.md) § "Contract sections, and what makes a
   draft").
4. **Hold a declared flag to the behavior.** Where production needs an answer
   synchronously and the game declares a boolean, assert it equal to a
   derivation (`input.ignoresSecondaryButton`, in `input-parity.test.ts`). Better
   is no flag: the midend reads `canMarkAll` off the presence of the
   `markAll` hook. A flag that only turns a guard off most needs this.
5. **Scan the syntax tree, not text.** When the population is who uses a
   shared export, ask `gamesUsing` with the export's module and name, and
   say whether a call or a `new` is the use: it is bound through the import,
   so a renamed import counts, a same-named local does not, and a comment is
   never a node. It throws when no game uses the export at all, so a rename
   cannot empty the population without a sound. Regex reads only text whose
   wording is the thing under test (§ "A rule about source shape").
6. **Ask a question the system is actually asked.** Read the guard's inputs
   off what the game presents (its presets, its registered object, its `Ui`)
   and do not construct them: `validateParams` accepting a record is not
   evidence a board can carry what is in it. The tell is a guard that builds
   its inputs with a `with*` or a setter; check the file you copy from for
   it. The exception is narrow and said at the site: a synthesized record is
   right when the question is what the contract does to a record (a codec
   round-trip that generates no board), or when the behavior needs a
   combination no preset carries, such as a small grid at a hard tier. Say
   which behavior needs it, and keep the slice beside it. A synthesized
   record that is dealt also asks `dealsPromptly` (`testing/dealt.ts`): a
   game refuses only a size with no board, so one it accepts can have boards
   too rare to wait on, and a sweep dealing it spins for the millions of
   tries `dealt` allows (`RARE_BOARD_TRIES`).
7. **A coverage guard has a second key: who is already covered.** Take the
   superset there too and classify what it catches; an over-reported
   shortfall fails no commit, so nothing else checks it. The tell is a
   covered set that is one `includes("…")`.
8. **A behavioral sweep drives its board through `probeBoard`**
   ([`testing/input-probe.ts`](../src/engine/testing/input-probe.ts)) and
   reads a `Ui` through its `ui()`. Its `reset()` deals the id again and does
   not call `restartGame`, which keeps the `Ui` and lets one probe point's
   highlight answer for the next. Use `restartGame` only where the state
   replacement is under test.

### Slicing a preset sweep for the gate

For the author of a cross-game sweep over boards. Do not build a population
of presets: call `gatePresets(id, game)`
([`testing/hint-games.ts`](../src/engine/testing/hint-games.ts)). It returns
every preset in the slow tier and otherwise the slice, one preset per value
of every axis the game's `paramConfig` varies, and it bounds the searching
hints' board sizes for you. Difficulty is a `"choices"` item like any other,
so the slice replaces a `tiers.map(withTier(base))` loop.

- **`dealtBoards`**
  ([`testing/presets.ts`](../src/engine/testing/presets.ts), which reads no
  registry) is the call for a sweep over games without a hint, or one that
  wants its modes and no large board (`scalarEnds: false`), as
  [`desc-error-games.test.ts`](../src/guards/desc-error-games.test.ts) and
  [`mistake-invariant.test.ts`](../src/guards/mistake-invariant.test.ts) do.
  `axisSlice` and `leafPresets` are for a sweep about the slicing rule
  itself, and deal nothing the menu leaves out.
- **A sweep that calls `firstLeaf(` or `withTier(` is held to a ledger** in
  [`hint-enrollment.test.ts`](../src/guards/hint-enrollment.test.ts), one
  entry per file with the behavior that needs a record the menu does not
  offer.
- **A value the Custom dialog offers and no preset holds is dealt beside the
  slice** (`unofferedValues`), written onto a preset that accepts it and
  deals it promptly: the `with*` form of § "How a cross-game
  guard finds its population" rule 6, used for the one thing it is right for.
  A tier written onto the smallest grid may not be a hard board, so a rung
  that needs a large board at a hard tier still wants its pin.
- **Expect a guard to meet a board its setup never allowed for**: a refusal
  from a fresh board, or no cell with two candidates. Fix the guard's
  assumption; do not drop the board.
- **A value no preset accepts has no board**, and `hint-enrollment.test.ts`
  holds such values to the ledger `NO_BOARD`, which is empty. Add a preset
  that carries the value.
- **A hint is asked for after blind play as well as from a clean walk.**
  [`hint-after-play.test.ts`](../src/guards/hint-after-play.test.ts) plays
  random input on every game, its preferences moved off their values on every
  other play, and plays the hint from there. A failure names the board and the
  step; what it finds is a hint's gesture that assumes a mode, a note, a
  selection or a place the player's input has changed. CI's few plays catch
  little, so it is a game's deep tier and the push's hint sweeps that search,
  and after a change to a gesture or to what a `Ui` holds, its slow tier.
- **Say what still covers the presets between.** The slow tier walks them all
  (`npm run test:slow -- src/guards/hint-resume.test.ts`).
- **Pay for the slice in seeds, not in presets.** For a property that is a
  code path, the second seed of one configuration repeats the first; take one
  seed across the slice.
- **Expect a lexical rule to meet wording it has not heard** when its walk
  widens. Extend the vocabulary with the reason, or declare the idiom where
  the wording is owner-endorsed. Never flatten a sentence to fit the regex.

### Deal through `dealt`

For the author of a cross-game sweep. Take its boards from
`dealt(game, params, n)`
([`testing/dealt.ts`](../src/engine/testing/dealt.ts)), and begin a midend
on one with `beginDealt`. Dealing is where a sweep's time goes, and a run
deals each board once and hands it to every worker, so every guard shares a
board. A guard that compares the shared board with one dealt under a changed
setting deals that one with `dealtAgain`, from the same seed.

- Take a second board of the same params with `n` only where the property
  needs one. Never seed a deal from the guard's own name.
- A sweep reports on the boards it walked; a sentence or a rung that matters
  is pinned to a board (§ "Pinning a hint's positions").
- **A guard's verdict moves only when what it guards moves.** A change to a
  dealer or shared data moves every seed's board, so a guard that needs a
  rarer board searches the dealt boards in a fixed order up to a bound
  (`warm-repaint.test.ts`'s `searchBoards`), and a ledger held exact reads
  several boards and declares by meaning (`mark-collisions.test.ts`).
- A game's own test deals as it likes.

### Walk a midend's hints through `walkHints`

For the author of a cross-game guard on what a player meets pressing Hint.
Do not write the walk: hand `walkHints`
([`testing/hint-walk.ts`](../src/engine/testing/hint-walk.ts)) a step limit
and a visitor, called with each board, each step shown and each step played.
It deals every board of the gate slice (or the first, for a code path every
board reaches) into a fresh, sized, observed midend, and fails on a board the
midend refuses, which a hand-written walk tended to skip in silence. A guard
whose subject is not a press-read-apply loop (a repaint after a warm frame, a
press mid-animation) takes its boards from `walkBoards` and drives the midend
itself. A guard on `game.hint.plan()` without a midend walks from `dealt`
through `walkHint` (§ "Follow a plan through `walkHint`").

### One board of each kind, and the rest in the slow tier

For the author of a cross-game sweep. The hooks and CI walk the same boards:
one of each kind. More of the same is the slow tier's, through `seedBudget`
or a `SLOW_TESTS_ENABLED` arm ([`slow.ts`](../src/engine/testing/slow.ts)):
a second board of one params set, a game's largest board, the later steps of
a long plan. The only board of a mode, a tier or a rule stays in the default
suites, and so does anything a single board shows. Say at the call site what
the default amount still walks.

- `gatePresets` does it already: it leaves out a game's largest board and
  keeps a board for every value of every mode, tier and choice.
- After changing the code a sweep guards, run its slow tier for the games the
  change could have moved (§ "Running the slow tier").

### A cross-game guard the hooks can narrow

For the author of a cross-game guard. A commit runs the per-game cases of the
games it stages and skips the rest by title, so:

- **Title a per-game case `<id>: …` and let it read only that game.** A case
  titled some other way runs on every commit to any game. A case titled for
  one game that reads another would be skipped unsoundly; do not write one.
  The soundness condition is in
  [`game-scope.ts`](../src/engine/testing/game-scope.ts).
- **Build the title with a template in a loop, never
  `describe.each(…)("$id: …")`.** Vitest renders a `$` field quoted, so the
  title comes out as `'keen': …` and is not narrowed.
- **Deal inside the case, never while listing the cases.** A run scoped to one
  game still lists every game's, and `gatePresets` and `dealtBoards` deal: a
  value no preset holds is offered only once a board of it is found. Filter the list with
  `inSweep` where the boards are the cases (`hint-resume.test.ts`'s `CASES`).
- **An assertion over a whole sweep narrows with it.** Filter a ledger
  compared against what the cases found with `inSweep`. Put a floor no single
  game could meet in `itOverWholeSweep`. Where a touched game could fail a
  floor on its own, compute the floor from the games and not from the cases,
  in a plain `it` (`input-parity.test.ts`'s `offered`). All are in
  [`slow.ts`](../src/engine/testing/slow.ts).
- **Keep a glob over a broad tree in a module of its own**
  (`engine-source.ts`, `test-source.ts`, with `code-lines.ts` for the shared
  comment stripping), and a scan over that tree in a test file of its own. A
  helper's glob is paid for by every file that imports it, and one cheap
  `describe` reading the engine makes every sweep in its file run whole on an
  engine commit.
- **A sweep that walks every game inside one test, or in a `beforeAll`, is
  not narrowed at all**, and a run for one game pays for all of them. Give
  each game a case, and let what reads across the cases compute a game's
  answer on first asking, so it does not depend on which cases ran
  (`input-answers.test.ts`).
- **A fixture's case is titled as a game's is**, and a run about one game skips
  it: `game-scope.ts` lists the fixtures together.
- **Check a new guard with `GATE_PRECOMMIT=1 GATE_GAME_SCOPE=<one game>`**;
  what fails there is what the hook would reject. If
  `node scripts/checks/select-tests.ts --verify` goes red on a heavy hint
  guard no longer narrowing, find the import that now reads a broad tree and
  do not widen the check.

### A sweep too long for one worker

vitest runs one file's tests in turn, so a cross-game sweep that alone would
take more than half a CI shard's run is spread: list it in `SPREAD` in
`vitest.config.ts`, and it runs once per share, each run walking the share
[`sweep-share.ts`](../src/engine/testing/sweep-share.ts) gives it. The
`build-pipeline` spec's "No one test file sets the gate's wall clock" is the
bound. CI walks it in more shares, a few games each, where a check that
reads across its cases may not hold: a commit that stages a spread file runs it
so, and `GATE_CI_SHARES=1` does by hand.

- **Share what the sweep loops over with `ofThisShare`**, over a list derived
  from the games: games when no game holds most of the cost, boards when one
  does (`hint-resume.test.ts`'s `CASES`). One board no share can split
  is a walk to trim, not to share.
- **Put a check that walks nothing under `FIRST_SHARE`**, so it runs once.
- **CI walks more, smaller shares than a runner has workers**: each of its
  shards walks four shares of its own, so a share holds less of the
  sweep's list with each shard added
  ([`gate-shard.ts`](../src/engine/testing/gate-shard.ts)). A share may hold
  three or four games, so a floor summed over a share's games passes or fails
  by which games it drew.
- **A share can hold none of a small population**, and vitest fails a suite
  with no case: register the block only where the share holds a member, and
  hold the population's size in the first share (`hint-resume.test.ts`'s
  `LATIN`).
- **Snapshot into a file per case** (`toMatchFileSnapshot`): the shares of one
  file would write over one another's `.snap`
  (`born-game-cases.test.ts`'s pins).
- **Hold a census to the share's own games**, with every walk of a game in one
  share. A vacuity floor at `shareFloor` of the whole one fits only a count
  the share deals evenly, such as its cases; a count that varies by game
  (near misses accepted) is held on named games, a floor each, in the share
  that walks them. Shared out by board, a game's floor is on how many boards
  it is walked on, which the first share can ask (`hint-resume.test.ts`'s
  `BOARDS`). A check that
  asks whether *any* game met something is held on a game that meets it, in
  the share that walks it (`hint-quality.test.ts`'s `MET_ON`).
- **Run it wide as before**: `npx vitest run <file>` runs every share.

### A rule about source shape

**A rule about the shape of our own source is a lint rule where a pattern over
one file can state it**: a GritQL plugin in `lint/`, listed in `biome.json`
with the paths it binds, so the editor reports it. Plant every spelling it is
meant to refuse, and a near miss it must pass, before trusting it. In a `.grit`
regex write `(?:…)`: a capture group is read as a variable, and the plugin
errors on each file instead of matching. A node pattern
(`JsCallExpression(callee=…)`) matches a call with type arguments, which a code
snippet misses. An excused site says why in
`// biome-ignore lint/plugin/<file name>: reason`. A plugin sees one file, not
its path or what an import resolves to, and Biome skips the gitignored
`src/generated/`.

**A rule that needs more than one file is an entry in
[`scripts/checks/source-rules.ts`](../scripts/checks/source-rules.ts)**: a
set across files, a resolved import, a ledger of exceptions, a compiled
module, a type. Its module under `source-rules/` returns what it read, what
it found and what is wrong; the table states a floor under the first two.
Where its shape could stop matching, the module puts planted cases through
the same code on every run. It runs in the gate's fast prefix, so it
imports no module of the engine that node cannot load by stripping types.

**A test reads source only beside something it runs**: one whose population
comes from the registry or a compiled module, or that judges by what it
builds (`emittable-keys.test.ts` reads what each game's key panel can
send). The rest of this section is for those.

A game's own source, to such a guard, is its directory and each engine game
family it imports (`testing/enrollment.ts`'s `gameSourceFiles`, which says
what a family is). Read it through that, never through a glob of
`src/games/` alone, or a game whose mechanic lives in a family reads as
having none.

Read TypeScript as a syntax tree, through
[`testing/syntax.ts`](../src/engine/testing/syntax.ts): `parsed` keeps one
tree per file per worker, so a second guard over the same sources pays
nothing, and a parse costs a quarter of the comment stripping a text scan
needs. Key the query on what the code refers to: an export by its module
and name (`usesOf`, `gamesUsing`), an import by its resolved path
(`importedModules`, `importedNames`), a name by the declaration it is bound
to through its imports and re-exports (`declarationOf`), a node by its kind.
Where the question is a type, as "a value that is a `Color`" is, build a
`ts.Program` and ask the checker by the type's symbol
(`palette-source.test.ts`). A name is the key only where nothing binds it,
and the guard says so: a member of the `Game` contract (`validateParams`), or
a parameter's local names, stated as the scan's bound. Before parsing a
fact out of a file, ask whether the test can import it: a value in a module
of its own is read by importing it (`engine/input/key-map.ts`, which the view
reads, as `emittable-keys.test.ts` does). A regex stays right only where the
text is the subject: a sentence a player reads, help markdown, YAML, markup,
a shell script, or a byte the file must not hold. Plant the defect a
converted scan exists for and see it fail, as `syntax.test.ts` does for the
helper itself.

### A script under `scripts/`

A new script is TypeScript, run by `node` directly, which strips the types:
the gate typechecks it with the rest of the build side
(`tsconfig.node.json`). An `.mjs` script is one whose conversion is not a
rename: as `.ts` it would fail the typecheck or the lint until its types are
written, or its importers are JavaScript too.
Convert one when a change already rewrites much of it. `stryker.config.mjs`
stays JavaScript, the form Stryker loads its configuration in. A script is
kept while `package.json`, `scripts/gate.sh`, a hook, a workflow or a guide's
instruction runs it, and a tool kept for occasional use says so in its
header.

### One concept under several names

To find one concept spelled several ways across games (a `dragType` beside a
`dragtype`, a private pencil indicator per game), read
[`capability-surface.test.ts`](../src/guards/capability-surface.test.ts)'s snapshot
through: it lists every game's `Ui` and draw-state field names, sorted, in
one file. A clone detector does not see this, since differing spellings are
not duplication. The snapshot asserts nothing about which names a game may
use; it makes a change of vocabulary a line in a diff.

Read the game's interface when the count is the point, because the snapshot
under-counts: the `Ui` half holds only what `newUi` returned, so an optional
field only a gesture assigns is absent, and the draw-state half holds only
what `newDrawState` returned at the preferred tile size, before any `redraw`.

## Metrics and instruments

A measurement no test should hold is a script of your own, anywhere, run by
`npm run scratch -- <file.ts> [args]`: it imports the engine as `@/engine/…`.

Run `npm run metrics` at the start and end of a refactoring change and quote
the difference. It records duplication (jscpd), runtime import cycles (madge,
calibrated), dead code (the gate's unused-export check) and function shape
(biome: cognitive complexity, length and parameter count, each with its
highest sites, suppressed ones included, and a test's complexity and
parameters as the gate holds them) into a dated snapshot, and it is not
in the gate. File the snapshot under your change, so the archive carries it;
top-level `metrics/` is for live instruments only.

1. **Thresholds are ratchets.** Lower a cap when a change earns it, never
   raise one to fit new code, and never suppress without a specific reason:
   the suppression list is the work queue. The three function-shape caps in
   `biome.json` (`maxAllowedComplexity`, `maxLines`, `max`) each equal the
   tree's highest unsuppressed value: a commit that splits the function at
   the top lowers its cap in the same diff. `openspec/` is outside them: an
   archived mockup's script is a record, never refactored. Complexity stops
   at 40, length at 70 and parameters at 6 (the `build-pipeline` spec). Under
   the caps, `scripts/checks/new-complexity.ts` holds a function a change
   writes to 25 and to 40 lines, and one it edits to its own score and length. A suppression states why
   the shape is inherent, or names the open change that replaces the
   function; that change deletes it.
   Production's casts are ratcheted too, a ceiling a kind, in
   [`cast-ceilings.ts`](../scripts/checks/cast-ceilings.ts), one of the gate's
   fast checks. Over a ceiling, mend the type where it is made: a cast moved
   into a helper that checks nothing is the same cast.
2. **Confirm every finding against the config the project runs.** An isolated
   measuring config can report findings the real one does not have.
3. **Know where an instrument clamps.** Biome's complexity counter saturates
   at 255, and a stable 255 is unmeasured, not unchanged.

How many games use each engine capability, which is what the next games are
chosen by, is `npm run fan-in` ([`scripts/fan-in.ts`](../scripts/fan-in.ts)),
read off the descriptions in a second. How much of the engine's code
hangs on one game is `npm run fan-in:modules`, over an hour.

A raw madge cycle count is not a runtime cycle count here:
`verbatimModuleSyntax` erases `import type`, the standard fix for a cycle, so
madge reports the fix as the problem. `scripts/metrics-cycles.mjs`
calibrates, and treats an edge it cannot classify as a failure.
`npm run probe` and `npm run mutation` are diagnostics, never gates and never
ratcheted ([`test-strength.md`](./test-strength.md)).

### Timing anything under vitest

Time a cost on an idle machine, say which machine, and trust ratios taken
under comparable conditions over absolute seconds.

- **Time a generator as the browser runs it, never under vitest.** Idle,
  vitest ran Star Battle's generator about twice as slow as Chrome, and
  node on the code bundled by `rolldown` came within a third of Chrome
  (2026-10-15); with suite contention the gap against a plain `node`
  process on the same seeds has been about 7×.

- **Record free memory and swap beside the load average.** Under paging,
  `sys` time is page-fault time, so a figure taken then is an upper bound.
- **Measure CPU (`/usr/bin/time`'s `user + sys`), not wall.** Contention
  inflates wall several-fold and unevenly, so even a ranking distorts. CPU
  time is the better instrument and still inflates under paging.
- **To compare two configurations of a sweep, time the items once inside one
  run**, not the sweep twice. Record the wall time of each (game, preset,
  seed) case in the widest configuration and sum the cases a narrower one
  would keep. Two whole-file runs are minutes apart under different load.
- **Attribute cost per game, not per directory.** A cross-game guard's time
  belongs to the games its cases name; the `<id>: …` title is the join key.
- **Warm every arm before the clock starts, rotate their order, and report
  the minimum beside the median.** A control needs a warm-up, not a second
  module instance.
- **An imported constant costs time under the test transform and nothing in
  the build.** The module runner makes every export a getter, so a table read
  in a hot loop pays a call per access. `vite build` flattens it away, so do
  not refuse a hoist for a slowdown only the suite sees.
- **A single test file that takes tens of minutes is unrunnable, not
  thorough.** The fix is a cheaper configuration or a narrower invocation.
