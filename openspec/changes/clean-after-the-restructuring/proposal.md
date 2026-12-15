## Why

The restructuring that made every game a description is done
(`describe-the-whole-catalog`, archived 2026-12-15). Before the next round
of games, the owner asked for a critical review of the codebase and then
for its findings to be filed as changes, the complexity ratchet included
(owner, 2026-12-15).

The review (2026-12-15, five area reviewers plus whole-tree instruments,
headline numbers re-checked) found the code healthy where it is usually
weak: 0.9% textual duplication, no runtime import cycles, no engine import
of the app, a clean lint. The cost sits in four places:

- **Half the capability layer runs for one game.** 162 of 333 modules in
  `src/engine/fill/` and `src/engine/position/` (37k lines) ran for exactly
  one game under a runtime coverage driver; 215 of the schema's 626 keys
  are used by one description.
- **Objects that grow a field per capability**: `FillUi` (60 optional
  fields), `FillPlay` (69 options), the `Game` contract (about 49 members),
  `midend.ts` (2,920 lines).
- **Very large functions under a lenient cap**: `maxAllowedComplexity` is
  130 (Biome's default is 15), about 380 functions score over 25, and a
  cluster sits at 125 to 130.
- **Descriptions are hard to debug**: 23k lines of YAML compile to 243k
  lines of TypeScript with no provenance, errors carry no file position, and
  the formula language is implemented three times.

Two bugs came up on the way: a redraw crash on Word Trail's default board
(reproduced) and an autosave lost when the page closes within its 250 ms
debounce (read from the code).

## What Changes

- **The route** (design.md): the changes below, the order they go in, and
  the rules every one of them follows. Unlike the migration's route, all of
  them are filed now, on the owner's word, so each re-measures its own
  evidence when a session takes it up.
- **The ratchet**: `ratchet-cognitive-complexity` owns the cap and its
  schedule; every other change lowers the cap in the commit that earns it.
- **The process layer** (`process-layer-weight`) is filed as a draft and
  left open on purpose: the owner will discuss it once the rest is clean.

## Capabilities

### New Capabilities

(none: each change on the route carries its own deltas)

### Modified Capabilities

(none)

## Impact

`openspec/changes/` only. Over the route: `src/engine/`, `src/describe/`,
the app shell, `scripts/`, the tests and `biome.json`. Nothing a player
holds changes without the owner's ask.
