## Next

Start at task 1.1: the table of built-ins (`src/describe/builtins.ts`) is in,
and gains the builders (design.md § "A built-in is declared once"). Re-measure
the proposal's figures first; they are dated 2026-12-15. Open question for the
owner, at task 2.4: the surface, shown on Mines and Loopy.

## 1. Trees into the compiler

- [ ] 1.1 Re-measure the proposal's figures.
- [ ] 1.2 The compiler takes `Expr` trees where it took formula strings,
      and the loader parses. Compiled samples' diff empty.

## 2. The language module

- [ ] 2.1 `src/language/` as a leaf, and its `module-layering.ts` rules.
- [ ] 2.2 The tree's types, and the builders from the built-in table. Then
      `game()`, `define()`, `say`, and the kinds as library functions.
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
