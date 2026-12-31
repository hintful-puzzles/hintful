# Hints for a game solved by search or by a heuristic

Open this guide for a game with no deduction ladder: one that declares no
`deal.tiers` contract, or whose `hint` plans by a search or by an
objective (`git grep -l 'rival-judging\|search-outcome\|slide-planner'
src/games`, and the move puzzles beside them). A game whose hint replays its
solver's rungs skips it. The words, the plan mechanics and the refusals every
hint shares are in [`hints.md`](./hints.md), the marks in
[`hints-marks.md`](./hints-marks.md); the requirements are in
[`engine-hints`](../openspec/specs/engine-hints/spec.md) and the game's own
spec.

## What every game does

A move puzzle states its board in its description, and these steps bind the
engine's planner code. Read
[`src/engine/position/planners/finishes.ts`](../src/engine/position/planners/finishes.ts), with
[`pegs.description.yaml`](../src/games/pegs/pegs.description.yaml), beside
them.

1. Decide what the hint can measure or prove about a move that the player can
   check. Every sentence is one of those claims (§ "Narrate a measurement or a
   proof").
2. Put the search in the game's `solver.ts`, budgeted in positions and never
   in time, returning a `SearchOutcome`
   ([`engine/position/search/search-outcome.ts`](../src/engine/position/search/search-outcome.ts)): a line
   that finishes, a proof that none does, or out of reach. A proof that none
   does goes through `searchFinish`. Use two searches where one cannot both
   find and prove (§ "Find with one search, prove with another").
3. Name the non-negative integer every hinted move lowers, before writing any
   narration, and run `src/guards/hint-resume.test.ts` on the game
   (§ "Recompute-stable plans").
4. In `hint`, refuse through `searchRefusal` where the search found no line.
   Otherwise offer the plan's first move, or a short plan.
5. Judge the move's rivals with `judgeRivals`
   ([`engine/hint/rival-judging.ts`](../src/engine/hint/rival-judging.ts)), and give a step's
   `verdict` what `saidOf` returns of the claim (§ "Judge the rivals of a
   searched move").
6. Derive the goal a run of moves serves once, from the plan, and carry it on
   the steps (§ "Hold a stable subgoal").
7. Solve through `solveBySearch`, from the player's position and else from
   the dealt board. Depend on `aux` for neither Solve nor the hint
   (§ "Recover the answer from the board").
8. Have the generator deal only a board the hint's search finishes from its
   opening (§ "Deal only what the search can finish").
9. Print one whole plan and read it as a player (§ "Read one plan out loud").

## Sections

| Section | Read it when |
| --- | --- |
| Narrate a measurement or a proof | your game has no forced move and you are deciding what a step can say |
| Narrate an objective the player can count | your hint picks the move that most improves a number on the board |
| Judging an idea for a heuristic plan | you have an idea to make a heuristic plan shorter or better |
| Moves that commute: fix an order | your game's moves can be made in any order, so none is forced |
| Hold a stable subgoal | several moves in a row serve one goal the step names or marks |
| Recompute-stable plans | your plan is recomputed after a move, which is every search or heuristic hint |
| Steer a search by one measure | your search is guided by a heuristic, gated on one, or stuck in its local minimum |
| Find with one search, prove with another | one search cannot both find a finishing line and prove a position lost |
| Judge the rivals of a searched move | your step sets the move it offers against the other moves from the position |
| A move puzzle teaches order | your game pushes or places pieces and which goes first is the hard part |
| Deal only what the search can finish | your generator deals boards the hint must search from the opening |
| Read one plan out loud | you have a plan that solves the board and have not read its sentences in order |
| Sliding-permutation games | your game slides whole lines of a grid, or plans with `slide-planner.ts` |
| Recover the answer from the board | your hint or Solve reads `aux`, or falls back on the solution |
| A hidden answer: marks for what is proved, a count for the guess | your game hides its answer and the next move is a guess |
| A hidden answer: one tracer, and a test that the hint cannot peek | your hint reasons from evidence the player gathered about a hidden state |

## Narrate a measurement or a proof

Before writing a line, ask what you can measure or prove about this move that
the player can check, and narrate that. A game with no forced move still has a
number that changes or a consequence that can be proved, so an empty
`explanation` is never the answer. Exemplars:
[`inertia.description.yaml`](../src/games/inertia/inertia.description.yaml),
whose proof is its `stranded` dead end, and for a measurement
[`points/untangle.ts`](../src/engine/points/untangle.ts), worded by
[`untangle.description.yaml`](../src/games/untangle/untangle.description.yaml).

- **Organize the narration as verified claims**, one branch per claim the code
  checks on the board the step is shown on: forced (every other move loses),
  collecting (what the move takes and what stops it), stranding (taking it now
  loses something for good), positioning (what the move sets up).
- **Say out loud the thing beginners get wrong about the rules.**
- **Find the one thing your game can prove and lead with it.** A proof that
  works in one direction only is safe to lean on, because when it speaks it is
  right, and the same proof gives an honest refusal: say what is lost and
  that the move to make is undo.

## Narrate an objective the player can count

Pick the move that most improves a scalar the player can count, and say the
count before and after in one sentence. Exemplar:
[`points/untangle.ts`](../src/engine/points/untangle.ts), worded by
[`untangle.description.yaml`](../src/games/untangle/untangle.description.yaml).

- **Write every count as a numeral**, so one sentence holds one notation.
- **Search in floats for speed, then recount the chosen move exactly** with the
  board's own test, the way round the board applies it. A count the board
  would draw differently is a false sentence.
- **Claim no more than was searched.** A grid search is not exhaustive, so the
  sentence never says "the best move".
- **Show the number on the board**: mark each thing the move removes and the
  piece it moves, so the player can count what the sentence counted.
- **Narrate a fallback move by what the player can see.** Never say it moves
  toward the solved layout, which the player has never seen; say what it does
  to the count and, where the next move improves it, by how much.
- **Search the whole board, not a handful of hand-picked spots**, and run the
  expensive checks only on the best tier of candidates.
- **Keep a suggested spot clear of other pieces and the frame by fractions of
  the typical spacing**, so it looks alike at every size. Where no roomy spot
  helps, search again slightly tighter before falling back: a cramped move
  with a visible reason beats a rearrangement with none.
- **Make a secondary objective a tie-break among equal gains, not a second
  pass**, since the puzzle ends the moment the primary reaches zero. Count the
  frame as crowding, or "roomiest" always means against the frame.
- **Never refuse on a solvable board**: where greedy play runs out, walk to
  the solution (§ "Recover the answer from the board").
- **Freeze what is placed.** A piece exactly on its solved place is never
  moved, and the solution's symmetry is chosen on each request as the one with
  the most pieces in place. Then every step improves the count or places one
  more piece, and a recomputed hint cannot loop.
- **Where looking one move ahead thrashes near the end, plan the finish as one
  multi-leg journey**: lift the few pieces causing the trouble and place each
  where it conflicts with nothing
  ([`points/endgame.ts`](../src/engine/points/endgame.ts)). It keeps the
  freeze rule, and counts its budget in work, not time, so a hint is the same
  on every machine.
- **Cap the plan, and end it early once the next request might find something
  better** (`MAX_PLAN_STEPS` in [`points/untangle.ts`](../src/engine/points/untangle.ts)). Every step is a fresh measurement,
  and the midend recomputes when a plan runs out.
- **Declare no `hint.keepTrack`.** Without one every move the player makes is
  `"off"`, so any deviation drops the plan and the next request measures again.
- **Carry the suggestion as the step's highlight, and draw the move from piece
  to destination in the hint color.** Read the source from live state, so an
  executed hint shows the line shrink to nothing.
- **Fold the displayed step itself into the redraw's early-out.** A displayed
  hint moves no piece, so a renderer that returns early on "nothing moved"
  skips it. Compare the step, not marks picked from it: where to look narrows
  the step to one mark, which may be none of the ones picked.
- **A game that animates its moves needs no hint animation.** An executed step
  rides that pipeline, and the midend stretches it.

## Judging an idea for a heuristic plan

A heuristic plan is better or worse, not right or wrong, so measure an idea
for one before building on it. When an idea fails these tests, withdraw it
with a postmortem in `openspec/postmortems/` that says what would reopen it,
and fix any comment or doc that states the disproved cause.

- **Reproduce the baseline first, on a fixed population**: named seeds, both a
  generated start and a scrambled one, each walked to solved by applying whole
  plans as the app does, counting moves. If the current code does not
  reproduce the recorded figure, nothing measured against it means anything.
  Know the noise before reading a difference.
- **Probe under every constraint the plan ships with**: clearance and
  presentation rules, the termination rule (§ "Recompute-stable plans") and
  the per-request work budget. Put them in the probe from the start, or
  measure how much each one filters and report it. A probe without one
  measures a different idea.
- **Check a theorem's hypotheses on the boards the generator makes.** A signal
  that is a proof only under a hypothesis that generated boards often fail may
  rank candidates. It decides nothing until you have measured how often the
  hypothesis holds.

## Moves that commute: fix an order

Where a game's moves commute, so that nothing forces any one of them, fix an
order and most of the solver's set becomes a deduction. Work through the
squares in reading order and never return to one: a square only one remaining
move can still fix forces that move. The plan stays the solver's shortest set;
only the order and the words are the hint's. Exemplar:
[`flip.description.yaml`](../src/games/flip/flip.description.yaml), whose
`hint.say` picks the words of each press the engine's `toggles` planner
gives ([`descriptions.md`](./descriptions.md) § "A planning game's position
and moves").

- **State the claim so it holds on every ruleset**: "the last square that
  flips it", not "the square below".
- **Say the order on the step when the claim is false without it** ("row by
  row"). A definition the sentence leans on and never gives is a missing
  premise, and naming the convention is not restating the rules. Why an order
  makes a move forced goes in the help, once ([`hints.md`](./hints.md)
  § "Rules belong in the help").
- **Where the order decides nothing, do not pretend.** Offer the move with the
  `oneOf` relation and a fact the player can count ("The whole board can be
  lit in 5 presses, and no fewer. One of them: press this square."). Never
  explain why the method is silent: that sentence is about the method, not
  the board.
- **Say the last move is the last.**
- **Mark everything the move changes.** Evidence takes one role and side
  effects another, and the sentence names both; an unmarked change reads as a
  mistake.
- **Argue stability from the solver, then walk it.** Show that making a move
  of the chosen answer leaves the rest of it chosen, and add no tie-break the
  argument does not need.

## Hold a stable subgoal

Narrate every move by the goal it serves, and hold that goal across the run of
moves that serves it: derive it once, from the plan, and carry it. A goal
re-derived per step flips between goals from one step to the next.

Use the sentence's `aim` part ([`hints.md`](./hints.md) § "A sentence has
parts"), a declared step's `aim` clause ([`descriptions.md`](./descriptions.md)
§ "A firing's reason is built from its binding"). Where the game has no name for the goal, mark it on the board and say
"the marked gem". A mark drawn on a tile goes in that tile's diff key, even
where the game's other overlays ride a sprite repainted every frame
([`rendering.md`](./rendering.md) § "The tile cache and the diff key").
Exemplars: the engine's `homing` planner
([`homing.ts`](../src/engine/position/planners/homing.ts)), whose `goal`
[`fifteen.description.yaml`](../src/games/fifteen/fifteen.description.yaml)
says, and [`inertia.description.yaml`](../src/games/inertia/inertia.description.yaml) for an
unnamed goal.

## Recompute-stable plans

A plan is recomputed from scratch whenever the player goes their own way, so a
correct plan is not enough: its first move must make progress that the next
plan, computed one move on, does not undo. Give the hint a monotone potential,
a non-negative integer every hinted move provably lowers.

- **Look first for a move that always shrinks something.** Where every move
  removes a piece, any recomputed plan terminates and no more work is needed
  ([`pegs.description.yaml`](../src/games/pegs/pegs.description.yaml): a jump
  removes a peg).
- **Otherwise go for the nearest goal**, so each move shortens the distance to
  a still-valid goal by one. Where the greedy choice is unsafe, filter the
  candidates by a safety check (play the leg out and solve again) and keep the
  monotonicity ([`tours.ts`](../src/engine/position/planners/tours.ts),
  which Inertia's hint runs).
- **Where the game has no natural potential, the potential is the true
  distance to the goal**, and only a search that returns a genuinely shortest
  plan has it (§ "Sliding-permutation games"). The rest of a shortest line is
  a shortest line, so a request from a board on the last line can take its
  remainder: the words stay the same and no search runs
  ([`position/planners/journeys.ts`](../src/engine/position/planners/journeys.ts), `journeyLines`).
- **A best-first search is not shortest**, so the line found after a move need
  not be the rest of the line found before it. Offer a move only if the line
  the search finds after it is shorter than the one it finds now, else the
  first rival whose line is. The search must be deterministic and its budget
  only truncate, so a line's length is a function of the position
  ([`position/pushes.ts`](../src/engine/position/planners/pushes.ts)).
- **Where the natural count can rise on the way, staging on the count
  cycles** (a plan must put down what it will pick up again): after a step
  back, the recomputed plan undoes it. Use a potential over a window of
  targets a few below the count, each weighted per unit left plus the moves to
  reach it ([`position/gathers.ts`](../src/engine/position/planners/gathers.ts), `potential`,
  says how and why it falls). Make the weight more than any line to the next
  unit takes, or the value has no move that lowers it.
- **A potential holds only where some move lowers it, so count the positions
  where none does.** A search that is not shortest has no potential a local
  rule can complete: call the result "measured", not proved.
- **Do not carry the plan to hide an instability.** `hint.keepTrack` keeps a
  plan while the player follows it, and the cycle appears the moment they do
  not.
- **Never narrate a tour heuristic as the plan.** Recomputed from adjacent
  positions, one can disagree with itself about what to fetch first.

The guard is `src/guards/hint-resume.test.ts`: ask, apply the first step,
throw the plan away, ask again, to solved. It runs for every game with a
`hint`. Run it on yours before polishing any narration, with
`npm run game -- <id>` ([`testing.md`](./testing.md) § "A game's verdict in
one command"), since a name filter still walks every game's boards. A test
that follows whole plans, as the midend plays a followed hint, cannot see a
cycle: following the plan is the one path that never recomputes.

The gate walks the slice of [`testing.md`](./testing.md) § "Slicing a preset
sweep for the gate", and the largest boards only the slow tier, which
nothing automatic runs (`testing.md` § "Running the slow tier"). So where the hint's hard case grows with the
board, run the slow tier on the game whenever its search changes, and keep a
test in the game that walks a full-size board on every commit. A game that
can refuse with `SEARCH_OUT_OF_REACH` names that test in the guard's
`SEARCH_REACH` ledger.

## Steer a search by one measure

Where a plan is steered by a measure of the board, use exactly one measure, on
every board. The walk applies a first move and recomputes, so two measures
that take turns ping-pong as surely as two plans do. Exemplar: the tangle term
in [`planners/slides.ts`](../src/engine/position/planners/slides.ts).

- **A cheap measure that correlates with "nearly finished" is not a
  potential**, and using it as a gate on a better search is the same error. A
  shortest plan walks uphill in every such measure on its way home, so the
  gate shuts mid-descent and the heuristic walks the board back.
- **A sharper measure written as a last resort, used only where the ordinary
  one is helpless, is two measures.** Make the sharper one the only one.
- **Sharpening a measure moves every gate that reads it.** A gate on "the
  fallback found nothing better than standing still" is a statement about the
  measure, so a sharper measure can stop it opening and replace a complete
  plan with a partial one. Make the sharper measure differ from the blunt one
  only where nothing else can help.
- **Escape a local minimum by counting the structure the measure is blind to,
  not by searching deeper.** Each further ply multiplies the cost by the
  branching factor.
- **The term that escapes is the game's own knowledge, and its description
  chooses it by name.** A game sharing the planner whose pieces are
  interchangeable cannot use another's ([`doctrine.md`](./doctrine.md)).
- **Recompute a distance measure against the board it measures**, never
  against a target frozen earlier (§ "Sliding-permutation games").

## Find with one search, prove with another

A hint that searches may need two searches good at different things, and only
a measurement says so. A beam search finds a finishing line where a
depth-first search with a memo of lost positions does not, but a beam can
never say a position is lost. So the beam finds, and a budgeted exhaustive
search only proves loss; that proof is what lets the hint refuse with
`NO_SOLUTION_FROM_HERE`, and past the budget with `SEARCH_OUT_OF_REACH`
(`searchRefusal`, [`engine/position/search/search-outcome.ts`](../src/engine/position/search/search-outcome.ts)).
The exhaustive search is the engine's `searchFinish`
([`engine/position/search/finish-search.ts`](../src/engine/position/search/finish-search.ts), whose
`FinishSearch` lists what the game gives it). Exemplar:
[`position/planners/finishes.ts`](../src/engine/position/planners/finishes.ts).

- **Where an ordered depth-first search must find as well as prove, give
  `searchFinish` a plan of restarts** with the ties broken another way and the
  memo shared. Such a search is heavy-tailed, so restarts prove as much as one
  long one and find far more
  ([`clears.ts`](../src/engine/position/planners/clears.ts), Same Game's, measured in
  `add-samegame-hint` design D2).
- **A search that is exhaustive never runs out of reach, so its hint does not
  call `searchRefusal`.** Calling it is what enrolls a game in
  `hint-resume.test.ts`'s ledger of hints with a reach. A lost position is
  `mistakes.noSolution`'s to refuse, before the hint is asked
  ([`folds.ts`](../src/engine/position/planners/folds.ts), Numgame's, whose words are
  its description's `hint.lost`).
- **Narrate each claim only where its proof finished.** "Only it and the
  marked moves avoid a dead end" needs every rival settled; where some were
  not, the words claim nothing about them.
- **Share one allowance, counted in positions and never in time, between the
  searches of one request**, so the same board always gets the same sentence.
- **Use a cheap sound check twice**: as a refusal of a lost position at a
  glance, and run on each rival to find the piece a careless move would cut
  off. The reason a player can see leads, ahead of anything only a search
  knows.
- **Read the plan for shapes a player can name**, found by their net effect on
  the plan and not searched for, and narrate each as one journey.
- **Measure where the budget buys nothing, then say something visible.** Where
  rivals stay unsettled at many times the allowance, do not spend more, and do
  not say "from there the board can still finish", which is true of every move
  the hint offers. Say a fact on the board, in its own word, kept apart from
  the word for a proof and never worded as a verdict.
- **Link each part of the sentence to the next.** A danger is answered by a
  move that answers it ("so … instead", "one way to save it"); "A is bad.
  Instead, do B" with no stated link fails. Where the board makes the move
  obvious, leave it to the marks.

## Judge the rivals of a searched move

A search hint teaches by setting the move it offers against its rivals, the
other moves from the same position; narrating the offered move alone teaches
nothing. `judgeRivals`
([`engine/hint/rival-judging.ts`](../src/engine/hint/rival-judging.ts)) takes the
rivals, one allowance counted in positions and a judge of one rival, and
returns the claim the verdicts allow, with the relation the sentence must use.
The judge, the
search behind it, the traps the step leads with and what to say on an
`unsettled` claim stay the planner's. Exemplars:
[`position/pushes.ts`](../src/engine/position/planners/pushes.ts) and
[`position/planners/finishes.ts`](../src/engine/position/planners/finishes.ts), which search;
`git grep -l rival-judging src/games` for those whose rivals a deduction or a
rule settles.

- **Plan one step per request, and judge the rivals on the board on display.**
- **Choose the rivals the step is about before the words.** The population
  sets what "only" means, and the step's `verdict` names it ("push of this
  barrel"). On a crowded board the rivals are the offered
  piece's other moves, the choice the player faces, not every move there is.
- **The verdict's words, and which moves it marks, are the engine's**: a step's
  `verdict` gives the noun, the moves as good and the moves that lose, and
  `saidOf` marks the fewer. On a crowded board nearly every move is good, and
  arrows on all of them leave the one that loses to be found by its missing one.
  `{deadEnd}` ends a sentence with a subject of the game's
  own ([`rival-verdicts.ts`](../src/describe/rival-verdicts.ts)). Say why a rival
  fails instead wherever the board shows it, in a step before.
- **Never draw a line of moves that loses past one more move** (owner, 2026-12-27).
  Say that it leads to a dead end, and let the player play it out and undo: a
  longer line is one way among all that fail, so it proves nothing, and it is
  replayed in the head. The one more move is drawn only where it cannot be
  avoided and loses whichever way it goes, and not where it would lose after
  the right move too: a move picked as the search's next step was often that. Look first for a reason that shows at once: a stronger
  dead-end claim spared Pair Down many of its looks ahead.
- **Give a rival's search the budget its question needs, and stop when it is
  answered.** A budget below what the thing being proved costs is a miss that
  still pays in full; where any shorter line would do, stop at the first.
- **Read the search's trace before naming a cure for its stall.** In a
  game with many pieces most moves are beside the point, so order the search
  by distance from the pieces and goals still out of place.
- **Where the move needs a walk first, the step's move is the whole of it**
  (walk, then push, as `executeMove` applies it). Its gesture is the one a
  player makes, and `hint.keepTrack` answers `"onTrack"` to a walk that changes
  nothing the step said.

## A move puzzle teaches order

In a game of pushing or placing pieces, which move comes next is rarely the
hard part, and which piece goes first is. Say so with claims the hint can
check without searching the whole board
([`position/pushes.ts`](../src/engine/position/planners/pushes.ts)):

- **A goal that filling another first would wall off**: take the other as a
  wall and ask whether anything can still reach this one.
- **A piece that keeps another from any goal**: search the moves of that one
  piece with the rest standing still, three times: before the move, with the
  mover lifted off, and after it. "No way before, a way after" alone fires on
  every move that merely lets the player out.
- **A run of one piece to its goal**, told as one journey.

Where every move can be undone, nothing is lost and judging rivals has one
verdict, so say what the plan shows the move is for. In a shortest line every
move has a reason the line itself holds: the first later move that could not
be made with the squares this one leaves still filled. Find it by walling
those squares off and testing each later move, and name its piece
([`planners/journeys.ts`](../src/engine/position/planners/journeys.ts)). Test the claim
another way, by playing the line on without the move.

## Deal only what the search can finish

A refusal from the opening is a hint that never helps. Where some generated
boards are past the hint's search from their first move, have the generator
deal the first board the search finishes within a smaller trial budget. Run
that check on the board as dealt, after every step that turns the generated
level into the desc, never on a roomier intermediate. Exemplar:
[`position/unplay.ts`](../src/engine/position/unplay.ts).

**Then ask the search on boards played on from the deal**, a few moves at random
and more, several walks a board. A search that clears every deal can refuse
three moves later. Where the refusals go by the walk and not by the board, no
check at the deal finds them, and the search's measure is what is blind
(§ "Steer a search by one measure").

## Read one plan out loud

Print a whole plan and read it as a player would, a step after the one before.
A test that the plan solves the board is blind to a sentence that promises
what the next step does not do. A promise about what comes next is a claim
about the plan's own next move, never about "some move exists". Check the
finishing move's sentence too: it must not read as setting up.

## Sliding-permutation games

A game on a toroidal grid whose move slides a whole line plans with
[`engine/position/search/slide-planner.ts`](../src/engine/position/search/slide-planner.ts), `planSlides`,
which owns the searches (its header lists them). The game supplies the board,
the heuristic and the budgets, and never decides when the exact search
(`exactSearch`) runs. Exemplar:
[`position/planners/slides.ts`](../src/engine/position/planners/slides.ts).

The other planner for moves that permute cells is
[`engine/position/search/permutation-planner.ts`](../src/engine/position/search/permutation-planner.ts), which
places pieces in reading order the way a person does and searches nothing.
Its plans run longer than a search's and its first request on a large board
is slow, so it suits a game no search reaches far enough with, such as
Twiddle's large blocks, and a game a search finishes stays on `planSlides`.
Where every move disturbs a finished row, as two 3×3 blocks on a 4×3 board
do, it can find no stage to keep, and the hint says the position is out of
its reach.

- **Hand the planner the board the player sees, one integer a cell, not
  labeled pieces.** With identical pieces, a target that tells them apart can
  be unreachable while the finished picture is two moves away.
- **Compute the heuristic against the board in front of it.** A home assigned
  to each piece once and frozen makes the search wander and the narration lie;
  where pieces are identical, match them to cells per node.
- **Read each piece's destination off the plan for the narration**: simulate
  the plan, and a piece's home is where it ends up.
- **The exact search runs on every board.** It is what crosses an endgame the
  heuristic cannot see past (two pieces in each other's cells read as nearly
  finished and are many moves away), and a shortest plan is what stops a
  recomputed plan cycling. Do not gate it on any measure of the board or on
  the heuristic being helpless, and do not split it into a small search with a
  bigger one in reserve: the search that opens a descent must finish it.
- **Pick the smallest `exactSearch` budget that still crosses the game's worst
  endgame, not the largest affordable.** Every extra state is spent in full on
  every board out of reach.
- **Where the endgame lies past what a search that stores its boards can
  reach, configure `deepSearch`**, which spends time once in place of memory.
  It is gated, and safe only because it reaches exactly one ply further than
  the ungated search, which finishes whatever it opens. Never two.
- **A change inside the planner keeps four properties of the exact search**:
  finish the level and take the cheapest meet, so the path is shortest;
  enforce the budget inside a level; prune commuting same-axis moves to one
  order; compare a stored hash in the signedness it was stored in. The
  comments at each site say why.
- **Test it both ways**: a followed-plan test (`planners/slides.test.ts`) for how
  the midend plays, and the strict walk of `hint-resume.test.ts`, the only one
  that sees a cycle (§ "Recompute-stable plans").

## Recover the answer from the board

The hint reads the answer Solve derives from the board, and where `aux`
may stand in for it is [`solver-and-generator.md`](./solver-and-generator.md)
§ "Solve and the generator's aux": it is absent for a resumed save and a
shared game ID, the games a player comes back to stuck. Verify every
derived answer with the game's own exact test before a player sees it.
Exemplars:
[`points/layout.ts`](../src/engine/points/layout.ts) over
[`points/planar.ts`](../src/engine/points/planar.ts), and
[`position/finished.ts`](../src/engine/position/finished.ts), which keeps to
boards the moves reach.

- **Walking the player to the solution is a legitimate fallback** where a
  local objective stalls at a local minimum.
- **Derive the answer only from what no move changes, and never order the
  enumeration by the current board** ("the finished grid nearest to where the
  pieces are now"). Then it is the same answer for the whole game, and stable
  by construction.
- **Check that the answer is reachable, and check the reachability test
  against brute force**: enumerate a small board's whole reachable set and
  assert the predicate agrees. Do not trust a parity rule you reasoned out.
- **Search the most constrained cell first.**

## A hidden answer: marks for what is proved, a count for the guess

Where the answer is hidden, some facts about it are forced and the next move
almost never is. Keep the two halves apart in the plan, each to its own
standard of proof. A board of scored rows is the engine's
([`engine/fill/probe/row-hint.ts`](../src/engine/fill/probe/row-hint.ts), Guess).

- **The forced half is marks**, placed as moves in a notation the player has
  ([`hints-marks.md`](./hints-marks.md) § "Give the facts a notation"). Each
  sentence is a necessity, proved as any technique's is.
- **The unforced half is a suggestion whose sentence counts and does not
  argue**: how many rows fit every score, and the most that can stay after
  this one. No "because", nothing a player could not recount.
- **Measure the strategy before narrating it, by walking the hint to the end
  over many answers.** A hint-followed game that loses is a hint that lied by
  omission, and only the walk sees the worst case.
- **The hint reads the scores and the player's marks, never the held answer.**
  It may rest on the marks because the mistake check vouches for them
  ([`hints-candidates.md`](./hints-candidates.md) § "Deduce from the notes when
  the mistake check vouches for them"), and it skips what they already show.
- **When a renderer change alters the shape of a hint mark, grep the game's
  description for the old shape's word in the same change.** No test sees a
  sentence naming a shape the board no longer draws.

## A hidden answer: one tracer, and a test that the hint cannot peek

A hint over hidden information reads only what the player has revealed, and a
test proves it. A probed board's hint is the engine's
([`engine/fill/probe/hint.ts`](../src/engine/fill/probe/hint.ts), Black Box).

- **Use one tracer for the truth and for partial knowledge.** The physics
  takes a function saying what a square holds, which may answer "not known",
  and a trace that consults an unknown square stops there and names it
  (`beam` and `ahead`, `engine/solve/describe-runtime/beams.ts`).
- **A deduction is then a Check, one sentence long**: set the unknown square
  each way and trace again, and if one way contradicts what was observed, the
  square is the other. Only the first unknown on a path can be settled this
  way. Claim nothing the tracer does not show: an undisturbed path does not
  prove its neighbors empty.
- **Word a claim about a path so it is true from either end.**
- **Prove the hint cannot peek**: change the hidden state wherever every
  observation stays the same and require the same plan, at every position
  along the hint's own path, with a floor on how many of those positions
  exercised each kind of step. Comparing at one fixed position passes a
  planted peek. A probed board needs no such test: it is dealt none of its
  clues, so the ladder and the hint have only what the probes revealed.
- **A layout found by trying is not a deduction and is not narrated as one.**
  It offers what fits every observation and names the squares it sets; past
  its budget the hint refuses with `SEARCH_OUT_OF_REACH`.
