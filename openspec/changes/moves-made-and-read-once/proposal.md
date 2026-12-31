## Why

Route: `types-carry-what-is-known`, step 4.

A planning game's description names a move and its binders, and the engine reads
and builds moves by those names. Each place does it for itself. In
`src/engine/position/`, 2026-12-31:

- A binder is read by `(m as Readonly<Record<string, unknown>>)[name] as number`,
  written thirteen times in eleven files. `planners/planner.ts` exports it as `cellOf`, and
  `input.ts` and `pick-input.ts` have a `cellOf` of their own.
- Seven more sites read a move as `Record<string, number>` through `unknown`.
- Twelve sites in ten files build one as
  `{ move: name, [binder]: value } as unknown as M`.
- Seventeen casts to the position's type `P`, in sixteen files, are mostly a
  layer replaced or a blank position filled in.

None is checked. A binder misspelled in a gesture reads `undefined`, and the
move is refused with no word of why.

## What Changes

- One reader of a move's binder, which throws where the move has none.
- One maker of a move from its name and binders.
- One way to give a position with a layer replaced.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/position/`, `docs/engine-catalog.md`.
