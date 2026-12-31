## What must not move

Every params string, game ID, menu entry and its title, Custom dialog field and
refusal reads as it does today. The old-ID, params and preset-menu guards hold
that; take the menus of all games as text before the first edit, and compare.

The order of refusals decides which message a player sees first, so where the
families differ, each keeps its order unless making them alike is plainly
better. A message a player would see change is named in the commit.

## Where to stop

The part to share is what both assemble. If a shared function needs to ask
which family called it, that part goes back to the families.

## What each side did that the other did not (read 2026-12-31)

| | Fill | Position | Now |
| --- | --- | --- | --- |
| A board's tiers | a list beside `boards`, matched by size | on the board, matched by full ID | on the board, by full ID |
| `boardSkips`, `variants`, `more` | yes | no | both |
| A board's own name | `boardNames` | lists by name, `(unnamed)` | `boardNames` |
| The default's tier | `defaultTier`, else the first offered | `d` and a letter in the board's name, else the lowest | `defaultTier`, else the first offered |
| A variation's letter in `boards` | refused | read | read |
| Bounds, a tier's bounds | one record | three keys of `play` | one record |
| Bounds on a dealt board (`dealt`) | refused | yes | both |
| A setting a board's name leaves out | the preset's of that size | the setting's default | each its own |
| Order of the params string | settings, tier, settings after it | settings, tier last, in any order | each its own |
| Refusals before the bounds | outline, sample, no such board | tiling, the deal's room | each its own |
| Refusals after them | a tier unreached, a step | none | fill's |

Settings, then the shape, then the bounds, then the tier's bounds was already
the order in both, so no refusal moved.

The reference was each game's menu (titles, labels, IDs, params), default,
Custom fields, IDs decoded and boards turned, and the refusals of 177,394
boards, 55,023 of them refused: 182,471 lines over 79 games, the same before
and after.
