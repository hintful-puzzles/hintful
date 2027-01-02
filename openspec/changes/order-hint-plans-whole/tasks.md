## Next

Start at 1.1. CI's Gate is red on `main` until 1.3: every test passes, and
`hint-resume` and `candidate-reading` are over their time budget because a plan
costs more to make. Do not raise the budget. Nothing waits on the owner, who
asked for this change and for no noticeable waiting.

## 1. The cost

- [ ] 1.1 A replay that does not start afresh for every trial
- [ ] 1.2 One walk to find, one to word: the repeated free walks go
- [ ] 1.3 `measure/wait.ts.txt` within a quarter of the times before `e1829bf79`, and CI's Gate green

## 2. The order

- [ ] 2.1 Keep what each firing needs as the plan's constraints
- [ ] 2.2 Order the plan as a whole, a plan asked for again going on with it
- [ ] 2.3 `MAX_AVOIDABLE` back to 0.1, and `kakuro/populate` off `OVER_BOUND`

## 3. Verification

- [ ] 3.1 Hint walks compared: every board solved before still is, in no more steps
- [ ] 3.2 Keen, Solo and Crossing looked at in the browser, and the wait felt
- [ ] 3.3 `docs/hints.md` and the specs say how a plan is ordered
