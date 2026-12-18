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

**A node is blamed, and its line worked out when asked.** The loader parses
with `parseDocument` and registers each node it hands on, by identity, with
its path (`describe/errors.ts`), so no line passes through the compiler. An
error is blamed on the innermost registered node being compiled, which covers
the compiler's hundreds of throw sites with a few `blaming` calls. A moved or
added node needs no side map: `writtenPath` reads the written document to say
where `define/x` or a placement's field came from.

**A comment is a line comment**, so no text of a description can end it, and
it is written as a marker while compiling and filled in at the end, because
the compiler reads its own output for names. An inlined definition has no
block, so it is named in the comment of each block that reads it.

**`CompileError` is re-exported by `compile-sorts.ts`**, where the compiler's
parts already import it from.

**A name is said with what it is.** A size, a definition and a clue kind may
share a name, a step's term may shadow a definition, and a layer of the
position may take a built-in's name. An error naming one says which.

**Gathering errors.** Each file is loaded and compiled alone, and each
technique inside a `try` that gathers a `CompileError` with its path. An error
of any other class propagates, being the compiler's bug. A file with errors
writes no module, and its old one is removed.

**The comment's form.** One line a formula, at most 160 characters,
`path.description.yaml:212 techniques.forced.for: <formula>`, its spaces and
line breaks collapsed.

**`--expanded`** is the loader's output through `YAML.stringify`, in the
original key order. It writes nothing to `src/generated/`.

## Risks / Trade-offs

- **A rewrite that copies a parsed formula loses its registration**, and the
  error then names the file alone, never a wrong line. A test plants an error
  in a technique placed as a kind of rule.
- **Gathering can cascade.** One broken definition fails every technique that
  reads it. The report groups by file, prints a file's first error in full and
  the rest a line each.
