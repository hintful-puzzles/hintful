# Proposal

## Why

The owner asked for it (2027-01-01): a sorting selector on the main screen's
List, which among other orders shows the newest games at the top. New games
arrive often, and in a list by name nothing says which they are.

## What Changes

- The home screen's List gains a selector of its order: by name, as now, and
  newest first, with any other order that earns its place (design.md).
- Each game's `catalog:` block says when the game was added.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-shell`: the list has an order the player chooses.

## Impact

`src/screens/home-screen.ts`, `src/store/`, the description schema's `catalog:`
and every game's `catalog:` block.
