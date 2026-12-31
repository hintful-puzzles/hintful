## Why

Route: `types-carry-the-rest`, step 5.

Production has 358 casts that narrow a value to a type it was not given
(2026-12-31). They were counted by directory and never read one by one: 86 are
in `src/describe/`, about 74 in `src/engine/fill/` and 61 in
`src/engine/position/`. Some are right, such as an event's target.

## What Changes

- A sample of 40 is read first, spread over the directories, and sorted into the
  shapes it holds. The sample says whether the rest is worth reading.
- A shape that is a type less exact than what is known is mended where the type
  is made. A single site with no better type stays.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/`, `src/describe/`.
