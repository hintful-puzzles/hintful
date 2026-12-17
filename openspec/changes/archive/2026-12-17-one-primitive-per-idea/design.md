## Context

Part of the route `clean-after-the-restructuring`. Duplication in this
codebase is conceptual, not textual: each capability was moved out of its
game with its game's own way of tracking a drag or reading a desc. The
review's reviewer counted the drag machines by hand. They were confirmed
2026-12-15 as the input modules under `fill/` and `position/` that handle
`LEFT_DRAG` or `RIGHT_DRAG`.

## Goals / Non-Goals

**Goals:**

- A new drag gesture is written as what its press claims and what its
  release makes. The tracking is the primitive's.
- A new desc segment is one `SegmentKind`, usable by either family.
- Byte-identical game IDs, and identical behavior on every input the probes
  send.

**Non-Goals:**

- Changing how any control behaves. A difference the probes find is a bug
  in the move, unless it fixes a real defect. In that case it is named, and
  where a player would notice it, it is asked about first (AGENTS.md).
- Merging the tiling or aim modules unless the comparison finds a shared
  part.

## Decisions

- **Order: after `fill-modes-as-records`.** That change gives each fill
  mode its own Ui slot and input hook, so a mode can adopt the primitive
  inside its own directory. Done first, the primitive would be threaded
  through today's shared `FillUi`, then moved again.
- **Grow `GridDrag` rather than write a new primitive.** It is already
  exported from `engine/input/pointer.ts` and `cancelDrags` already finds
  drags on a Ui. A second primitive beside it would be a twelfth machine.
- **A shared helper earns its place by its second user** (`docs/engine-catalog.md`
  § "What decides whether something is shared"). Here the users are
  already eleven. The primitive's surface is the union of what at least
  two machines do. What only one does stays in that machine.
- **The segment registry is keyed as fill's already is**, and position's
  union becomes registrations. A desc is decoded segment by segment from
  the registry in both families, so the 701-line `decodePosition` /
  `encodePosition` pair shrinks to the position-only segments.
- **ID parity is checked over every game's examples and a sweep of fresh
  deals**, encoding and decoding each, before and after. The cases files'
  example IDs are the pinned set.
- **The complexity ratchet.** `ratchet-cognitive-complexity` owns
  `maxAllowedComplexity` in `biome.json`. Any change that shrinks a
  function lowers it to the new maximum, so each adopted machine's split
  lowers the cap in the same commit.

## Risks / Trade-offs

- [A machine's release semantics differ subtly (a release off the board,
  a right button turning into a left, a drag that returns to its anchor)]
  → Adopt one machine per commit, with the input probes (`npm run probe`
  and the input-parity guards) run on its games. Run the app on each
  game's drag before calling it done.
- [Position's desc has segments with no fill counterpart] → They stay
  position's registrations. The point is one registry and one reader, not
  one set of kinds.

## Findings: the drag machines (2026-12-17)

Re-listed at HEAD, the filed eleven were not the population. What was found:

- **Press-to-release records, now all `GridDrag`s**: fill's claim drag, aim
  drag, follow drag, hub drag, span drag, tiling's note drag and the header
  (reorder) drag; position's aim, run, wait press and line drag. The fill
  board's own drag, pointing and square drag already were, with the button
  kept a second time in `FillUi`.
- **A piece in hand, left as it is**: `carry-input.ts`, `hold.ts` and
  `points-input.ts`. One record serves the pointer and the keyboard, and it
  outlives a release (a tap lifts) or never had a press (Enter lifts).
- **No record at all**: `select-input.ts` and `sequence/input.ts` hold a
  selection, which persists between gestures by design.
- **Left with their own state, one user each**: turning's margin scroll (a
  view offset) and trace's stroke (`mechanics/line-drawing.ts`, already a
  shared helper).

The surface two or more need: the button that began it, both ends, a sticky
`dragged`, and a payload `of`. Whether a drag has left is asked separately
from moving its end (`dragLeft`), because a stored end is a `Ui` change and
the midend counts a `Ui` change as a consumed event.

**Verification.** A throwaway test dealt each registered game, sent it 300
seeded gestures (multi-step drags with both buttons, clicks and keys) and
hashed every painted frame, every `processInput` answer and every save,
before and after. Identical for every game but Galaxies.

**The one behavior change.** A drag begun with Enter or Space (an aim or a
claim) was cleared by nothing, so it outlived an Undo, and the next Enter
made a move from the stale anchor. It is now ended with every other
`GridDrag` when the board is replaced (`orbiting.test.ts`).

The work was committed as one commit and not one per machine: the parity run
takes seconds and was run after each, where a gate per machine is not.

## Findings: the segment codec (2026-12-17)

What the two families share is the mechanism, `game-id/segments.ts`: an entry
is dispatched to the kind its key names, and kinds run in the order listed. No
kind is shared. The notions that looked alike write different bytes (a list,
runs) or already share their codec a layer down (`turned` and `network` both
read `mechanics/wires.ts`). Within position, `pieces` and `table` had one
counted-run loop each, now one (`segments/counted.ts`).

**Verification.** A throwaway test dealt two boards on up to six presets of
every registered game, and read each desc, sixty seeded corruptions of it and
every `ids:` entry of the cases files. It hashed each desc with the state or
the refusal it read as: identical for every game, before and after.

## Findings: tiling and aim (2026-12-17)

- **Tiling: nothing shared.** `fill/tiling/geometry.ts` scales a planar grid's
  integer coordinates and rounds; `position/tiling.ts` places a box round float
  tiles and truncates, as cube.c does. One helper would take both roundings as
  parameters and save nothing.
- **The two aim modules: nothing shared.** Fill's picks a clue by distance and
  reads no direction.
- **A direction from a drag vector: shared, with hubs.** `fill/hubs/input.ts`
  held a second copy of position's `octantOf`, counted from east. Both now read
  `input/octants.ts`; the two formulas gave the same direction on every integer
  offset to 1500 pixels each way.

The complexity cap was already at its floor of 40.

## Open Questions

(none)
