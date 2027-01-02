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
- **Five squares bring their walls, and no deduction is counted for them.** The one way
  left already concludes every edge inside the shape. So a step that letters a region's
  fifth square makes the move a pencil makes there, which closes the region, and a shape
  laid whole is judged by the squares it joins, not by its walls. That holds for every
  technique that ends a region, `lastWay` among them, and no technique changes.
- **A move that closes a region is judged both ways**, by the squares it joins and by
  the walls it draws, and is forced where either is: the last wall drawn by hand and the
  last square penciled leave the same board.

- **A shape laid whole is one deduction where firings about it alone settle it** (the
  owner's Y, 2027-01-02: two squares in a dead end can only be its, which leaves it one
  way). The judge replays the walk with only the firings on the edges inside and round the
  shape. Of 467 shapes laid in a shuffled order, 235 were forced and 232 needed a fact
  from elsewhere. The hint still teaches those steps one at a time.
- **The pencil's gesture is one stroke over squares side by side**, not a tap each: squares
  the player's crosses join are lettered together, so a second tap has nothing to do. Squares
  nothing joins yet (two corners of a U) take a stroke each.
- **A plan's steps are made again on the boards the ones before them leave** (`asMade`),
  since a letter that closes a region brings walls a later step would have asked for.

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
