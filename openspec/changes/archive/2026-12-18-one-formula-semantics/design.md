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

- A built-in is named once, and no reading of it can be left out.
- A disagreement between readings fails a check that the gate runs.
- The language's meaning is normative in `openspec/specs/`.

**Non-Goals:**

- Moving the z3 checker out of `research/`. It needs `z3-solver` and runs
  for hours.
- Changing the syntax. `descriptions-in-typescript`, which follows this
  change on the route (owner, 2026-12-15), writes descriptions with
  builders, one for each `BuiltinName`.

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
  readonly arity: number | readonly number[];
  readonly when?: (env: Env) => boolean;          // else the name is free
  readonly compile: (args: readonly Val[], call: Call) => Val;
}
```

The entry checks its sorts and writes its code in one function, since the
code already depends on the sorts.

**The checker's readings stay in the checker** (2026-12-18). The plan was a
`z3` column in the table, typed against a host interface that `research/`
implements. With 15 built-ins moved, that interface already re-declared about
twenty of the checker's own primitives, and the rest need its walks, beams
and pairing. Instead `describe-check.ts` switches over `BuiltinName`,
exhaustively: a built-in with no case does not typecheck, which was the
point of the column, and `src/` knows nothing of z3. A built-in the checker
refuses is a case that throws. The readings are held to each other by the
differential check, not by sitting side by side. The first such switch found
`on_grid` unread.

Forms that are not calls stay in the compiler's tree walk: binders,
quantifiers, comprehensions and `with place`. They are few and structural.
So do the calls that read their arguments unevaluated (`clue`, `latin`,
a bent sightline) and the names a description declares.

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

**What the check found (2026-12-18).** No technique's or rule's two readings
differ. What it did find, the checker refusing forms only a concrete board
reaches, is fixed in `describe-check.ts`: an empty set of elements read as a
set of numbers, a set literal of fixed numbers past the board's largest
value, `latin` on fixed answers; `through` now stops at its fixed point.

- Positions are of two kinds: along the board's own ladder, and made from its
  answer (cells placed, other values struck, edge marks and pairs likewise),
  with footprint skipping and the placing and striking runs off.
- A binding is named by its `in` and `fill` binders: the code may hold a
  `let` in another form (a wide domain's candidates are the cell).
- Fill boards only. A planning game states no technique and the checker reads
  none of its rules; `wordguess`'s word-list rule is refused by the checker,
  which the run holds it to.
- The run takes about three minutes (2026-12-18, 66,358 bindings, 322 of 361
  techniques firing), so it is CI's and not the commit hook's.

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
