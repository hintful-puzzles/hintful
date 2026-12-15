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

**The table's shape.**

```ts
interface Builtin {
  readonly sig: (args: readonly Sort[]) => Sort;  // throws CompileError
  readonly code: (args: readonly Compiled[], env: Env) => string;
  readonly evaluate: (args: readonly Value[], board: Board) => Value;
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

- It runs over the dealt-board cache (`engine/testing/dealt.ts`) for every
  description. It takes partial positions from the hint walk's
  intermediate marks.
- On each position, every technique's compiled firing is compared with
  the evaluator's result on the same marks: the same firings, the same
  conclusions.
- Every rule's `violations` is compared with the evaluator's truth value.

The z3 leg runs only in the research guard config. It holds one small
board per built-in: the z3 term's value under the board's model must equal
the evaluator's. That keeps the gate free of z3 and still ties the three
readings together, through the evaluator.

**Cost.** The compiled code is fast, and the interpreter is slow, so the
check caps positions per description, sized so the whole check stays
inside the commit hook's test budget. The cap is reported with the count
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
