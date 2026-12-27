## Measured, 2026-12-27

**Spelling finds little.** Of 1,740 clauses and phrases in 78 descriptions, 1,100 are
distinct and three words or longer, and 31 of those are in more than one game. Eight are
Loopy's and Sheepfold's alone, which share a board and techniques. Most of the rest are short
ends such as "it must be {n}", which lose nothing by being written twice.

**The repeats that cost are the same thing in other words**, which no count of strings
sees. So the survey sorts sentences by what they claim, and says how it sorted them, so
that another reader can sort a sample again and be compared.

## The first case: the verdict on the rivals

`judgeRivals` (`src/engine/hint/rival-judging.ts`) already says which of the other moves can
still finish: none, only some, some and others unsettled, or every one. It gives the relation
that joins the sentence, and the words are each game's:

| Verdict | Pegs | Sokoban | Same Game | Beadwork | Ball Sort | Pair Down |
| --- | --- | --- | --- | --- | --- | --- |
| none | no other jump can still finish | No other push of this barrel can still finish | removing any other group would leave a board that can never be cleared | every other move leads to a dead end | the only other pour, the striped one, leads to a dead end | merging the ringed 1s to the left leads to a dead end |
| only some | only the jumps with arrows can still finish | this barrel can still finish only along the arrows | only this group and the outlined groups keep the board clearable | | | |
| some, others unsettled | … can still finish; some others cannot | … can still finish along the arrows, but not every way | to be read | | | |
| every | every jump can still finish with one peg | to be read | to be read | | | more than one merge can still finish |

A game would name the rival or the kind of move, and the engine would say the verdict on it.

**Weigh before building**: whether one sentence reads well with "jump", "push", "pour" and
"merging … to the left"; which game's words are the best of the six, by a cold reading and not
by taste; and what a game keeps where it can say *why* a rival fails, which is always better
than the verdict (Pegs' cut-off peg, Pair Down's stuck number).

**What goes with the words**: the owner's ruling that no line of moves that loses is drawn
past one more move (`docs/hints-search.md` § "Judge the rivals of a searched move") is kept
by each game that remembers it. The engine could refuse a longer one.

## Where else to look

Candidates, not findings. The survey says which are real.

- A lost board: `hint.undo` and `hint.lost`, each game's own words for "you can't finish
  from here".
- The danger answered: "One way to avoid it", "One way to save it", "Fill that one first".
- The last move: "that finishes the board", "that clears the board", "that sorts the board".
- What the help page says of the hint: that it searches, that it refuses, and that Check &
  save asks the same question, written afresh in each game of moves.
- Loopy's and Sheepfold's shared techniques, and Pearl's near copies.
- Choices that are not words: which of several victims to mark, the smaller side of a cut
  board, a chain with the links it does not need left out.

## What makes a repeat worth sharing

Could a game want it different? Where none could, the engine says it, and the game cannot
drift from it. Where a game could, sharing it takes away something the game needs. A repeat
of a few plain words is left alone.
