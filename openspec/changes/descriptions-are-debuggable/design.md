## Context

The loader parses every formula and sentence into a tree before the compiler
sees it (`treesOf` in `describe/load.ts`), so the compiler has no string to
take a position from.

## Goals / Non-Goals

**Goals:**

- From any failure, compile error or runtime stack, a developer reaches the
  YAML line in one step.
- One `npm run describe` reports every description's errors.
- The compiler's view of a description is printable.

**Non-Goals:**

- A second source syntax. One source, and no converter kept in both
  directions (§ "Decisions").
- Readable generated code throughout, or a source map. A comment with
  `file:line` is enough for a breakpoint and a stack trace.
- Go-to-definition and rename inside a description, the one thing TypeScript
  would have given.

## Decisions

**YAML is the source (owner, 2026-12-18).** It reads and writes better than
the builder calls did, and loading it runs none of its author's code.

**Paths, not line numbers, travel through the compiler.** The loader parses
with `parseDocument` and keeps a map from each node's path to its range. Each
error carries the JSON path of the node it is about, such as
`techniques/3/for`, and the describe script resolves it at the end. A node a
rewrite moved (`withBreaks` moves a break into `define`) keeps the path of its
source, in a side map from new path to old.

**A name is said with what it is.** A size, a definition and a clue kind may
share a name, a step's term may shadow a definition, and a layer of the
position may take a built-in's name. An error naming one says which.

**Gathering errors.** Each file is loaded and compiled alone, and each
technique inside a `try` that gathers a `CompileError` with its path. An error
of any other class propagates, being the compiler's bug. A file with errors
writes no module, and its old one is removed.

**The comment's form.** One line of at most 160 characters,
`path.description.yaml:212 techniques.forced: <formula as written>`. The
text is the description's, so it goes through one escaping function: a `*/`
in it would end the comment.

**`--expanded`** is the loader's output through `YAML.stringify`, in the
original key order. It writes nothing to `src/generated/`.

## Risks / Trade-offs

- **The path map through the rewrites is the delicate part.** A rewrite that
  records no move leaves a path that resolves to nothing. The resolver then
  says so and names no line, never a wrong one. A test plants an error in a
  technique placed as a kind of rule.
- **Gathering can cascade.** One broken definition fails every technique that
  reads it. The report groups by file, prints a file's first error in full and
  the rest a line each.
