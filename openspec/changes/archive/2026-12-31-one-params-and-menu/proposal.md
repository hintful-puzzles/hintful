## Why

Route: `capabilities-own-their-code`, step 5.

What a game's params are and what its Type menu offers are assembled once in
each family, over shared settings and a shared codec (read from code
2026-12-31):

- Fill: `src/engine/fill/game-id.ts` and `presets.ts`.
- Position: `src/engine/position/params.ts` and `menuOf` in `game.ts`.

A reviewer put each at about 550 lines. Both build the defaults, the Custom
dialog's fields, the codec's order, the order of refusals and the menu's tiers.

- It has cost a second implementation: Pairdown (`749beffd2`) added board tiers
  to `position`, which fill already had.
- The two have drifted. `boardSkips`, `variants` and `more` were found only on
  fill's side, and naming a board is written two ways.
- The compiler's half already serves both, from fill's directory:
  `describe/position/sizes.ts` imports `settings.ts`, `menu.ts`, `letters.ts` and
  `number-setting.ts` from `src/describe/fill/`.

## What Changes

- One preset menu in `src/engine/game-id/` (boards, tiers, skips, variants,
  names), and one order of refusals, which both families call.
- The four compiler modules move to a directory that names neither family.
- One way to name a board in a description.
- What is a family's own stays: a list's or a tiled board's sizes in
  `position`; outline, sample and tally in fill.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/game-id/`, `src/engine/fill/`, `src/engine/position/`,
`src/describe/`, the schema and the descriptions that name a board, and
`docs/descriptions.md`.
