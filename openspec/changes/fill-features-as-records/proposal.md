## Why

Route: `capabilities-own-their-code`, step 3.

Fill's modes have records. Its features, which a board has beside its mode, do
not: each is woven by hand through shared files. A reviewer traced twelve
(2026-12-31), counting the engine files each reaches beyond its own:

| Feature | Files | Feature | Files |
| --- | --- | --- | --- |
| `squares` | 22 | `highlights` | 9 |
| `tie` | 19 | `band` | 8 |
| `claims` | 15 | `counts` | 8 |
| `check` | 14 | `picks` | 7 |
| `order` | 11 | `carry` | 6 |
| `dividers` | 10 | `select` | 5 |

- `newUiOf`, `fillChanged`, `fillPrefs` and `pressReads` are chains of
  conditions over features. Only drawing has a registry, `SITES` in `render.ts`.
- `FillUi` has 48 fields, 40 of them optional. By the reviewer's sort, 39
  belong to one feature or mode.
- Shared modules name modes again: about 30 reads of a mode's `play` key outside
  the modes' directories, half of them `trace`'s. Nothing holds the rule.
- 85 commits touched `fill/game.ts` from 2026-12-01 to 12-31, and 68
  `fill/play.ts`. How many a feature caused was not counted.

## What Changes

- A feature is one record: its key, what it puts in a new `Ui`, what a change of
  board ends, its preferences, its presses and its drawing site. The shared
  modules run the list.
- What a feature keeps in the `Ui` is in its slot (`slot.ts`).
- `trace`, `shaping` and `pieces`, which draw through the grid's renderer, are
  weighed as features rather than modes.
- A check refuses a shared module that names a mode or a feature.
- `FillRender` is a small core and an optional grid part, so that a mode with
  its own picture stubs nothing (`render/bare.ts`).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/fill/`, `scripts/checks/module-layering.ts` or a source rule, and
`docs/engine-catalog.md`.
