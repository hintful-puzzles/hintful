## Why

168 of the engine's modules served one game each when measured on 2026-12-17,
and only new games change that. The owner chose three to add (2026-12-19),
those that would give a second user to the most one-game code.

**Blocked (owner, 2026-12-19): not before all of the tech debt work is
finished.** That is every other cleanup change being archived,
`process-layer-weight` and its wait for the log included (the route
`ready-the-engine-for-next-games` is archived). It has no
`tasks.md`, so no session starts it; the session that archives the last of
that work writes the tasks.

## What Changes

The first three games, each a description, each with a hint. Each gets a name, art and
boards of its own: the titles below name the genre, and some are other
publishers' products.

| Genre | Rules | Second user for | Lines | Needs new | Source |
| --- | --- | --- | ---: | --- | --- |
| Rikudo | A path of numbers 1 to N through a hex grid, some numbers and some links given | Ascent | 4,300 | A given-link clue | <https://arxiv.org/abs/2101.09332> |
| Sheep and Wolves | Slitherlink with sheep that must be inside the loop and wolves outside | Loopy | 3,600 | Symbol clues, inside/outside deductions | <https://www.gmpuzzles.com/blog/?p=3614> |
| Turn tiles until no line end is loose (sold as "Infinity Loop") | Closed loops and several pieces allowed | Net | 3,100 | Net's rules without connectivity; whether unique boards deal is unproven | <https://apps.apple.com/us/app/id977028266> |

Two more, added by the owner on 2026-12-24 for what Knots brought: the rope
board, which only Knots uses.

| Game | Rules | Second user for | Needs new |
| --- | --- | --- | --- |
| Plugs | Ropes with colored plugs: carry ends until each plug is in its matching socket and nothing is tangled | Knots: the board, the carry, the drawing, the glides, the deal, most of the search | A goal of sockets, a guess that heads for it, and matching that does not rest on color alone. It may feel like Knots again: prototype it first, and weigh it as a second mode of Knots |
| Rubber bands | From a finished picture of overlapping bands round pegs, work out which band goes where and in what order | Knots: the peg board, and drawing which lies on top | Closed loops, a deal of one answer, and deductions a hint can give |

Neither is prototyped, and prior art is not looked up.

"Lines" is the one-game code each would share, estimated from the modules on
2026-12-17 with nothing prototyped. Run `npm run fan-in` again first.

## Capabilities

### New Capabilities

One per game, written when the block lifts.

### Modified Capabilities

(none yet)

## Impact

`src/games/`, `src/engine/`, the help pages and icons.
