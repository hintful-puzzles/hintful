# Proposal

## Why

The owner (2026-12-24), on the prototype of Plugs: "it should be a ruleset of
Knots"; and, of fixed ends, which other games of the kind have: "modifier it
is". Carrying plugs home on a tangled board is a puzzle of its own: played home
in any order, at most 4% of the prototype's boards came out.

## What Changes

- Knots gains a second ruleset, **Plugs**. Each rope has two sockets, and either
  of its plugs fits either. No rope comes off. The board is solved when every
  plug is in a socket of its rope and no two ropes cross.
- Knots gains a modifier, **Fixed ends**: none, some or all of the ropes have
  one end that cannot be moved. It goes with both rulesets.
- Each has its deal, its hint, its look and its help.
- A board of today's Knots and its game ID stay as they are: the old ruleset
  with no end fixed is the default, and writes what it wrote. Its name in the
  Type menu gains the ruleset's, "Take out", as every game with rulesets has it.

## Capabilities

### Modified Capabilities

- `knots`: the ruleset, the modifier, their deals, hints and look.
- `described-position`: what a board of hooked ropes takes from a description
  for them: the sockets, the fixed ends, and a search that heads for either
  finish.

## Impact

`src/games/knots/`, `src/engine/position/hooked-ropes/`, the `ropes` segment and
the `unhooks` planner, `src/describe/`, the `hooking` fixture, the help page.
`research/plugs/` goes.
