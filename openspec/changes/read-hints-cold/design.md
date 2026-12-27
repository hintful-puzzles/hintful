## The defect to look for

A sentence says a prohibition and then the move, and the step between them is the player's to
make: "X can't Y, so it must Z". What a player checks is the other way round: suppose the move
is not made, and see what breaks, and where. Fourfold's now reads "Without this square, this
region's piece would be an L touching the outlined L, so it must be shaded."

A count ("needs 4 and has only 4") or an only-one-left needs no supposition, and is not this
defect.

## What the engine could refuse

The owner puts this first. A description states a `look` in free words, and the engine joins
it to the move with "so". Nothing asks what kind of reason the look is, which is how a bare
prohibition got through. An idea to judge, not a decision:

- A wording states its reason by kind, from a closed set, each with parts the engine joins:
  a supposition (the move not made, what then happens, and where), a count (needed, and
  left), an only-one-left, a fact already met. A supposition with no consequence, or none of
  its marks named, then does not compile.
- The engine has most of the parts already: `sentence` and its relations
  (`engine/contract/hint-words.ts`), and Boats' `broken` and `{broke}`, by which a rule says
  its own breach.
- What would sink it: the sentences that read well now and fit no kind. So the kinds are
  taken from a sort of all the wordings, with how many fit none, before anything is built.

It is settled after the first three games are read, since what a reader fails on says which
kinds matter.

## What a check cannot do

Whatever the engine refuses, the compiler cannot tell whether a sentence is followed, and a scan for "can't ... so" finds
good sentences too. So the instrument is a reader, and what is checked is that each wording
was read.

## Why the reader is told so little

A reader given the technique's statement judges whether the sentence is true, which the
soundness check already does. On 2026-12-27 a reader of nine games' reworded hints, who had
the statements, found three sentences a player could not follow and none that was false, and
did not look at Fourfold. A reader with only the picture has to do what the player does.

The instrument is tried first on wordings whose answer is known: Fourfold's old sentence,
which must fail, and some the owner has praised or left alone, which must pass.

## Cost

A game's wordings are read by one agent in one go, some twelve wordings a game. The first
three games say what a game costs, before the rest are read.
