## Context

This change belongs to the route `clean-after-the-restructuring`, and two
other changes of the route touch the same code:

- `ratchet-cognitive-complexity` splits `describe/compile.ts`
  `compileGame` (about 556 lines) into named passes. The provenance
  comments are emitted from those same passes, so whichever change lands
  second follows the first's pass names.
- `one-formula-semantics` replaces `compile-expr.ts` `call()` with a table
  of built-ins. A formula error's column comes from the parser (`expr.ts`),
  which neither change alters, so the two are independent.

## Goals / Non-Goals

**Goals:**

- From any failure, compile error or runtime stack, a developer reaches the
  YAML line in one step.
- One `npm run describe` reports every description's errors.
- The compiler's view of a description is printable.

**Non-Goals:**

- Readable generated code throughout. Temporaries stay counters. Their
  names carry no meaning that a comment beside the block does not give
  better, and renaming them would churn every snapshot for little gain.
- A source map from generated TypeScript to YAML. A comment with
  `file:line` is enough for a breakpoint and a stack trace, and costs no
  tooling.

## Decisions

**Paths, not line numbers, travel through the compiler.** The compiler
works on the parsed object, after the loader's rewrites, and a rewritten
node has no line of its own. So each error carries the JSON path of the
node it is about, such as `techniques/3/for`. The describe script resolves
that path against the original document's ranges at the end. A node the
loader moved (`withBreaks` moves a break into `define`) keeps the path of
its source. The rewrite records it in a side map from new path to source
path, and the resolver follows it.

**Gathering errors.** The four loader rewrites and compilation run per
file. Within a file, `compileGame` compiles each technique inside a
`try`, gathers each `CompileError` with its path, and goes on to the next.
An error of any other class still propagates, since it is a compiler bug
and not a description's (AGENTS.md: let an unrecoverable error propagate).
A file with errors writes no module, and the old module is removed, so a
stale module is never imported. The dev server prints the same list.

**The comment's form.** A `/* path.description.yaml:212 techniques.forced:
<formula as written> */` line goes before each block. It is truncated to
one line of at most 160 characters, with an ellipsis. Only the head comment
of a technique gets the full formula, as a JSDoc.

**`--expanded`.** This is the loader's output through `YAML.stringify`,
with the original key order. It is a read-only command and writes nothing
to `src/generated/`.

## Risks / Trade-offs

- **The path map from the rewrites is the delicate part.** A rewrite that
  forgets to record a move reports the error at the rewritten path, which
  resolves to nothing. The resolver then says "(no line: rewritten by
  withX)", never a wrong line. A test plants an error in a kind-placed
  technique and checks that the line points at the placement.
- **Gathering can cascade.** One broken `define` can make every technique
  that reads it fail. The report groups errors by file and prints the
  first error of a file in full and the rest as one line each.
