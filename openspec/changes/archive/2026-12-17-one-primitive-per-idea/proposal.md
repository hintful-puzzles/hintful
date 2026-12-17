## Why

The architecture review of 2026-12-15 found little textual duplication
(jscpd: 0.9% across `src`), but real duplication at the level of ideas:
the same idea written out several times in different words, which a
token-level tool cannot see. Re-checked 2026-12-15:

- **Eleven hand-written press/drag/release state machines.**
  - In `src/engine/fill/`: `claim-drag.ts` (478 lines), `follow/input.ts`
    (247), `hubs/input.ts` (242), `select-input.ts` (162),
    `sequence/input.ts` (660) and `spans/input.ts` (339).
  - In `src/engine/position/`: `aim-input.ts` (254), `carry-input.ts`
    (257), `hold.ts` (159), `points-input.ts` (334) and `run-input.ts` (210).
  - A shared primitive already exists, `GridDrag` with `startDrag`,
    `moveDrag`, `endDrag` and `cancelDrags` in
    `src/engine/input/pointer.ts:360`. The fill engine's plain board uses it
    (`buttons.ts`, `pointing.ts`, `square-drag.ts`), but none of these
    eleven does. Each keeps its own anchor, live flag and release rules.
- **Two game-description codecs.**
  - `src/engine/fill/desc.ts` (237 lines) reads segments through a
    `SegmentKind` registry under `fill/segments/` (19 modules defining one).
  - `src/engine/position/desc.ts` (701 lines) has a closed union of 13
    `PositionSegment` kinds, decoded in one function.
  - The same notions appear in both: a list, runs, values per cell, and a
    turned piece (`fill/segments/turned.ts` beside position's `turnedOf`).
- **Two "tiling" and two "aim" modules, which on re-checking are not the
  same idea.**
  - `fill/tiling/geometry.ts` lays out a board on a planar grid's tiling.
    `position/tiling.ts` lists the tilings a list board may take, in
    upstream cube.c's order.
  - `fill/aim-drag.ts` points a square's arrow at a clue. `position/aim-input.ts`
    sends a token one of eight ways.
  - They share a word, not an idea. What they may share is smaller: a
    direction read from a drag vector, and a tiling's canvas placement. So
    this change asks that question of them, and does not presume a merge.

## What Changes

- **One drag primitive, adopted everywhere.** `GridDrag` grows into the
  engine's press/drag/release primitive. It records which button, the
  anchor, the current point, whether the pointer has left the anchor's
  cell, and cancel. The eleven machines adopt it, each keeping only what is
  its own: which cell a press claims, and what a release makes. A gesture
  that genuinely differs (a hold, for example) is a parameter or a small
  extension of the primitive, not a twelfth machine.
- **One segment codec for both families.** Position's segments become
  `SegmentKind`s in the same registry fill uses, which moves into a module
  both read (for example `engine/game-id/segments/`). Each family registers
  the kinds it needs. **Every game ID is byte-identical before and after**:
  a desc upstream's generator writes, or one this app has handed out, must
  still load and must encode the same. A change to any ID is a
  compatibility break, which needs the owner's ask with its cost first
  (AGENTS.md).
- **The tiling and aim modules are compared for shared parts.** A shared
  part that exists (a direction from a drag vector, a tiling's placement on
  the canvas) moves into `engine/input/` or `engine/board/grid/`, and
  design.md records what was found either way.

## Capabilities

### New Capabilities

(none: an internal refactor; no control, ID or save changes)

### Modified Capabilities

(none)

## Impact

`src/engine/input/pointer.ts`, the eleven input modules above,
`src/engine/fill/desc.ts` and `segments/`, `src/engine/position/desc.ts`,
`src/describe/` where it writes segment data, and
`docs/input.md` and `docs/engine-catalog.md`. Game IDs, saves and controls
are unchanged.
