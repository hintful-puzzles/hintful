## Context

`Game.statusParts` returns a game's own parts, and `midend/status-line.ts` joins
them after the moves. The count of clues left is already the engine's, joined in
`src/engine/fill/game-hooks.ts`.

## Decisions

- **The rule decides, not a list.** Which games count is derived from what each
  game is where that can be done, so a new game gets its count unasked.
- **Settle first why the clue games lack the count.** Find what turns it on in
  `game-hooks.ts` and why Range, Light Up, Slant and Towers are outside it. It
  may be deliberate for one of them.
- **A count tells nothing the board hides.** It counts what the player placed
  against what is known at the start, and never says whether a piece is right.

## Open Questions

- Whether a game whose reference aid already lists its pieces (`Game.reference`)
  needs the count as well.
