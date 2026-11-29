## Next

2.4. Callouts are written for every game but the planning games, of which
Pegs alone has them. `grep -L '^  callouts:' src/games/*/*.description.yaml`
lists what is left. Read on 2026-11-29: each of them builds its board's rules
once, as `module.rules(sp, dealt, variations)`, so `callouts` on what that
returns would have `cl` and the variations bound, and `positionCallouts`
could take a game's `rulesOf` and `positionOf` rather than its module and
position. Ten of them write the same `rulesOf`, which an engine helper
would shorten to pay for the wiring. Few of their renderers paint an outline
or stripes. Where a batch binds with a filter, count its misses over some
forty deals of each type, not the guard's one (`docs/help-pages.md`): a
temporary `src/scratch-*.test.ts` that calls
`beginDealt(midend, game, params, n)` over `gatePresets`, then `playOut()`
and `callouts()`, found three such games. Look at each in the app too:
Singles' first callout passed the guard and spoke of a number its board
hides. A game that gains `callouts` changes the snapshot of
`src/guards/capability-surface.test.ts`, which the commit's hook may not
run: commit it with the batch.

## 1. Design

Read from the code on 2026-11-23:

- The card is a light-dismissed modal over the board
  (`src/components/first-open-card.ts`, shown by `showFirstOpenCard` in
  `src/screens/puzzle-screen.ts` after the first deal). The example view
  takes the board's place instead, so the card need not hold a picture.
- The card also opens over a shared link's board and a remembered one
  (`app-shell` § "A game shows its first-open card once, whoever opens
  it"): the example is its own board, and the player's comes back.
- The screen remembers the current board as it changes
  (`handlePuzzleGameStateChange`); "Show solution" marks a game solved
  with help, flashes and stops the timer. None of that is the example's.
- The owner's first lean was to solve the board dealt behind the card and
  deal another on Play. That fits a board dealt for this visit only; the
  session may still use it there.

- [x] 1.1 The example is a second puzzle, played to its end by the game's
      own hint (design.md § "Decisions"; 6aef4c447).
- [x] 1.2 The callouts' form (design.md § "A callout is a binding, its
      marks and its words").
- [x] 1.3 The example view's layout (design.md § "The example view is a
      modal over the whole screen").

## 2. Build

- [x] 2.1 The card's three buttons, Play focused. Test first against
      HEAD.
- [x] 2.2 The example view (design.md § "Decisions"). The shared link,
      the reopening and Back are checked in Chrome, not by a test.
- [x] 2.3 Callouts, from the description to the view and the help page, for
      every kind of game (design.md § "A callout is a binding, its marks
      and its words"), with design.md's two guards and the two deltas.
- [ ] 2.4 Callouts written for every game, in batches of a kind at a
      time; a cross-game guard that every game has at least one, reading
      its population from the descriptions. Mines and Guess first, as the
      owner named them. A planning game whose callout reads `cl` or the
      variations needs `positionCallouts` to pass them: it passes the
      position and space alone. Any wiring's lines are made up for under
      `game-lines`.

## 3. In the app

- [ ] 3.1 `playwright-cli`, Chrome: a fill game, a lines game, a
      moving-pieces game, Mines and Guess: first open, the example, each
      callout picked, Play, at a phone width and a wide one, light and
      dark mode, by mouse, touch and keyboard; a shared link's board
      survives. For each kind, judge whether its example teaches what is
      expected, and record it here.
      Seen so far (2026-11-29), by mouse but where said: in light mode,
      Mines wide and at a phone width (also by Space), and wide alone Pegs,
      Guess, Light Up, Group (in its starting order only) and Solo, with
      its Killer and X boards; in dark mode at a phone width, Guess and
      Light Up. Of 2.4's first two batches, by mouse in light mode on a
      wide window, each callout of each of their 42 games, on one board a
      game, and Ascent's Edges and a wrapping Net. Of Blackbox, Galaxies,
      Rectangles (and its Patches) and Wordguess, the same way, some of
      each game's callouts.
