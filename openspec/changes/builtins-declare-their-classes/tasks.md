## Next

Done. Nothing waits on the owner.

## 1. Properties

- [x] 1.1 Re-listed. The two `PURE` lists meant two things; `loopDepth`'s
      `chain`, the walk patterns and `FACTS` encoded properties too.
- [x] 1.2 `Traits`, required of every entry and every unevaluated form; a
      planted entry without `makesFact` failed the typecheck.
- [x] 1.3 The passes read the traits.

## 2. Close

- [x] 2.1 Every compiled module diffs empty against HEAD's (2026-12-19),
      growth warnings included.
- [x] 2.2 `docs/descriptions.md` § "The formula syntax".

## Misclassifications the table showed, fixed here

`least_start` and `greatest_start` read the values and counted as reading no
mark (`reads: "bound"`); `relate` made a fact and was not listed as making
one; `path`, `cut_edges`, `matched`, `run_lengths` and a run's start walked
and cost nothing toward a technique's growth. None changes a module today.
