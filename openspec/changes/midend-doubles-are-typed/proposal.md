## Why

Route: `types-carry-what-is-known`, step 2.

`fakeGame` has a `null` `Ui`, so a test wanting another casts its way round it.
`midend.test.ts` has 29 `as unknown as` (2026-12-31), many for this.

What it costs was seen when `Game` gained `atHand`: seven doubles were edited
by hand, and in the two that cast a `Ui` to `null`, and the two whose whole game
is cast, the compiler could not have said that the cursor was missing.

Some guards also still read what `Game.atHand` now gives through casts of their
own.

## What Changes

- `fake-game.ts` gives a way to make a double with another `Ui`, state or move,
  which infers them, and asks for the members that depend on them.
- The midend's tests use it, and their casts go.
- The guards that read the notes mode read `atHand`. One that *sets* the mode
  still writes the field.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/testing/fake-game.ts`, `src/engine/midend/*.test.ts`,
`src/guards/`, `docs/testing.md`.
