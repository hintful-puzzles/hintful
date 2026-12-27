## Why

The owner (2026-12-27), on Pair Down's "leads to a dead end": "Could we have the hint
engine component indicate this, so that we don't need to rethink it every game?", and
then: "see if we could have a change to investigate how much similar duplication of hint
concerns happens across games, and see about improving things".

Each game decides again how to say what many games say. That costs a playtest and a cold
reading each time, and players meet several sentences for one idea.

## What Changes

- A survey, by meaning and not by spelling, of what the hints of all the games decide
  for themselves: what a sentence says, what is marked for it, how far ahead it shows, and
  what it says when it cannot show the reason.
- The verdict on a move's rivals, said by the engine. This is the first case, and is
  already known to repeat (design.md § "The first case").
- For each other repeat, one of three answers with its reason: the engine says it, a
  library states it, or the games should differ.

## Capabilities

### Modified Capabilities

- `engine-hints`, by a delta for each thing the engine comes to say. Remove `skip_specs`
  with the first.

## Impact

`src/engine/hint/`, `src/engine/contract/hint-words.ts`, `src/describe/`, the descriptions
of the games that repeat a thing, and the guides' rules that the engine then keeps by
itself. What players read changes, which consistency between games allows.
