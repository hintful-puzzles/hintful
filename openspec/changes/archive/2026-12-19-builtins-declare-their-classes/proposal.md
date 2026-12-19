## Why

Route: `ready-the-engine-for-next-games`, step 4.

`one-formula-semantics` (archived 2026-12-18) made one table of built-ins
for arity and code. Each built-in's other properties are still hand-kept
`Set<string>` lists outside it (read 2026-12-19):

- `GEOMETRY` and `TILING_HAS` in `src/describe/compile-geometry.ts`
- `EARLY` and `MARK_READS` in `src/describe/compile-terms.ts`
- `WALKS` in `src/describe/compile-growth.ts`
- a `PURE` in `src/describe/compile-violations.ts` and a different, overlapping
  `PURE` in `src/describe/footprint.ts`

On top of these, about 90 branches across the compiler test a built-in by name
(`fn === "…"`). A new built-in left out of a set compiles and is silently
misclassified: wrong cost growth, a wrong purity verdict in the violation
check, a missing mark-read. Nothing fails. The Slitherlink variant in
`next-games` needs a new built-in for which side of the loop a face is on.

## What Changes

- Each property becomes a typed, required field of the built-in's table entry
  (for example what it reads: marks, the board or nothing; whether it walks;
  its geometry), and the sets are derived from the table.
- The two `PURE` lists become one property, or two named ones if they mean
  different things.
- A name branch that encodes a property reads the field instead; one that is
  the built-in's own code generation stays with its entry.
- Every compiled module is unchanged.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/describe/builtins*.ts`, `compile-geometry.ts`, `compile-terms.ts`,
`compile-growth.ts`, `compile-violations.ts`, `footprint.ts`, and
`docs/descriptions.md` where it says how a built-in is added.
