# Proposal

## Why

A catalog icon is a picture taken by hand, and nothing records the board it
shows. A restyle leaves every icon out of date, no check says so, and mending
them took a one-off script that swapped colors in the finished pictures. The
owner asked for this automation on 2026-12-30.

## What Changes

- Each game keeps the position its icon shows, and the square of the board the
  icon is cut from.
- One command draws the icons from those positions, in the real app, for one
  game or for all.
- A check fails when a game no longer draws its icon's position as it did when
  the icon was made, and names the command that mends it.
- The dev capture page opens on the stored position, and saves a new one with
  its square, in place of downloading two pictures.
- Every icon is composed once more, since the present ones record no position.
  Players see new pictures of the same kind.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `puzzle-icons`: an icon is drawn from a stored position by a command, and is
  checked to be current; the hand capture procedure goes.

## Impact

`src/puzzle/main/icon-capture.ts`, the capture mode of `src/screens/`, a script
under `scripts/`, a guard, a small file for each game, every PNG in
`src/assets/icons/`, and `docs/new-game.md`. Nothing ships to a player but the
pictures.
