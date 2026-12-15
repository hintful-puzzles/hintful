## Context

The review that found this route's work used the process now in
`.claude/skills/architecture-review/SKILL.md`. Its evidence is in each
change's proposal, dated 2026-12-15. The tree moves under a filed change,
so a session taking one re-measures its figures before designing against
them (`docs/method.md`).

## The order

Bugs first, since a player meets them; then what makes later work cheaper
to check; then the structural work, most valuable first; the descriptions,
the app and the tests after. Within a stage, a session takes the change it
judges best next, except where a change's design names an order.

1. **Bugs**: `word-trail-redraw-crash`, `autosave-flushes-on-page-close`.
2. **Hygiene and instruments**: `tidy-after-the-restructuring`,
   `checks-catch-stale-references`, `capability-fan-in`,
   `ratchet-cognitive-complexity` (its first step, and the schedule every
   later change follows).
3. **The engine's structure**, in this order:
   `game-contract-as-capability-objects` (the others write against its
   grouped contract), `fill-modes-as-records`, `one-primitive-per-idea`
   (it adopts the drag primitive inside each mode's own directory), and
   `engine-state-has-an-owner`. This stage most lowers what the next game
   costs.
4. **The descriptions**, in this order: `one-formula-semantics`, then
   `descriptions-in-typescript`, which gives each entry of the former's
   table its builder.
5. **The app shell**: `app-game-session`, `app-shell-one-way`.
6. **The tests**: `lint-rules-out-of-tests`, `test-support-diet`.
7. **The debrief, then the process layer**: the session that archives the
   last change of stages 1 to 6 does not hand on. It debriefs the owner
   (what each change did and measured, where the complexity cap stands,
   the fan-in report) and opens the discussion of `process-layer-weight`.

## What every change on the route does

- **It ratchets.** A change that shrinks a function lowers the
  function-shape caps in `biome.json` (complexity, length, parameters) to
  the new maxima in the same commit, and deletes any suppression that
  names it. A cap never goes up. `ratchet-cognitive-complexity` holds the
  target and the schedule.
- **It moves nothing a player holds** (saves, game IDs, preference keys,
  shared links, how a control behaves) without asking the owner first and
  stating the cost (`docs/work-management.md` § "What the owner accepts").
  A refactor here keeps every game ID byte for byte.
- **It runs the app** where a player could see the difference: rendering,
  input, dialogs, saves.
- **It does not grow.** A finding outside its scope is filed or reported
  under `docs/work-management.md` § "What a session files", and a finding
  that another change on the route already holds goes there.
- **It updates the guide** whose content it changes, and deletes a guide
  detail it made stale.

## Decisions

- **All the changes are filed now.** The migration's route filed each
  group's change only when the group before it was archived, since a
  change filed early plans against code that moves. The owner asked for
  all of them at once. Each proposal's figures carry a date, and the
  first task of each is to re-check them.
- **The process layer waits, on purpose.** Trimming the archive, the specs
  and the gate changes how the project's own rules work, which is the
  owner's call. The owner chose to leave it underspecified until the rest
  is clean, so it is a draft with no tasks.
- **Realigned to a vision, without taking it on (owner, 2026-12-15).**
  `vision-authoring-platform` records where the language may go: an
  authoring tool, with games published as data. It is parked like
  `process-layer-weight`, with no tasks, and is not on this route. A change
  on the route takes a step toward it only where that step is also useful
  to the collection now. Under that rule:
  - `descriptions-in-typescript` replaces `descriptions-are-debuggable`,
    which was deleted unstarted. A description becomes TypeScript built
    from the language's builders. The parts of the old change that still
    hold (positions, every error in one run, provenance) moved into it.
  - `one-formula-semantics` keys its table on the tree, and states the tree
    in its spec.
  - `test-support-diet` withdrew its cases schema.
  - `capability-fan-in` reads description keys from the loaded
    descriptions.

  The other changes on the route neither block the vision nor build
  toward it alone, and are unchanged.
- **One-user capabilities are not refactored away.** The owner's decision
  (`docs/doctrine.md` § "Where the engine is heading: a game is its
  description"): they set the order of the next games. This route
  measures them (`capability-fan-in`) and makes them cheaper to share
  (`fill-modes-as-records`, `one-primitive-per-idea`). It does not merge
  or delete one for having a single user.
