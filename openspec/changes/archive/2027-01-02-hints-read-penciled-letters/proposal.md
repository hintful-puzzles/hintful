# A hint reads the letters the player penciled, and a check finds hints that say what the board shows

## Why

The owner, playing Pentominoes on a phone (2027-01-02, Rectangle 10x10), had
penciled a Z on the square left of a given Z, and the hint said: "This square has
just one way left to grow, so this edge can't be a wall." The penciled Z says that
already, so the hint is useless to them.

- **The cause is a rule.** `described-fill-game` § "A picked shape's letter is
  penciled on squares" says a penciled letter is "read by no rule and no hint".
  The hint takes two *given* Zs side by side as one region without saying so
  (`joined` in `pentominoes.description.yaml`), and a penciled one as blank.
- **No check could have met it.** `hint-read`, the cross-game hint guards and the
  pins play only the hint's own moves, so no board of theirs holds a mark the
  player makes and the hint never does.

The owner asked whether the `hint-read` skill could find useless hints like it.

## What Changes

- A hint reads a penciled letter as it reads a given one.
- A cross-game guard puts right marks of every kind a player can make on a board,
  and refuses a hint step that makes only what those marks say.
- `hint-read` plays random valid moves, such marks among them, and follows the
  hints on from there, and its reader is
  asked what each move told them that the board did not already show.

## Impact

- Player-visible: Pentominoes' hints with letters penciled, and any game the guard
  finds. No save, ID or control changes.
- `src/engine/fill/shaping/`, the fill hint's reading of a board,
  `scripts/checks/hint-read.test.ts`, `.claude/skills/hint-read/`, a guard.
