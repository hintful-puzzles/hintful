# Design

## Decided by the owner (2026-12-28)

- **A lucky fill does not win.** Every letter must be proved. A board filled
  in under a guess says that it fits and is still to be proved.
- **This game marks a supposition.** The ruling of 2026-10-26 that no such
  mark is ever added (`docs/solver-and-generator.md` § "Check, Tactic,
  Search") rests on a player being able to save, try it and load back. Here
  the guess leaves something behind, and loading back would lose it. The
  ruling stands for every game where a guess leaves nothing.
- **It is built in Hintful directly**, with no prototype before it.

## Why a guess and not only combining

Combining alone solves the boards: of 2,000 random boards of one answer, 4 to
10 letters, 1,968 were solved keeping new cards to two stones and all 2,000 to
three (throwaway solver, 2026-12-28). But it is a search through pairs with
nothing to aim at. A guess that breaks a card shows which cards to combine.

## Measured (2026-12-28, bots on throwaway rules)

- **Luck.** Over 100 boards at each of six settings, 6 to 10 letters, random
  guessing filled in the answer with no break in 14% to 32% of games. This is
  what requiring proof is for.
- **Length.** Looking one guess ahead, the median game had one or two breaks,
  each taking two to four combinations to trace. Boards must be picked for
  more.
- **The choice of a guess matters** on boards picked for it: with one guess
  more than the best line needs, random guessing proved the answer within the
  limit in 19% to 50% of games.

## The rules, exactly

- A guess is allowed only when no card can be filled in, so each value belongs
  to one guess, and a broken card always holds two or more of the latest
  guess's stones.
- Tracing may take the cards in any order. It may stop at one stone of the
  latest guess. A stone proved wrong leaves the card, since it can never help.
- Keeping the card undoes every guess it does not rest on.
- Combining by hand needs no guess standing. It refuses a card that a card on
  the board already covers.
- Running out of guesses does not lose: the player can still combine.
- Undo takes back a guess and its cost together, as it takes back any move.

## The board that carries it

A **fill board with a mode of its own**, `play.cards`, built as Rubber Bands'
`play.bands` is (`src/engine/fill/bands/`): letters are the answer's elements
with two values, cards are a dealt clue at the board whose field is a list of
stones, and the mode's state holds what play adds: the cards made, the guesses
standing, what each letter rests on, and the card being traced.

- **Why not a planning board.** The board has one answer, which the rules
  check, Check & save judges and the deal must prove unique. A planning board
  has none of the three.
- **Why not Guess's probed rows.** A row is scored against a held answer.
  Nothing is held here: a made card follows from the cards on the board.
- **A made card is state and not a clue**, so the ID, the answer check and the
  soundness of the rules read the dealt cards alone.

## The deal, measured

482 boards dealt at random, 6 to 8 letters, every card needed (2026-12-28).
The best line found needed one guess on 340 of them, two on 132 and three on
10. So the number of guesses a board needs is the natural difficulty, and a
deal that asks for three must search.

Each of the 233,781 cards the bots made held in the board's one answer, and
every game ended proved.

## Decided while building it (2026-12-28)

- **The guess limit is the difficulty**, a setting as Guess's rows are, and the
  deal keeps a board whose line takes one fewer. No tier is offered beside it.
- **The hint guesses against the answer.** With one answer such a guess always
  breaks a card in the end, so each leaves a card behind. A hint that took the
  guess settling most could fill the board, take it back, and guess the same
  again for ever.
- **No buttons on the board.** The latest guess pressed again is taken back, and
  the card traced is pressed to keep it.
- **A card with one stone left is not marked.** Finding it is the propagation a
  player should do by hand: a school pilot of a SAT game found that automating
  it hid misunderstandings (Vielsack and Deutschmann, KIT,
  <https://publikationen.bibliothek.kit.edu/1000196012/186828300>).
- **No technique is stated and no mistake is checked.** Nothing would run the
  one, and nothing the player does could be the other.
- **The engine reads the words a board states outside its techniques** when it
  compiles them. A sentence of this game's crashed a hint in play, and the same
  gap was open in every probed game.

## Redesigned for a newcomer (2026-12-28)

The owner played the first version and could not tell how to play it: the layout
and the words were unclear, and the hint gave a move and no reason for it. Ten
reviewers (subagents that saw only the screen, new ones each round) then played it
in five rounds, each round's faults mended before the next. None of the last five
met anything that would have made them quit.

- **"Card", "stone", "suppose", "break", "trace" and "combine" gave way to "clue"
  and "try"**, "or" is written between the letters of a clue, and hints use the
  letters and numbers on the board. The engine's code keeps its own words.
- **A try is made to rule a color out, and the hint says so.** The first version
  made the same guess and hid that it was meant to fail, which read as bad advice.
- **A hint begins with where to look** (owner, 2026-12-29, on the second playtest).
  A try was suggested first and its reason given after, and no newcomer had
  complained. The clues a try sets against each other now come first, which is the
  deduction itself: a player who sees them clash knows the color must fail before
  pressing anything. The compiler refuses a step of a board whose hint proves that
  marks its evidence only after its move.
- **The player chooses what to do next** (owner, 2026-12-29). A try was refused while
  a clue was down to one, which kept each letter resting on the latest try. Any open
  letter can now be tried at any time, and any two clues combined with no try
  standing. Catching a contradiction takes back the tries it does not rest on, and a
  try a clue already ruled out uses nothing up and adds no clue.
- **The player presses the clue that has nothing left** (owner, 2026-12-29). The board
  used to take it up by itself, so it was the board that caught the contradiction.
- **A made clue of one letter is that letter proved, and is not listed; a longer one
  has its number on a badge** (owner, 2026-12-29).
- **A contradiction is caught, and never a failure** (owner, 2026-12-29). "Your
  try was wrong", in a red box, read as a scolding at the moment the player had
  got what they were after. The board says "You caught a contradiction!", says what
  it rules out, and marks nothing as an error; the prompts, hints and help say
  "contradiction" where they said "fail".
- **A band between letters and clues always says what to do next**, and says why a
  press did nothing. The status line stays one length, since a longer one moved the
  board under the player's finger.
- **A clue that can't be met is no alarm**, and the clue it is worked out to is
  shown whole: the first version struck out the very letter it had just proved.
- **"Why?" steps and "Skip" reach the same clue.** Working it out by hand read as
  clerical in every round, and as the point of the game to some: so it is offered.
- **Only a try that fails is used up.** Charging for a try taken back punished the
  player for what the board had asked them to do.
- **A save of the first version opens.** A clue that proves a letter now fills it
  in by the same move, which the move says, so an older log replays as it was made.

## Open

- The name.
