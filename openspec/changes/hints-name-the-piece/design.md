## Decisions

- **Applying the step pencils the letter**, and does not only say it (the owner's
  word, 2027-01-02). The cross stays for a region with no letter, where the player
  has no other mark.
- **The techniques stay on the edges; the step is turned into letters by the
  engine.** The shaping mode says what an edge opened in a lettered region gives:
  that letter on each blank square now joined to it. It follows from the edges, so
  it needs no claim of the description's and no soundness check of its own.
- **A letter carries over the player's crosses.** `lettered` (`shaping/state.ts`)
  reads only the letters themselves. A square crossed to an L would otherwise stay
  blank, and an L penciled beside it would not join it.
- **A step with no square left to letter is no step.** Two regions of one letter
  that touch (`grownTogether`) are joined as soon as their squares hold the letter,
  so that step should go by itself; `holds` is where the board's own reading of an
  edge is asked.

## Where it bites

- Beside marks (`Beside`, `state.ts`) are the near precedent: a mark that is not an
  edge as a step's target. They are two-valued, and a letter is one of twelve.
- A step's targets are read by more than its move: `judgeMoveOf`, `refreshStepOf`
  and the slots a plan is ordered by (`described-firing-hint.ts`).
- A player who makes the cross by hand where the hint asks for the letter has done
  what it says, and the hint moves on.
- `everyWay` can settle an edge between two squares neither of which is joined to
  the letter yet (one step in about 1,100). Its cross stays.
- A board's letters are played by `testing/right-play.ts` (right moves of the
  player's own), which 3.1 can walk from.
