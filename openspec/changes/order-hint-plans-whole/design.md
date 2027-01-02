# Design

Measured 2027-01-02 on `e1829bf79`. The scripts are in `measure/`, as
`.ts.txt` so that no check reads them as source: copy one to the session's
scratchpad as `.ts` and run it by `npm run scratch`. `cost.ts` and `order.ts`
need `measure/instrument.patch` applied in a scratch worktree. They go when the change is archived.

## Where the time goes

Milliseconds a plan, by `cost.ts`:

| Game | Walks | First walk | Walking again | Replaying | Firings taken | Kept |
| --- | --- | --- | --- | --- | --- | --- |
| Keen | 3.0 | 29 | 63 | 64 | 60 | 50 |
| Kakuro | 3.4 | 14 | 32 | 47 | 49 | 37 |
| Adjacent | 1.9 | 23 | 27 | 75 | 54 | 40 |
| Towers | 2.2 | 16 | 17 | 35 | 34 | 29 |
| Solo | 1.7 | 31 | 43 | 22 | 54 | 52 |
| Loopy | 2.4 | 53 | 67 | 63 | 354 | 71 |

The first walk is a fifth to a third of it. A trial builds its marks afresh and
makes every accepted firing again, so replaying grows with the square of the
plan.

## What a whole-plan order is worth

Jumps per 100 steps over a finished plan's own steps, by `order.ts`, a jump
being a step that reads nothing the one before it wrote. `i` stays before `j`
where `j` reads what `i` wrote. "Greedy" takes the first step that continues;
"whole" is a beam of 40 over the orders.

| Game | Now | Greedy | Whole |
| --- | --- | --- | --- |
| Towers | 25.4 | 22.8 | 15.5 |
| Unequal | 30.5 | 26.0 | 21.7 |
| Keen | 40.3 | 33.8 | 29.6 |
| Solo | 16.2 | 15.1 | 12.5 |
| Salad | 35.1 | 32.9 | 27.5 |
| Kakuro, notes filled in | 17.0 | 14.7 | 13.8 |
| Undead | 41.1 | 38.9 | 37.8 |

Every one of the twelve cases measured improved, by 8% to 39%. The search took 1
to 3 ms a board. So looking at the whole plan is worth far more than a better
single choice, and its cost is not felt.

These are the instrument's own dependences, read off what steps show, which
`serving.ts` found to understate what a step needs. They say what is to be won,
and are not what the planner may order by.

## The shape proposed

1. **Walk once**, freely, as today's first walk.
2. **Find what serves and what needs what**, in the same pass: for each firing
   that builds, the notes it cannot be made without. Today's replay finds this
   and throws the needs away. Keep them as the plan's order constraints.
3. **Order** the firings that serve by a beam search over those constraints.
   Leaving the last step's ground costs most, then leaving the last three's,
   then taking a dearer rung before a cheaper one. Ties keep the walk's order,
   so a plan does not depend on chance. A step of a harder tier is never put
   before an easier one that could be taken then, as the spec has it now.
4. **Walk once more in that order** to word each step from the board it is shown
   on. A firing not offered there ends the plan, as it does today.

## To settle first

- **A cheaper replay.** Candidates: keep marks at checkpoints along the accepted
  firings in place of starting afresh; try the whole set the premises lead back
  to in one pass and look closer only where it fails.
- **A plan asked for again.** "A recomputed plan continues the plan it replaces"
  (engine-hints): an order searched for afresh from the board a step leaves must
  go on with the rest of it. Ordering by need and ground alone, with no history,
  may not. `hint-resume` measures it; look there before building the search.
- **A shorter plan.** The pencil games plan to the last square though a player
  sees one step. Stopping after some number of steps that build bounds the wait
  on a large board, at the cost of a seam where the next plan starts.
