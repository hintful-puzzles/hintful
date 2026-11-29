## Next

The rest of 2.3, which is listed under it. Mines and Pegs have a callout
each, from the description to the example view and the help page, so both
of design.md's readings compile and draw. Open: design.md § "Open".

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
- [ ] 2.3 Callouts: the description's form, its compiler refusals, the
      finders (Mines first, then Pegs), the reading for the games with no
      `Game.rules`, the map from an index to its drawn element, the
      marks, the help page showing the same words, design.md's two
      guards, and the `help-pages` and `build-pipeline` deltas.
      Done (2026-11-29): all of it for Mines and Pegs. The guards are
      `src/guards/play-out.test.ts`, seen to fail on a binding that never
      holds, a kind the renderer does not paint, and a game that hands
      over none. The view was looked at in Chrome, light mode only: Mines
      wide and at a phone width, Pegs wide, picked by mouse and by Space.
      Left:
      - Fill games: `rulesOf` (`engine/fill/answer.ts`) passes on named
        members of the module, and drops `CALLOUTS` and `callouts`. Their
        marks move to where the board draws them (`Narration.drawnAt`).
      - The reading for the games with no `Game.rules`.
      - A sort that is not a cell, tried on one game: `rulesCallouts`
        draws cells alone, and throws on any other sort.
      - A callout on a part only a variation has: a finder is not passed
        the variations, so it cannot be stated for those boards alone.
- [ ] 2.4 Callouts written for every game, in batches of a kind at a
      time; a cross-game guard that every game has at least one, reading
      its population from the descriptions. Mines and Guess first, as the
      owner named them.

## 3. In the app

- [ ] 3.1 `playwright-cli`, Chrome: a fill game, a lines game, a
      moving-pieces game, Mines and Guess: first open, the example, each
      callout picked, Play, at a phone width and a wide one, light and
      dark mode, by mouse, touch and keyboard; a shared link's board
      survives. For each kind, judge whether its example teaches what is
      expected, and record it here.
