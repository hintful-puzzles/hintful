## Why

Route: `ready-the-engine-for-next-games`, step 5.

Doctrine: a statement about a game that only a check reads will rot, and a
new game should touch only its own directory. The guards derive their
population from the registry, but 13 of them keep a table of exceptions keyed
by game id (counted 2026-12-19, about 84 entries by a reviewer's count):

| Table | File |
| --- | --- |
| `REFUSED`, `LET_THROUGH` | `src/guards/no-solution-load.test.ts` |
| `UNREACHED` | `src/guards/warm-repaint.test.ts` |
| `LONG_NARRATIONS`, `NARRATES_MOVES` | `src/guards/hint-quality.test.ts` |
| `WIDE_BY_NATURE`, `UNEVEN_FRAME` | `src/guards/orientation.test.ts` |
| `SEARCH_REACH`, `JUDGES` | `src/guards/hint-resume.test.ts` |
| `DECLARED` | `src/puzzle/mark-collisions.test.ts` |
| `UNJUDGED` | `src/guards/move-judge-games.test.ts` |
| `UNBREAKABLE` | `src/guards/position-status.test.ts` |

The last game added (Thrums) had to add a line to two of them. `REFUSED` is
plain per-game data (a game ID that has no solution), which belongs in the
game's `cases.yaml`.

## What Changes

- An entry that is data about the game (a board, a count) moves to the game's
  `cases.yaml`. An entry that states what the game is (it has no breakable
  position, it judges no moves) becomes a fact the guard reads off the game or
  its description, where one exists, or a key of the description.
- An entry that is a guard's tolerance of a known shortfall stays in the
  guard, with its reason, and says so.
- Each guard still fails with an entry removed.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

The guards above, `src/games/*/*.cases.yaml`, possibly
`src/describe/description.schema.json`, and `docs/testing.md`.
