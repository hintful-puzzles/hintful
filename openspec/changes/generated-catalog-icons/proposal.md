# Proposal

## Why

A catalog icon is a picture taken by hand, and nothing records the board it
shows. A restyle leaves every icon out of date, no check says so, and mending
them took a one-off script that swapped colors in the finished pictures. The
owner asked for this automation on 2026-12-30, and for the main screen to show
dark icons in dark mode, where the light ones are the brightest thing on it.

## What Changes

- Each game keeps the position its icon shows, and the square of the board the
  icon is cut from.
- One command draws the icons from those positions, in the real app, for one
  game or for all.
- A check fails when a game no longer draws its icon's position as it did when
  the icon was made, and names the command that mends it.
- The same command stores a new position: a game ID and a number of the hint's
  steps, or a save the app wrote. The dev capture page goes.
- Every icon is drawn in both color schemes, and the main screen shows the one
  that matches the player's.
- Every icon is composed once more, since the present ones record no position.
  Players see new pictures of the same kind.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `puzzle-icons`: an icon is drawn from a stored position by a command, and is
  checked to be current; each has a dark twin the catalog shows in dark mode; the
  hand capture procedure and its page go.

## Impact

`src/puzzle/main/icon-capture.ts` and the capture mode of `src/screens/` go. A
script under `scripts/`, a guard, a small file for each game and every PNG in
`src/assets/icons/`, `src/components/catalog-card.ts` and `docs/new-game.md`.
The offline download grows by the dark pictures, under a megabyte.
