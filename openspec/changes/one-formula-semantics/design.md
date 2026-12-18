## Context

This change belongs to the route `clean-after-the-restructuring`. Two other
changes of the route touch the same code:

- `ratchet-cognitive-complexity` leaves `compile-expr.ts` `call()`
  (complexity 128) and its `walk` closure (line 754, complexity 129) to
  this change. When the table replaces them, this change lowers the
  ceiling in the same commit.
- `descriptions-in-typescript` follows this change. It adds positions to
  `CompileError`, and the table's arity and sort errors are raised through
  it.

The z3 checker runs by hand and takes minutes to hours. CI runs only its
`*.guard.test.ts` files (`research/vitest.guards.config.ts`).

## Goals / Non-Goals

**Goals:**

- A built-in is defined once, with all its readings in one place.
- A disagreement between readings fails a check that the gate runs.
- The language's meaning is normative in `openspec/specs/`.

**Non-Goals:**

- Moving the z3 checker out of `research/`. It needs `z3-solver` and runs
  for hours. Its translation of each built-in moves into the table, as a
  function from argument terms to a z3 term, and the table's z3 column is
  typed against an interface that `research/` implements. So `src/` gains
  no dependency on `z3-solver`.
- Changing the syntax. `descriptions-in-typescript`, which follows this
  change on the route (owner, 2026-12-15), writes descriptions with
  builders, and adds each built-in's builder to this table as a fourth
  column.

## Decisions

**The table is keyed on the tree, not the text.** Each entry reads `Expr`
nodes and never a formula string, so it outlives the parser. `sig` checks
the tree itself. The builders' types will guard what an author writes, but
a tree read as data, or made with a cast, reaches only `sig`, so it stays a
runtime check after `descriptions-in-typescript`. That also keeps open
`vision-authoring-platform`, where a game arrives as data.

**Two readings, not three** (2026-12-18). The plan was a third: the
evaluator `evaluate.ts`, an interpreter. Measured: of the descriptions with
techniques, more than half use a form it does not read (`through`, fills,
`with place`, the tilings), and nothing but the dead-end checker's size
terms still ran it, so completing it would have been writing a second
compiler to hold the first to. The checker already reads nearly every form,
and on a board whose unknowns are constants its terms fold to constants: a
throwaway probe on 2026-12-18, every unknown of a symbolically dealt board
replaced by a random constant, evaluated 679 of 681 techniques to 14,817
plain booleans and no z3 term in three seconds (the two others failed on
the nonsense the random board held). So the second reading is the checker,
run on a concrete board. That also compares the two readings that matter,
the one a technique is proved under and the one the game runs, directly.
`evaluate.ts`, `space.ts` and the pilot interpreter's loader are deleted.

**The table's shape.**

```ts
interface Builtin {
  readonly sig: (args: readonly Sort[]) => Sort;  // throws CompileError
  readonly code: (args: readonly Compiled[], env: Env) => string;
  readonly z3?: (args: readonly Z3Term[], ctx: Z3Context) => Z3Term;
}
```

`z3` is optional only where the checker refuses the built-in today
(planning reads, for instance). The table lists those built-ins, and
`describe-check.ts` refuses them by reading that list, not by a missing
`case`.

Forms that are not calls stay in the compiler's tree walk: binders,
quantifiers, comprehensions and `with place`. They are few and structural.
The 57 names in `call()` and the operators move into the table.

**The differential check.**

- For every description, on dealt boards (`engine/testing/dealt.ts`) with
  the partial marks of the hint walk, each compiled technique's facts are
  compared with the facts of the checker's bindings on a board holding the
  same clues, answer and marks as constants; and each rule's `violations`
  with the checker's truth.
- The work new to it is turning a compiled board's clues, partitions and
  marks into the checker's `Board`. A value the checker's term does not fold
  to a constant fails the check by name, and is not skipped.
- It is a research guard, run by CI and by `npm run test:research-guards`:
  it needs the checker, which the gate's vitest does not include. Whether it
  fits the commit hook too is decided on its measured time.

**Cost.** The compiled code is fast, and the checker is slow, so the
check caps positions per description, sized to its test budget. The cap is reported with the count
of positions looked at (AGENTS.md "Count what a check looked at").

**The spec.** `description-formulas` states the forms and their meanings:
precedence, short-circuiting, the sorts, `none`, the meaning of `/` and
`mod`, and each library function's meaning in a sentence. Under
`openspec/config.yaml`'s rules, that is one requirement per form or group
of functions, each under 500 characters. `docs/descriptions.md` keeps the
table a writer reads and cites the spec for meaning. `language.md` stays
in the archive as history.

## Risks / Trade-offs

- **The check may find a real disagreement.** That is its purpose. Each
  finding is fixed in the reading that departs from the spec. If the
  compiled reading moves, the technique's soundness verdict is run again
  (`npm run describe` names it as due).
- **The table is a large mechanical move.** Built-ins move a family at a
  time (counting, geometry, reach, sequences), each family green, with the
  compiled samples' diff empty after every family. An empty diff shows the
  generated code did not change.
