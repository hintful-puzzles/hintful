## Why

168 of the engine's modules served one game each when measured on 2026-12-17,
and only new games change that. The owner chose three to add (2026-12-19),
those that would give a second user to the most one-game code.

**Blocked (owner, 2026-12-19): not before all of the tech debt work is
finished.** That is every other cleanup change being archived,
`process-layer-weight` and its wait for the log included, and the route
`ready-the-engine-for-next-games` (filed 2026-12-19). It has no
`tasks.md`, so no session starts it; the session that archives the last of
that work writes the tasks.

## What Changes

Three games, each a description, each with a hint. Each gets a name, art and
boards of its own: the titles below name the genre, and some are other
publishers' products.

| Genre | Rules | Second user for | Lines | Needs new | Source |
| --- | --- | --- | ---: | --- | --- |
| Rikudo | A path of numbers 1 to N through a hex grid, some numbers and some links given | Ascent | 4,300 | A given-link clue | <https://arxiv.org/abs/2101.09332> |
| Sheep and Wolves | Slitherlink with sheep that must be inside the loop and wolves outside | Loopy | 3,600 | Symbol clues, inside/outside deductions | <https://www.gmpuzzles.com/blog/?p=3614> |
| Turn tiles until no line end is loose (sold as "Infinity Loop") | Closed loops and several pieces allowed | Net | 3,100 | Net's rules without connectivity; whether unique boards deal is unproven | <https://apps.apple.com/us/app/id977028266> |

"Lines" is the one-game code each would share, estimated from the modules on
2026-12-17 with nothing prototyped. Run `npm run fan-in` again first.

## Capabilities

### New Capabilities

One per game, written when the block lifts.

### Modified Capabilities

(none yet)

## Impact

`src/games/`, `src/engine/`, the help pages and icons.
