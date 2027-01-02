## 1. The cost

- [x] 1.1 A replay that does not start afresh for every trial
- [x] 1.2 One walk to find, one to word: the repeated free walks go
- [x] 1.3 Planning costs what it did before `e1829bf79`, and the two test files over their budget are under it

  2027-01-02, old and new timed at once over 81 games: the mean is level (60 ms
  each on a loaded machine), and every game the proposal names is at or under its
  old time but Keen, within a fifth of it. Not every game alone is within a quarter: a
  game whose ladder is asked again for each step (Pattern, Tents, Boats) takes
  two to four times as long, which is 10 to 30 ms on a quiet machine. In
  Chrome a press shows its words in 40 to 80 ms.

## 2. The order

- [x] 2.1 Keep what each firing needs as the plan's constraints
- [x] 2.2 Order the plan as a whole

  A plan asked for again after its first step goes on with its second on 77% of
  boards, against 82% before. A hint followed keeps its plan, so this is met
  only after the player has gone their own way.
- [x] 2.3 `MAX_AVOIDABLE` back to 0.1, and `kakuro/populate` off `OVER_BOUND`

  The instrument missed a strike written as the notes it leaves, and called some
  forced jumps avoidable; it reads them now.

## 3. Verification

- [x] 3.1 Hint walks compared: 648 boards, none solved before is not now, in 6% fewer steps than before `e1829bf79` and half a percent more than after it
- [x] 3.2 Keen, Solo and Crossing looked at in the browser, and the wait felt
- [x] 3.3 `docs/hints.md` and the specs say how a plan is ordered
