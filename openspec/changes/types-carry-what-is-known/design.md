## Context

The review was a scan and a reading of its largest clusters, not of every cast.
Each figure is dated 2026-12-31, and a session taking a change re-measures its
own before designing against it (`docs/method.md`).

**How it was counted**, so that it can be again: for each `as` that is not
`as const`, take the type of the expression and of the target from the
checker. Assignable both ways is needless; assignable once `NonNullable` is
taken of the source is a hidden `!`; a cast of a cast to `unknown` is judged
by the innermost expression; the rest narrow. `scripts/checks/cast-ceilings.ts`
now does this, and counts a cast of an `any[]` as narrowing, which this count
did not.

**What the count overstates.** With all 264 needless casts removed in memory,
tests included, the compiler reported 61 errors in 21 files: a cast can steer
inference or stand on an `any[]`.

## The order

1. `needless-casts-go`: it brings the count into the tree, with a ceiling a
   kind that only falls, so that each later change is measured by it. It also
   clears the noise from the files the others edit.
2. `midend-doubles-are-typed`: independent and small, and it makes a new
   member of `Game` cheap to add.
3. `clues-read-by-kind`: the largest cluster.
4. `moves-made-and-read-once`: the same idea for `position`.
5. `notes-mode-in-its-slot`: after 1.
6. `absent-values-fail-by-name`: last, since 3 and 5 remove some of its sites.

## What every change on the route does

- **It re-expresses, and moves nothing.** Saves, game IDs, preference keys,
  wording, drawing and which board a seed deals stay as they are. A snapshot
  that moves is a defect until explained.
- **A type is mended where it is made**, not at the reader: a cast moved into a
  helper that checks nothing is the same cast.
- **It lowers the ceilings** of `needless-casts-go` to what it reached.
- **It runs the app** on a game of each kind it touched.

## Looked at and not filed

- **`FillPlay`, all 69 of whose members are optional.** It would be a union by
  mode. The compiler refuses a description whose keys its mode does not take
  (`mode-keys.ts`), so a bad one cannot reach the engine. The cost left is the
  hidden `!` in a mode reading its own key, which
  `absent-values-fail-by-name` takes on where a mode is built.
- **The registry's `Game<unknown, …>`.** Seventy-nine games of different types
  are held in one list; the contract's method syntax exists for it.
- **`as HTMLInputElement` on an event's target**, and `e as Error` in a
  `catch`: about 40 between them, each local and right.
- **`noUncheckedIndexedAccess`.** Weighed and refused in `tsconfig.json`, with
  its reasons.
