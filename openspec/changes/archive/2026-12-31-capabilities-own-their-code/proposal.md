## Why

The owner asked (2026-12-31) for an architecture review of how concerns are
separated between the capabilities and the engine, and then for its findings
to be filed. Five area reviewers and the whole-tree instruments ran, and the
headline numbers were re-checked.

The border between games and the engine is sound: all 79 games are built by
`fillGame` (57) or `positionGame` (22), and no game holds TypeScript. The
weak border is inside the engine: a capability often has no one owner.
Measured 2026-12-31:

- `src/engine/position/game.ts` is 1,697 lines with 80 lines holding an
  `"x" in y` check. Adding Mikado, Beadwork and Backstop changed it by +71,
  +62 and +52 lines; adding Lamps changed fill's by one, and Rubber Bands'
  not at all.
- The compiler accepts `play` keys that a fill mode never reads, and no type
  ties what it emits to the engine's `FillPlay`.
- A fill feature that is no mode (`picks`, `band`, `claims`) reaches about
  ten engine files beyond its own.
- Most of `src/engine/hint/` serves one family, and params and the preset menu
  are assembled once in each family.

## What Changes

- **The route** (design.md): the five changes below, their order, and what
  every one of them does.
- `compiled-play-is-checked`, `position-kinds-as-records`,
  `fill-features-as-records`, `family-code-in-its-family`,
  `one-params-and-menu`.
- Two small items made in passing (tasks.md, task 6).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `engine-notes`: whether a game takes notes is read from a required member of
  `Game` that its builder supplies.
- `engine-input`: a keypad is owed where notes are typed.

## Impact

`openspec/changes/` and `docs/engine-catalog.md`. Over the route:
`src/engine/fill/`, `src/engine/position/`, `src/engine/hint/`,
`src/engine/midend/`, `src/describe/` and the guides those bind. Nothing a
player holds or sees changes.
