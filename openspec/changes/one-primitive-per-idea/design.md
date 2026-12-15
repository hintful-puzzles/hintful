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

## Open Questions

(none at filing)
