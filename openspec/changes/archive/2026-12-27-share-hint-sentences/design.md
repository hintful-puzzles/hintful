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

**As built, 2026-12-27.** A step's `verdict` gives the noun and the good moves, and the
loader makes it a step for each verdict, so each keeps its pin. One vocabulary holds all
five: a move *leads to a dead end* or *avoids* one. "Can still finish" was dropped, since it
would be a second name for the same thing. "Every" is said positively, because "One of
them:" follows it and has nothing to point at after "No jump leads to a dead end".

**The marks, changed the same day.** Three cold readers could not tell which move loses. On a
crowded Pegs board nine arrows showed the good jumps, and the one that lost was the one with no
arrow. A step now stripes the moves that lose, and marks the good ones only where they are
fewer, so "some others do not" is gone. Over the walks of the pins' boards that is 46 steps
striped to 4 with arrows in Pegs, and never arrows in Sokoban, where a barrel has four pushes.

Kept apart, with why: Inertia's walls and mines, and Pair Down's stranded number, show the
reason, which is better than the verdict; Numgame judges how short a line is, not whether
one is left.

## The survey, 2026-12-27

1,011 entries of 78 games' descriptions were sorted by what they claim, by rules and then
by hand. The 113 fixtures' were left out: most are copies of a game's.

**How far to trust it.** A second reader sorted a random 100 without seeing the first
sorting and agreed on 61. The agreement was good where a claim is concrete (counts compared,
a need with one thing left, waiting or free to go), and poor between "two may not touch",
"a count too many" and "breaks one of several rules", and between a plain move and what it
does next. So the narrow rows stand, and the broad rows' counts are only rough.

| Claim | Games | Sentences | Wordings | Answer |
| --- | --- | --- | --- | --- |
| a count is met | 24 | 55 | 51 | library: `count.met` |
| a count has just enough left | 20 | 64 | 61 | library: `count.exact` |
| what the move does next | 17 | 103 | 101 | differ |
| a count too many or too few | 16 | 35 | 33 | differ |
| a clue read as a limit on values | 15 | 54 | 42 | differ |
| two may not touch or repeat | 15 | 42 | 42 | library: `peer.touch`, `peer.placed` |
| it would cut something off | 12 | 29 | 27 | library: `connect.cut` |
| a need has one thing left to meet it | 11 | 39 | 37 | differ |
| the last move | 10 | 10 | 10 | differ |
| notes: clean, pencil in, cross out, full | 9 | 59 | 56 | **engine**, task 3.1 |
| the verdict on the rivals | 7 | 19 | 17 | **engine**, done |
| it would close a loop | 6 | 14 | 14 | library: `loop.early`, `loop.closed` |
| the danger answered | 4 | 13 | 13 | leave: a few plain words |
| waits on another, or free to go | 4 | 11 | 11 | differ |
| the board is lost | 5 | 5 | 5 | differ: each names what is stuck |

**What the wordings hide.** Many wordings of one claim are mostly the game's nouns: "already
has its two stars". A library's kind already takes the nouns, and a game that states the
sentence itself mostly has a reason beside it. The two repeats where a game decides nothing are:

- **The four sentences about notes.** Each says "already in its row, column or block", and
  only the list of places differs. Eight games stated them, and Solo each four times over,
  for its two variations. The engine reads the places off the board's units and placing
  rules, so no game states them. It already had the sentences for a row and a column, in
  slightly other words ("already standing in"); one wording now serves both.
- **The help's first sentence on the hint.** 68 of 78 pages said afresh that it shows the
  move rather than making it. The renderer now opens all 78 with one sentence.

**The last move is left to the games**: "that clears the board" and "that leaves one number"
name the goal, which is worth hearing.

**What is not words.**

- *Marks*: the ringed move, stripes on the move advised against and an outline on what it
  harms are the same in Pegs, Same Game, Sokoban and Ball Sort. The planner gives the cells
  and the description the role, and none has drifted. Nothing to share.
- *How far ahead*: only Pegs ("any next jump") and Pair Down (one merge) look past the
  move, and the engine now refuses more.
- *The help*: what a dead end is and what Check & save does in one was written afresh in
  five games. The engine now writes it.

## What makes a repeat worth sharing

Could a game want it different? Where none could, the engine says it, and the game cannot
drift from it. Where a game could, sharing it takes away something the game needs. A repeat
of a few plain words is left alone.
