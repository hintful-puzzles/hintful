## Why

The owner asked (2026-12-31) for a sequence of changes from a review of where
the types say less than the code knows, begun by `capabilities-own-their-code`
6.1, which took three casts out of the midend by asking the builders.

Measured 2026-12-31 with the compiler, over `src/` without `src/generated/`.
"Production" leaves out `*.test.ts`, `src/guards/` and `src/engine/testing/`.
There is no `any` in production. The knowledge is lost in casts instead:

| A cast in production that | Count | Means |
| --- | --- | --- |
| claims what the compiler has already | 151 | noise; about a quarter of them turn out to be needed |
| only takes off `null` or `undefined` | 269 | a `!` no lint sees |
| narrows to a type it was not given | 417 | the reader knows the kind, the type does not |
| goes through `unknown` to an unrelated type | 83 | nothing is checked |

Two causes stand out. In `src/engine/fill/`, every key of `Clues` gives a union
of five shapes. In `src/engine/position/`, a move's binders are read and built
by a name held in a variable.

## What Changes

- **The route** (design.md): six changes, their order, and what each does.
- `needless-casts-go`, `midend-doubles-are-typed`, `clues-read-by-kind`,
  `moves-made-and-read-once`, `notes-mode-in-its-slot`,
  `absent-values-fail-by-name`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`openspec/changes/`. Over the route: `src/engine/`, `src/guards/`, a gate check
and `docs/engine-catalog.md`. Nothing a player holds or sees changes.
