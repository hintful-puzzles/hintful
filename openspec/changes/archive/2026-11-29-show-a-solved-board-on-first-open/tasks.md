## Next

Every task is done: archive.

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
- [x] 2.4 Callouts for every game, and a guard that every description, a
      skeleton's too, states one (`src/guards/play-out.test.ts`).

## 3. In the app

- [x] 3.1 Looked at in Chrome, and what each kind's example teaches is
      judged (design.md § "What each kind's example teaches"). The looks
      are in the commits.
