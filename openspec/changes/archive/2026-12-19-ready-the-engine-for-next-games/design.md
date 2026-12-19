## Context

The review behind this route followed
`.claude/skills/architecture-review/SKILL.md`. Each change's proposal carries
its evidence, dated 2026-12-19. The tree moves under a filed change, so a
session taking one re-measures its figures before designing against them
(`docs/method.md`).

## The order

1. `mode-contracts-ask-only-what-is-used`: the cheapest, and it opens the
   Rikudo-like game and the Net variant to a description.
2. `old-saves-keep-opening`: before step 3, which rewrites the edits and moves
   a save replays.
3. `fill-modes-own-their-board`: the largest; the Slitherlink variant and the
   Rikudo-like game each add board state, and pay for its absence directly.
4. `builtins-declare-their-classes`: before the Slitherlink variant's
   inside/outside built-in.
5. `guard-exemptions-live-with-the-game`.

`one-route-for-a-new-game` goes at any point; it shares no files with the
others but the guides.

## What every change on the route does

- **It ratchets.** A change that shrinks a function lowers the function-shape
  caps in `biome.json` to the new maxima in the same commit (`docs/testing.md`
  § the thresholds are ratchets).
- **It moves nothing a player holds** (saves, game IDs, preference keys,
  shared links, how a control behaves) without the owner's ask with the cost
  stated (`docs/work-management.md` § "What the owner accepts"). Once
  `old-saves-keep-opening` is archived, its guard is what shows a later change
  kept that promise.
- **It runs the app** where a player could see a difference.
- **It does not grow**, and it updates the guide whose content it changes.

## Decisions

- **Engine work for one of the next games goes in that game's change**, not
  here: inside/outside faces and a notation to shade them, clues on the edges
  between hex cells, the Net variant's generator. They are listed in
  `next-games`' design. This route holds only what more than one of them pays
  for, or what any later game would.
- **The hand-written route is retired (owner, 2026-12-19)**: a new game is a
  description, and a kind of game the engine cannot carry gains an engine
  capability. `one-route-for-a-new-game` deletes the skeletons and
  `scripts/new-game.sh`.
- **Small items are made in passing**, not filed (task 7): each is a quick fix
  in a file one of the route's sessions may open anyway.
