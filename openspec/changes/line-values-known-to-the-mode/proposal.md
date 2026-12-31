## Why

Route: `types-carry-the-rest`, step 2.

A board whose answer is lines or walls has a primary value, and mostly a
secondary. `FillPlay` types both as optional, so each reader answers for their
absence in its own way (2026-12-31): by `need` in `render/layers/chains.ts`,
`render/layers/edge-values.ts`, `squares/input.ts` and `claims/drag.ts`; by a
throw in `trace/input.ts`, `buttons/buttons.ts` and `hubs/input.ts`; and by
taking them undefined in `squares/trace.ts` and `render/hint.ts`.

## What Changes

- One reading of a board's line values, with both present, made where the mode or
  the layer is built, and handed to what draws and reads lines.
- The separate throws and `need` calls go.
- `FillPlay` does not become a union by mode: that was weighed and left (the
  route's design.md).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/`.
