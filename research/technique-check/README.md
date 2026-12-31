# The technique checker

A development tool, never part of the app: it checks that a deduction
technique, stated in the formula language of
`openspec/specs/description-formulas`, is sound against a game's rules on small boards, and computes the cut between
two games by checking each game's techniques against the other's rules.
The archived change `compute-the-cut-by-technique-transfer`
says what it was built to test and what it found.

It is run by hand. The gate compiles it (`tsconfig.node.json`), and CI runs
its quick guards, the files named `*.guard.test.ts`
(`research/vitest.guards.config.ts`); a guard beside a report runs whenever
its file does, and the report only when its environment asks. Every run
prints its lines as it goes (`research/progress.ts`). It uses z3 through the
`z3-solver` package, z3's WebAssembly build:

```sh
npx vitest run -c research/technique-check/vitest.config.ts [run]
```

`PAIRS="A1 A2"` runs only those pairs of a run that takes pairs.

| Run | What it does |
| --- | --- |
| `validate` | experiment C's checks again, and a planted defect for each form; fails if any comes out other than expected. Its Range checks on 6x6 run for hours without settling |
| `run_a` | the test's group A pairs the solver decides; writes `results-a.txt` |
| `planning` | the planning pairs, by exhaustive search; writes `results-planning.txt` |
| `symarea` | A11: Symmetry Area's two writings, and Filling, by enumerating every answer |
| `run_c` | the test's group C pairs that need stated ladders; writes `results-c.txt` |
| `planted` | a planted defect in each of group C's ladders, each of which must come out unsound |
| `describe-check` | every technique the app compiles, read from its description and checked against the description's own rules, with a planted defect in each, ten minutes a technique at most; records each verdict, proved or held, in `src/describe/soundness.json` (`docs/descriptions.md` § "Checking a technique sound") and writes `results-describe.txt` |
| `dead-end-check` | every dead-end claim a planning description states, a fixture's included, checked by searching every position of small boards, with a planted defect in each; records each verdict in `src/describe/soundness.json` (`docs/descriptions.md` § "Checking a dead-end claim sound") and writes `results-dead-end.txt`. `GAMES="sixteen twiddle"` narrows it, keeping the other games' verdicts and lines. A game whose description reads what its board deals lists its boards in `boards/<game>.ts`. It uses no z3 |
| `inherit` | with `CANDIDATE=<game>`, which of its family's techniques, or those of the games and libraries `FROM` names, are in the candidate's words and sound under its rules, and which of its rules none reads (`docs/descriptions.md` § "What a candidate inherits"); writes `results-inherit-<game>.txt`. Without it, only the report's two guards run |
| `screen` | with `SCREEN=<game>,...`, how many small boards drawn from a description's rules alone have one answer, drawn and counted by the engine's dealer or by z3 (`screen.test.ts` says which, what a share means and what else it reads), how many of those its family's techniques finish, and what that comes to. A candidate that is no game yet is stated in `candidates/<game>.description.yaml`: its rules, and for the engine to draw it, a `play` with `boards` and a `deal.sample` |

The times in the results tables are those of the tool's first version, in
Python with z3 4.16.

`starbattle-12x12-3.txt` holds two three-star boards the game's generator
dealt (seeds "cut a" and "cut b"), one region map a line, row by row: three
stars fit on no smaller board, and z3 does not settle 12x12 with the regions
as variables.

## How a check works

`pzl.ts` compiles the language's forms to z3 for a polarity, asserted or
denied, so that connectivity and least fixed points can be stated either way
exactly. A technique's bound variables are symbolic inside one query. A
counterexample is read back and judged by a plain evaluation of the game's
rules, written apart from its z3 encoding, so an encoding defect can make a
check undecided but never makes a technique look unsound.
