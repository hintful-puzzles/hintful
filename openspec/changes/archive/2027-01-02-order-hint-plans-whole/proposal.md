# Order a hint plan as a whole

## Why

Two faults, one cause. Since `e1829bf79` a plan shows only steps that serve the
answer (`src/engine/hint/serving.ts`), and it gets there by walking the board up
to four times and making its firings again for each trial.

- **The wait grew.** Mean time to plan a dealt board, 2027-01-02, before and
  after that commit, on the owner's computer: Keen 23 to 138 ms, Adjacent 22 to
  134, Kakuro 17 to 103, Solo 31 to 100, Crossing 55 to 129. The worst Crossing
  board went from 405 to 1309 ms, the worst Solo from 249 to 883. A phone is
  several times slower. CI is red for it too: `hint-resume` (165 s in one share)
  and `candidate-reading` (169 s) are over the 120 s a test file is allowed.
- **Plans jump about more.** Steps are chosen one at a time, each continuing the
  last where it can. With the useless steps gone there are fewer to choose from,
  and the walk in proved order ignores continuity. `MAX_AVOIDABLE` was raised
  from 0.1 to 0.15 and `kakuro/populate` excused at 0.19.

The owner asked for the order to be improved, and for something "more holistic"
than choosing one step at a time, without noticeable waiting.

## What Changes

- A plan is found in one walk, then cut to what serves, then **ordered as a
  whole**: the order that leaves its ground least often, of those in which every
  step follows from the ones before it.
- The repeated walks go. What remains is one walk to find the firings and one in
  the chosen order to word them.
- `MAX_AVOIDABLE` goes back to 0.1 and the Kakuro excuse is removed.
- Planning costs about what it did before `e1829bf79`, and CI is green again.

## Impact

Every game whose hint walks a deduction ladder. Players see the same kinds of
step in a steadier order, sooner. No save, ID or control changes.
