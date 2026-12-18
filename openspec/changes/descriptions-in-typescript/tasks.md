## Next

Continue at 3.1. The owner saw Mines and Loopy (2026-12-18): convert the
rest, improving what reads badly and keeping every file consistent, so a
surface change goes in the builders or the converter, never one file by hand.

- `scripts/convert-descriptions.ts` converts what Mines and Loopy use and
  throws on the rest (a `restMove`, an aggregate with its own `where`); it
  names a definition parameter's sort in `PARAMS` and `OVERRIDES`, which the
  typecheck checks.
- Open to improve: files run about 1.5 times their YAML's lines, much of it a
  formula repeated between a kind's `marks`, `terms` and `when`; and `when`
  inside `say` inside `when` reads worse than `{if …: … | …}`. The compiled
  modules must stay byte-identical.
- After converting, run the whole suite: CI runs tests the hooks skip.
- `withBreaks`, `withGivens` and `library()` (3.1) still need builders.
- 3.3 removes `load.ts`'s walks and the schema beside
  `language/description.ts`; what only the schema refuses (`if`,
  `dependentRequired`, `pattern`, bounds) moves to the compiler.
- Module data that may hold a clause is written by `moduleJson`.

## 1. Trees into the compiler

- [x] 1.1 Re-measure the proposal's figures.
- [x] 1.2 The compiler takes `Expr` trees where it took formula strings,
      and the loader parses. Compiled samples' diff empty.
- [x] 1.3 The compiler takes narration trees (`language/narration.ts`) and
      prints them into the modules: six differ, in a slot's spacing.

## 2. The language module

- [x] 2.1 `src/language/` as a leaf, and its `module-layering.ts` rules; the
      formulas' types are in `language/formula.ts`.
- [x] 2.2 The types, the builders, `game()`, `define()`, `say`, and the kinds
      Mines and Loopy place. The other kinds convert with their first game.
- [x] 2.3 The converter and the equality guard; Mines and Loopy converted.
      Typecheck, 2026-12-18: the two add 33k instantiations to 985k; 26 more
      copies of them take check time from 2.4 s to 2.8 s.
- [x] 2.4 Show the owner Mines and Loopy, and wait for their word.

## 3. The conversion

- [ ] 3.1 The Latin library, the fixtures and the skeletons.
- [ ] 3.2 The games, a family at a time, each green under the guard.
- [ ] 3.3 Delete the YAML, the schema, the generated types, the loader and
      the converter and its tests. Point `scripts/describe.ts`, the dev server
      plugin and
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
