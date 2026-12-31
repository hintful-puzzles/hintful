## Context

The review followed `.claude/skills/architecture-review/SKILL.md`. Each
change's proposal carries its evidence, dated 2026-12-31, and says what was
only read from code. The tree moves under a filed change, so a session taking
one re-measures its figures before designing against them (`docs/method.md`).

## The order

1. `compiled-play-is-checked`: the smallest, and it makes the compiler or the
   typecheck refuse what the later steps could break without a sound.
2. `position-kinds-as-records`: the largest saving for the next planning game.
3. `fill-features-as-records`: builds on step 1's statement of which keys a
   mode takes.
4. `family-code-in-its-family`: after 2 and 3, so that no module moves twice.
5. `one-params-and-menu`.

## What every change on the route does

- **It re-expresses, and moves nothing.** Saves, game IDs, preference keys,
  hint wording, drawing and which board a seed deals stay as they are
  (`docs/work-management.md` § "A cross-game refactor moves no bytes a player
  owns"). A snapshot that moves is a defect until explained.
- **It ratchets.** A change that shrinks a function lowers the function-shape
  caps in `biome.json` to the new maxima in the same commit.
- **It runs the app** on a game of each kind it touched.
- **It does not grow**, and it updates the guide whose content it changes.

## Decisions

- **The two families stay apart.** Fill judges marks against an answer;
  `position` plans moves from a state. A merge would touch about 103,000 lines
  and leave the next game's cost (its drawing, deal and planner) as it is.
- **A module lives by its vocabulary (owner, 2026-12-31).** What speaks one
  family's vocabulary lives in that family; what speaks only the engine's
  lives below, with one user or many. The rule is
  `docs/engine-catalog.md` § "Sharing a helper".
- **The draft state stays.** Every game has a hint today, so a reviewer read
  `DRAFT_HINT` as vestigial, but a game being written is a draft
  (`AGENTS.md`).
- **Marks on a moving-piece game, and tilings in `position`, are not filed.**
  No game asks for them yet; the first that does brings them.
