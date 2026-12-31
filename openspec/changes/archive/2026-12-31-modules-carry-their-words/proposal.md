## Why

Route: `types-carry-the-rest`, step 1.

A compiled module carries the words its hints are spoken with, and its type does
not say so. The hint code gets at them with a cast that checks nothing
(2026-12-31): `module as unknown as TiledWords` three times in `fill/tiling/`,
`TurningWords` in `fill/turning/hint.ts`, `StartModule` in `position/start.ts`,
and `CompiledLadder` in `fill/solving.ts`. If the compiler stops writing a word
the hint reads, nothing says so until a player asks for that hint.

## What Changes

- A module's type states the words of its mode, as `Claimed` (`mode-keys.ts`)
  already states its mode's key.
- What the compiler writes is checked against that type where the generated
  module is typed, so that a missing word is an error there.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/`, `src/engine/position/`, `src/describe/` where it writes the
module's type.
