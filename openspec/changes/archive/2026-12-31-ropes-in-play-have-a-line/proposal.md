## Why

Route: `types-carry-the-rest`, step 4.

A rope that has been taken out has no line, so `lines[r]` is a line or null. Code
that works on a rope still in play asks for it each time: 23 calls of
`need(lines[r], "the line of a rope")` in seven files of
`src/engine/position/hooked-ropes/` (2026-12-31), five in `sweep.ts` and six in
`pull.ts`.

## What Changes

- What works on a rope in play is given its line, so that whether there is one is
  asked once, where the rope is chosen.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/position/hooked-ropes/`.
