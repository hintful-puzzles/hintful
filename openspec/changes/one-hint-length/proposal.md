## Why

A hint's sentence is held to 120 characters, and past it a wording says why it needs more
(`long:`), or a ledger lists it, up to 300. The owner, 2026-12-26, on a Bypass step whose
clear wording was refused at 137: "I'm not sure that 120 chars is the right max; how many
chars actually fit in the hint area on mobile?", and then: "raise to 150 if we're sure it
fits, and simplify things to have just one limit".

## What Changes

- A hint's sentence is at most 150 characters: three rows on a phone 360 px wide or more.
- No sentence is excused. `long:`, the ledger and the ceiling of 300 go, and the wordings
  that used them are said in 150.
- The room kept for a hint is measured by the same 150.

## Capabilities

### Modified Capabilities

- `engine-hints`: one limit, with nothing let past it

## Impact

The wording rules, the description compiler and its schema, `hint-quality.test.ts`, and the
hints of Mines, Net, Clusters, Mosaic, Pearl, Ascent and others. No save or ID changes.
