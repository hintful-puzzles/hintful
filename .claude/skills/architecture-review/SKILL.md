---
name: architecture-review
description: A critical, evidence-backed review of the codebase's architecture and maintainability, with reviewers fanned out by area, the whole-tree instruments run first, every headline claim re-checked, and the findings filed as openspec changes on the owner's word. Use when the owner asks for an honest assessment of the code, a health check after a large restructuring, or recommendations before a new phase of work.
---

# Architecture review

A review here is worth what its evidence is worth. The owner reads the
verdict and acts on it, so every claim in it is a number, a path or an
excerpt that you or a reviewer measured, and every headline number was
re-checked by you before it reached the owner. The process below is the
default; scale it to the question (a review of one area drops the fan-out,
a review after a pivot adds an area for the pivot's own goal).

The review itself is read-only. Nothing in the repo changes until the owner
has read the verdict and said what to file.

## 1. Orient (a few tool calls)

- Read `README.md` § "Documentation" and `docs/doctrine.md`: the review
  judges the code against what the project says it is for, not against a
  generic checklist. Note the goals the latest work claims to have met; the
  sharpest finding is usually whether a goal is met in substance or only on
  the letter.
- Take the census yourself from `git ls-files`: non-test and test lines per
  top-level area and per engine subdirectory, the number of games, and
  where the bulk sits. It decides how the fan-out is cut.

## 2. Run the whole-tree instruments yourself

These are cheap and their numbers anchor the reviewers'. Write their output
to the session scratchpad, never the repo.

- **Duplication**: `node_modules/.bin/jscpd` over non-test, non-generated
  `.ts`, JSON reporter. Low textual duplication does not clear the code of
  duplication: two hand-written versions of one idea share no tokens, so
  the reviewers look for that by concept.
- **Import cycles**: madge reports type-only imports as cycles. Run it twice
  through its API, with `detectiveOptions.ts.skipTypeImports` off and on;
  only the second count is a runtime cycle. Take fan-in hubs and cross-area
  edges (engine → app, a low layer → a high one) from the same graph.
- **Complexity**: the lint cap in `biome.json` hides everything under it.
  Measure the distribution with a scratch Biome config that sets
  `noExcessiveCognitiveComplexity` low (25). Put that config in a
  directory of its own with no `vcs` or `files` keys (Biome resolves both
  relative to the config and fails without a git ignore file there), and
  pass the tracked file list (`git ls-files 'src/*.ts' | grep -v test`).
  Report the counts above 25, 50, 100, and any cluster under the cap: a
  cluster at the cap means the cap is what holds them.
- **Lint and dead code**: `npx biome lint .`, `npm run dead-exports`,
  suppression counts by rule. Read the cap's history with
  `git log -L` on its line.
- **Capability fan-in** (the engine's "a game is its description" goal):
  a static import graph cannot answer it, since each family factory imports
  every module. Measure at run time instead, with V8 precise coverage per
  game while a scratch test deals, redraws, presses, hints and solves, and
  count the games that execute each module. Once `capability-fan-in` has
  landed, use its script.

## 3. Fan out reviewers by area

Five areas fit this tree: the capability layer, the description language
and compiler, the engine core, the app shell, and tests with tooling and
process. Re-cut them by the census. Start all of them in one message, in
the background, as `general-purpose` agents, and keep the instruments of
step 2 for yourself, since the reviewers would only duplicate them.

Each brief carries:

- **Read-only, scratchpad only**: no edit, no commit, no full test suite,
  no gate, no dev server.
- What the area is, its size, and the guide sections that bind it.
- Five or so pointed questions, each one that a number can answer, and the
  doctrine claim it tests. Ask for counts, not adjectives.
- "Be concrete and skeptical; do not praise to be polite."
- A cap of about 900 words, findings ranked by impact on maintainability,
  each with evidence and a concrete recommendation.

## 4. Re-check before you report

A reviewer's claim is model output. Before a claim reaches the owner,
re-run the one or two commands behind each headline number and each bug.
On the first run of this process, one reviewer reported a single comment
in a generated file that had 95, and the crash another reported only
counted once it was reproduced. A bug is reported as reproduced or as read
from code, never in between.

## 5. Write the verdict

In the reply, not a document, unless the owner names other readers:

1. **Verdict**: two or three sentences on where the health is and where the
   cost is.
2. **What is in good shape**: measured, short. It tells the owner what not
   to spend on.
3. **The main problems, by impact**: each with its evidence and a
   recommendation.
4. **Bugs found on the way**: reproduced or read, said which.
5. **Cheap wins**.
6. **A suggested order**, marking which items change how the project's own
   rules work: those are the owner's to decide, so ask about them by name.

## 6. File, on the owner's word

When the owner says to file the findings:

- One route change (`skip_specs: true`) that orders the rest and holds the
  rules every one of them follows, and one change per coherent unit of
  work (`docs/work-management.md`). A finding with identical reasoning in
  several places is one change, never one change for each place.
- A ratchet (a lint cap, a budget) is owned by one change, and the route
  rule makes every other change tighten it in the same commit it earns it.
- Forks write the changes in parallel well, since they inherit the
  evidence: give each four or so changes in disjoint directories, the
  route's id, and the checks to run (`openspec validate --strict`,
  `spelling`, `tasks-next`, `brief-size`, `spec-form`,
  `change-citations`). You write the route, and any decision the owner made
  goes into the guide it binds, in the same commit.
- An item the owner left open is a draft (no `tasks.md`) that says it is
  open on purpose and what it waits for.
