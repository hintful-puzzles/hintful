## Next

Continue task 2.2 (its list is what is left). The owner's question is at task
2.4: the surface, shown on Mines and Loopy. What the later tasks act on:

- The first description to import a builder retires its `KEPT_FOR_TESTS` entry.
- `library()` for a `Library` comes with the Latin library (3.1).
- `phrases` become consts or functions of terms, spliced into a `say`; the
  equality guard drops the YAML tree's `phrases` key. `withBreaks` and
  `withGivens` still need their builders.
- `load.ts`'s two walks and its walk of the schema go with them in 3.3.
- Module data that may hold a clause is written by `moduleJson`; `isTree`
  tells a tree from a map of them. 4.2 gives a compiler error a position.
- The converter: `min`, `max`, `sum` and `prod` with no `of` take a lambda
  that gives its member back; a filling is `g.of(x)`, `v` takes its sort.
- `language/description.ts` is kept beside the schema by hand until 3.3,
  which moves what only the schema refuses (`if`, `dependentRequired`,
  `pattern`, bounds) to the compiler.

## 1. Trees into the compiler

- [x] 1.1 Re-measure the proposal's figures.
- [x] 1.2 The compiler takes `Expr` trees where it took formula strings,
      and the loader parses. Compiled samples' diff empty.
- [x] 1.3 The compiler takes narration trees (`language/narration.ts`) and
      prints them into the modules: six differ, in a slot's spacing.

## 2. The language module

- [x] 2.1 `src/language/` as a leaf, and its `module-layering.ts` rules; the
      formulas' types are in `language/formula.ts`.
- [ ] 2.2 The tree's types, and the builders from the built-in table
      (`builtins.ts`, design.md § "A built-in is declared once"). Then
      `game()`, `define()`, `say`, and the kinds as library functions.
      Done: the operators, sets, quantifiers and binder groups
      (`language/term.ts`), the other aggregates, `fill`, `with` and the
      built-ins (`language/builtins.ts`), and the description's types
      (`language/description.ts`), the declared names and `game()`
      (`language/game.ts`) and `say` (`language/say.ts`). Left: the kinds,
      first those Mines and Loopy place (`count.both`, `count.compare`,
      `count.met`, `count.exact`, `loop.early`, `loop.closed`), with a
      description's `kindWords`, each expanded tree equal to `expandKind`'s,
      its `plant` and `fromKind` included.
- [ ] 2.3 The converter and the equality guard (equal tree, byte-identical
      module). Convert Mines and Loopy, and measure `npm run typecheck`
      before and after.
- [ ] 2.4 Show the owner Mines and Loopy in the new surface, and wait for
      their word before task 3.

## 3. The conversion

- [ ] 3.1 The Latin library, the fixtures and the skeletons.
- [ ] 3.2 The games, a family at a time, each green under the guard.
- [ ] 3.3 Delete the YAML, the schema, the generated types, the loader and
      the converter. Point `scripts/describe.ts`, the dev server plugin and
      `research/` at the modules. Lower the complexity ceiling.

## 4. Declarative, debuggable, plain data

- [ ] 4.1 The lint. Plant every forbidden form and see each fail. Measure
      what it costs the gate.
- [ ] 4.2 Call sites, `errors.ts`, and gathered errors at `file:line:col`.
      Plant two errors in two descriptions, one in a kind's placement, and
      see all of them reported at the right lines.
- [ ] 4.3 The printer, provenance comments and `--expanded`. Rewrite the
      compiled samples and read their diff. The parser goes if nothing
      reads the notation.
- [ ] 4.4 The plain-data properties: the `language` version, the JSON round
      trip, no Node-only imports, one escaping function (plant `*/`, a
      backtick and `${` in a name).

## 5. The record

- [ ] 5.1 Rewrite `docs/descriptions.md` by its sections. Update
      `new-game.md`, `help-pages.md` and the other guides that name a
      description file, and add the tree-is-the-language decision to
      `doctrine.md`.
- [ ] 5.2 Re-point the game specs and `help-pages` that name
      `<id>.description.yaml`. Credit Ludii's class grammar in `CREDITS.md`
      and About.
- [ ] 5.3 Archive.
