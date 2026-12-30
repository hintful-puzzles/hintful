# engine-difficulty Specification

## Purpose

Difficulty tiers and what a generator promises of a board: the contract a
tiered game declares, what a tier promises and that a dealt board is bound to
it, that a capped solver is monotone in its cap and probes on clean state,
the collection-wide scale its tier names come from, the policy that a logic
game deals only boards its hint can narrate, the bounds on a generator's
loops and what the engine answers when one runs out, and the tier the midend
gives a loaded board and holds a hint to. Why each rule is as it is, and how to follow it, is in
`docs/solver-and-generator.md`.

## Requirements

### Requirement: A tiered game declares a difficulty contract on its Game

A game that offers a difficulty choice SHALL declare `Game.difficulty`, and a
game that offers none SHALL omit it. The contract SHALL be declared on `Game`:
not in the `puzzleId → Game` registry, whose one job is identity lookup, and
not in a test-only enrollment module. Declaring it SHALL enroll the game in
every cross-game difficulty guard, and SHALL NOT change any board the game
generates.

#### Scenario: A game offers a difficulty choice and declares no contract

- **WHEN** a game's custom-params form offers a difficulty choice and the game
  declares no `difficulty`
- **THEN** the cross-game guard fails, so no tiered game escapes the guards by
  not enrolling

#### Scenario: A game declares the contract and offers no choice

- **WHEN** a game declares `difficulty` and its form offers no difficulty choice
- **THEN** the guard fails, because the game would have no tiers and every
  per-tier assertion would pass over nothing

#### Scenario: A capability is proposed for the registry

- **WHEN** a change proposes attaching per-game capability metadata
- **THEN** it goes on `Game` as an optional hook, beside `hint`, `findMistakes`
  and `supersededDesc`

### Requirement: The contract is the capped solver and nothing else

The contract SHALL hold `solveAtCap(params, desc, cap)`, which runs the game's
own solver with its deduction ladder capped at `cap`. `solveAtCap` SHALL be
written per game and SHALL NOT be derived. The contract SHALL NOT carry the
tier list, the tier accessors, or an entry point for generating at a tier:
`newDesc(withTier(game, params, tier), rng)` is that.

#### Scenario: A consumer needs a board at a tier

- **WHEN** a cross-game consumer needs a board of a game at a given tier
- **THEN** it sets the tier on the params with `withTier` and calls `newDesc`

### Requirement: solveAtCap answers with a verdict

`solveAtCap` SHALL return `"solved"`, `"unsolved"` or `"impossible"`, and SHALL
NOT return its solver's own integer. The solvers' integers do not mean the same
thing from game to game, so the translation belongs to the game.

#### Scenario: An adapter misreports its solver

- **WHEN** a game maps its solver's return value to the wrong verdict
- **THEN** a cross-game guard fails, because a board the game's own generator
  dealt at a tier is reported unsolved at it
- **AND** the adapter is corrected and the guard is not relaxed

### Requirement: A game's tiers are read from its difficulty item

The tier names SHALL be read from the game's difficulty item, the list a player
picks from, through `difficultyTiers(game)`. `tierOf` and `withTier` SHALL read
and set a tier through the same item. The list SHALL NOT be derived from the
game's `DIFF_*` constants, which also hold values past the tiers, and SHALL NOT
be derived from its deduction techniques.

#### Scenario: A game's constants outnumber its tiers

- **WHEN** a game declares more `DIFF_*` constants than it offers tiers, as Solo
  does with two that are solver verdicts
- **THEN** its tier list is the one its form offers

#### Scenario: A change proposes deriving tiers from techniques

- **WHEN** a change proposes projecting the tier list from the technique ladder
- **THEN** it is refused without surveying the games again
- **AND** the refusal is reconsidered only when a technique carries a tier
  name, a ladder can be declared without a board, and every tier a game offers
  is a rung: all three, since any one left standing defeats the projection

### Requirement: Every tier promises one solution found at its cap

No tier SHALL promise anything but a board with one solution that the game's
solver finds at that tier's cap. A tier whose generator skips the uniqueness
search SHALL NOT be offered.

#### Scenario: Upstream offers a tier with no uniqueness search

- **WHEN** a game is ported whose upstream menu has a tier that skips the
  uniqueness search
- **THEN** the port does not offer that tier

### Requirement: A tier with no boards is retired and still loads

A tier that the game's solver understands and its generator can deal at no size
SHALL be declared a retired choice of the difficulty item, because a saved game
or a game ID may still name it. A retired tier SHALL NOT be offered, SHALL be
accepted when a board is loaded, with `solveAtCap` answering at its cap, and
SHALL be refused with a human-readable reason when a board is to be generated.
A board loaded under a retired tier SHALL take the lowest offered tier that
solves it.

#### Scenario: A game ID names a retired tier

- **WHEN** a game ID or a save names a tier the game has retired, as Bricks'
  `dt` does
- **THEN** the board loads
- **AND** the form does not offer the tier, and asking for a new board at it is
  refused with the reason

#### Scenario: A board that needs search arrives under a retired tier

- **WHEN** a Bricks board that only its Unreasonable tier solves is loaded by an
  ID carrying `dt`
- **THEN** the midend reports it as Unreasonable, and a hint that runs out of
  deduction on it is returned as the refusal and nothing is thrown

### Requirement: An offered tier generates, or is refused with a reason

A cross-game guard SHALL require of every tier a game offers that some preset
generates at it, or that generating at it is refused with a human-readable
reason. A tier that fails to generate and says nothing about why SHALL NOT
pass.

#### Scenario: An offered tier generates at no preset

- **WHEN** no preset's size can generate a tier the form offers
- **THEN** the guard requires a refusal with a reason at every preset, and fails
  on a silent one

### Requirement: Tier names come from one collection-wide scale

A tiered game SHALL name its tiers by position from the collection's scale,
easiest first: Easy, Normal, Tricky, Hard, Extreme. A game with `n` tiers takes
the first `n`, and a name SHALL hold the same position in every game that has
it. A described game SHALL write them in its description's `tiers`; a game
without one SHALL call `tierNames(n)`, which SHALL refuse a count the scale
cannot name rather than return a short list.

#### Scenario: A new game declares its tiers

- **WHEN** a game with `n` tiers is implemented
- **THEN** its description lists the first `n` names of the scale, with
  Unreasonable last when its hardest tier can require Search, and a game
  without a description calls `tierNames(n)` or `tierNames(n, { search: true })`

#### Scenario: A count past the scale

- **WHEN** `tierNames` is asked for more names than the scale holds
- **THEN** it throws, since a short list would leave the guards covering fewer
  tiers than the game has

### Requirement: Unreasonable is declared and never issued by position

`Unreasonable` SHALL NOT be issued by position. It is the name `engine-hints`
reserves for a tier whose boards can require Search, and a game takes it by
declaring that of its hardest tier: a described game names that tier
Unreasonable in its description, and a game without one calls
`tierNames(n, { search: true })`, which replaces the top name. The guard on
tier names SHALL NOT be read as evidence that a tier searches: it checks the
shape of the list.

#### Scenario: A two-tier game whose harder tier backtracks

- **WHEN** a game has two tiers and its harder one can require Search
- **THEN** its tiers are Easy and Unreasonable

#### Scenario: A top tier that is a bounded tactic

- **WHEN** a game's hardest tier never requires Search
- **THEN** it is never named `Unreasonable`, however many tiers the game has

### Requirement: A game overrides the scale only by declaring why

An override of the scale SHALL be declared by the game, with its reason, in the
change that needs it. Its exemption from the guard SHALL be derived from a
declaration the game makes for its own reasons and SHALL NOT be a roster.

#### Scenario: A game's tier names drift from the scale

- **WHEN** a game names a tier off the scale, or out of position, and declares
  no override
- **THEN** the cross-game guard fails, naming the game and the list it should
  have used
- **AND** the game adopts the scale or declares an override, and the guard is
  not relaxed

### Requirement: A tier's name is not part of any encoding

A change to a tier's name SHALL NOT change any board, tier index, params
encoding or generated puzzle. The encoding carries a tier's index, so a game ID
or a saved game decodes to the same board and the same tier index whatever the
tier is called.

#### Scenario: A game ID written before a tier was renamed

- **WHEN** a game ID or a save written under a tier's old name is decoded
- **THEN** it names the same board and the same tier index

### Requirement: A cross-game guard asserts that tiers bind

A cross-game guard SHALL require that a board dealt from a preset whose tier
the contract can read solves at that tier and at no lower one. It SHALL be
keyed on the presets a player can pick, each at its own tier, and never on a
tier written onto another preset.

#### Scenario: A generator downgrades a tier

- **WHEN** a generator accepts a board its lower cap already solves, for a
  preset the menu labels with the higher tier
- **THEN** the guard fails, naming the game, the preset and the caps it found

#### Scenario: A contract's capped solve is wider than the tier it names

- **WHEN** a game's `solveAtCap` omits a bound its generator's acceptance rule
  applies, so boards of a higher tier solve at a lower cap
- **THEN** the guard fails, though the game deals correct boards and every test
  it owns passes

#### Scenario: A hard tier on the smallest preset

- **WHEN** a tier is one no preset of that size carries
- **THEN** the guard asserts nothing of it: that `validateParams` accepts a
  params record is not evidence that a board can carry the tier in it

### Requirement: Shared generation machinery is argued from economy

A proposal to move a game's generate-and-strip loop into shared machinery SHALL
argue from the per-game code it removes. It SHALL NOT argue that the move is
needed for guess-free or on-tier generation, which the tier-binding guard
asserts of the boards whatever loop dealt them, and it SHALL run that guard's
sweep again rather than quote a figure.

#### Scenario: A generator adopts shared machinery

- **WHEN** a game moves its generation onto shared machinery
- **THEN** the tier-binding guard still asserts that its boards need the tier
  their preset claims

### Requirement: The midend throws when deduction runs out below Unreasonable

When a game's `hint()` refuses with `DEDUCTION_EXHAUSTED` and the board's tier
is not named `Unreasonable`, a game with no tiers included, the `Midend` SHALL
throw an error naming the game, the move, the tier and the board's full id,
and SHALL NOT return the refusal. Such a board was promised to solve by
deduction, so the refusal's sentence would be false of it.

#### Scenario: A board pinned below the tier it needs

- **WHEN** a board is loaded by an id that pins a tier whose rules run out
  before it is solved, and the player follows the hint to that point
- **THEN** the midend throws, and the player never reads `DEDUCTION_EXHAUSTED`

#### Scenario: An Unreasonable board runs out of deduction

- **WHEN** the hint runs out of deduction on a board whose tier is named
  `Unreasonable`
- **THEN** the midend returns `DEDUCTION_EXHAUSTED` as a refusal and throws
  nothing

### Requirement: A loaded board whose id states no tier takes the lowest tier that solves it

When the midend loads a tiered game's board from a `params:desc` id or a save
whose params string cannot tell tiers apart, as upstream's game IDs cannot, it
SHALL load the board at the lowest tier at which the game's own `solveAtCap`
solves it. When no tier solves it, the decoded params SHALL stand.

#### Scenario: A shared board reloads at the tier it was dealt at

- **WHEN** a tiered game deals a board at a tier other than its default, and the
  board is loaded by the id offered for sharing it
- **THEN** the midend reports that tier, and the hint runs at it

### Requirement: A pinned tier is kept or raised and never lowered

When a loaded board's params string pins a tier, the midend SHALL keep that
tier if the board solves at it, and otherwise SHALL raise the board to the
lowest tier above it at which it solves. A pinned tier SHALL NOT be lowered,
and one that permits search SHALL be kept without solving. When no tier
qualifies, the decoded params SHALL stand.

#### Scenario: A pinned tier above the one the board needs

- **WHEN** a board is loaded by an id that pins a tier at which it solves,
  above the one it needs
- **THEN** the midend reports the pinned tier

#### Scenario: A pinned tier below the board's is raised

- **WHEN** a board is loaded by an id or a save whose params pin a tier at which
  the board does not solve
- **THEN** the midend reports the lowest tier above it at which the board
  solves, and the hint runs at it

### Requirement: Narratable-deduction generation policy

Every board a **logic** game generates for a non-`Unreasonable` tier SHALL be
solvable by the *same* narratable techniques that game's explained hint
teaches. A hint SHALL NOT fall back to a generic, unexplained step for a
deduction its techniques do not cover (`engine-hints`, "A hint step always
names a technique, with no un-narrated fallback").

#### Scenario: A generated board is solvable by the taught techniques

- **WHEN** a non-`Unreasonable` board is generated for a logic game that has
  adopted the policy
- **THEN** the game's narratable techniques solve it to completion with no
  guessing and no un-narrated fallback deduction

### Requirement: A rejecting generation gate is measured before it is adopted

A generation gate that rejects boards SHALL be adopted only after measuring
that its rejection rate does not make a size or difficulty tier unfillable or
materially slow "New Game". A game that redefines "solvable" as "narratably
solvable" SHALL have its tiers re-graded afterward, since that can shift a
tier's character. A gate SHALL NOT be refused for changing which boards the
game generates.

#### Scenario: A costly rejection gate is measured before adoption

- **WHEN** a game would adopt a generation gate that rejects non-narratable
  boards
- **THEN** its rejection rate and difficulty-tier grades are measured first
- **AND** if rejection would thin a size/tier or materially slow generation,
  the game narrates the deduction honestly instead of rejecting

### Requirement: An Unreasonable tier is the one exemption from the narratable policy

An explicitly named `Unreasonable` tier SHALL be the one sanctioned exemption.
The policy SHALL NOT forbid that tier to require guess-and-backtrack, to keep
a minimized backtracking oracle for uniqueness, or to give a non-deductive
hint on its boards. Movement and objective games, which have no deductive
"why", are outside the policy: their hints are heuristic or `aux` walks, and
there is no solver to unify.

#### Scenario: Unreasonable is exempt

- **WHEN** a game ships an explicitly named `Unreasonable` tier
- **THEN** that tier requiring a guess, and its hint being non-deductive
  there, do not violate this policy

### Requirement: A difficulty tier binds the board it generates

A game offering more than one difficulty SHALL NOT generate, at any tier above
the easiest, a board that its own solver can complete at the tier below. The
acceptance gate SHALL therefore test both directions, solvable at the
requested tier and not solvable one tier down, rather than only the first. A
setting that does not bind is a player-visible defect and not a difficulty
curve: the player chose the tier.

#### Scenario: A board generated above the easiest tier needs that tier

- **WHEN** a board generated at a tier above the easiest is solved at the tier
  below it
- **THEN** the solver does not reach a solution
- **AND** solving it at its own tier does

#### Scenario: A game that cannot grade says so

- **WHEN** a game's tiers are not a strict hierarchy of deductions, so
  "solvable one tier down" is not a meaningful test
- **THEN** that is recorded in the game's specification with its reason,
  rather than left as an unbinding setting

### Requirement: An unbindable tier is refused, not silently downgraded

A game SHALL refuse to generate where its parameters admit no board that
requires the requested tier, reporting it through parameter validation, rather
than quietly producing a board of some other difficulty. The refusal SHALL
apply to generation only, so that a saved game or a game ID carrying its own
description still loads. Substituting a neighboring tier gives the player a
difficulty other than the one asked for, without telling them.

#### Scenario: A size that cannot support a tier refuses it

- **WHEN** a full, generation-capable parameter set requests a tier no board
  of that size requires
- **THEN** parameter validation rejects it, naming the constraint
- **AND** the same parameters are accepted when a description is supplied
  instead

### Requirement: A generator never settles for a lower tier

A generator SHALL NOT itself settle for a lower tier, whether from a table of
sizes, after a count of tries, or by excusing small boards from its tier gate:
it deals the tier asked for or exhausts its retry bound. A game found still to
cap or downgrade a tier silently SHALL be recorded as a known deviation with
the reason, and SHALL converge on this rule when it is revisited.

#### Scenario: A generator asked for an absent tier does not deal another

- **WHEN** a generator is called directly at a size and tier that parameter
  validation refuses
- **THEN** it exhausts its retry bound and throws
- **AND** it never returns a board of a lower tier

### Requirement: A refusal that claims absence rests on a count

A refusal of a tier at a size claims that no such board exists, and SHALL rest
on a count of the generator's tries at that size and tier, recorded where the
refusal is written. A count that finds none says only that such boards are
rarer than the count could see.

#### Scenario: A refusal is written

- **WHEN** a game refuses a size and tier as having no board
- **THEN** the count of the generator's tries that found none is recorded
  beside the refusal

### Requirement: A tier probe runs on state uncontaminated by earlier candidates

A generator's check that the tier below cannot solve a candidate SHALL run on
solver state initialized for that candidate alone, and SHALL NOT leave state
behind that affects later candidates. A probe sharing a solver scratch that is
reused or retained across a generation run answers about the leftover position
and not the puzzle, and makes which boards ship depend on the gate's own side
effects.

#### Scenario: The probe's verdict is about the puzzle

- **WHEN** a generator tests a candidate against the tier below
- **THEN** the solver's scratch state carries nothing from any previous
  candidate
- **AND** the probe leaves no state that changes the next candidate's outcome

### Requirement: A difficulty-capped solver is monotone in its cap at every tier

A solver that accepts a difficulty cap SHALL be monotone in it: a board
solvable with the ladder capped at difficulty `d` SHALL be solvable at every
cap above `d`. This SHALL be asserted for **every** game declaring a
difficulty contract, by a single cross-game guard, rather than per game by
hand. The property is a statement about what a difficulty tier means.

#### Scenario: A capped run succeeds where an uncapped run fails

- **WHEN** a game's solver solves a board with its ladder capped at the
  easiest tier but fails the same board with the ladder uncapped
- **THEN** the cross-game monotonicity guard fails, naming the game and seed
- **AND** the solver is fixed: no declaration excuses the game from the guard

### Requirement: A non-monotone solver is repaired, never declared

A solver found non-monotone SHALL be repaired, and the difficulty contract
SHALL offer no way to declare it so. Every technique is sound and a higher cap
only adds some, so a board that fails at a higher cap convicts a technique or
a check.

#### Scenario: A game declares itself non-monotone

- **WHEN** a game's solver is found to fail at a higher cap what it solves at
  a lower one
- **THEN** its contract has no field to say so, and the guard fails until the
  cause is found and repaired
- **AND** the game is never silently skipped

### Requirement: The monotonicity guard samples enough boards to catch its defect

The guard SHALL sample **enough boards per tier to catch the defect it
names**, and that sample size SHALL be established by confirming that the
guard fires on a solver known to be non-monotone, not chosen by judgment. That
sample SHALL be walked on every push. The per-commit hook MAY walk the first
board of each tier alone, which still fails a solver that is non-monotone on
every board.

#### Scenario: A defect shows on most boards of a tier and not all

- **WHEN** a solver fails at a higher cap on most, and not all, of the boards
  of its easiest tier
- **THEN** the guard's sample per tier is the size at which it was seen to
  fail on that solver

#### Scenario: The first board of a tier is one the defect spares

- **WHEN** a commit makes a solver non-monotone on most boards of a tier, and
  the first board of that tier is not one of them
- **THEN** the per-commit hook passes, and the run on the push fails

### Requirement: Only a tier named Unreasonable requires Search

A tier whose boards can require Search SHALL be named `Unreasonable`, and no
other tier name SHALL require it. A tier whose boards the game's hint finishes
SHALL NOT be named `Unreasonable`, however long the way.

#### Scenario: A tier that can require guessing says so in its name

- **WHEN** a game's generator can emit, at a given tier, a board whose solution
  needs a propagating trial
- **THEN** that tier is named `Unreasonable`

#### Scenario: A hardest tier that only takes longer

- **WHEN** a game's hint finishes the boards of its hardest tier, by more steps
  than those of the tier below
- **THEN** that tier has the scale's next name, as Lamps' has Hard

### Requirement: A propagating trial on a hard tier moves up or renames the tier

A game whose hard tier ships a propagating trial SHALL NOT delete the tier.
Where a tier named `Unreasonable` sits above the rung's tier, the rung SHALL
move up to it and the lower tier be re-graded by what remains. Where the
rung's tier is the game's top tier, it SHALL be renamed `Unreasonable`. Where
emptying the tier would leave it the technique set of the tier below, so that
it generates nothing, the game SHALL first build the missing deductive rung
and re-grade, then move the trial up.

#### Scenario: The trial sits on the game's top tier

- **WHEN** a game's top tier ships a propagating trial
- **THEN** that tier is renamed `Unreasonable`, and is not deleted

### Requirement: A name is dropped only from a tier that generates nothing

The rule against deleting a tier is about tiers that name boards. A name SHALL
be dropped from the tier list only where a rename would leave an ordering a
player cannot read because a name above it belongs to a tier that generates
nothing, one already refused at generation on a measurement. Its encoded
difficulty character SHALL still decode and round-trip, so that no existing
game ID or saved game changes meaning, and the refusal SHALL keep its reason.

#### Scenario: A game ID names a tier whose name was dropped

- **WHEN** a game ID carries the difficulty character of a tier dropped from
  the list
- **THEN** it still decodes and round-trips, and nothing a player could
  previously play is removed

### Requirement: A tier list has one definition per game

A tier list SHALL have one definition per game, read by the preset menu, the
difficulty contract and the custom-params dialog alike. Dropping a
name from a declared tier list drops whatever cross-game guard iterates that
list, so a game that shortens its list SHALL re-establish the lost guarantee in
its own tests: at minimum, that the undeclared tier's difficulty character
still round-trips.

#### Scenario: A tier is renamed

- **WHEN** a game renames a tier
- **THEN** the preset menu and the custom-params dialog show the new name
  together, because both read the one list

### Requirement: A moved rung leaves its old tier generable

A rung that moves SHALL be shown to leave its old tier still generable, at
every size the game offers, before the move is called done. A size and tier
pair that becomes ungenerable SHALL be refused by `validateParams` with a
reason and SHALL NOT be silently downgraded.

#### Scenario: Moving a trial rung up leaves the tier below still generable

- **WHEN** a propagating rung is moved off a tier to the game's `Unreasonable`
  tier
- **THEN** every size the game offers still generates at the vacated tier, or
  that size/tier pair is refused by `validateParams` with a reason the player
  can read: the tier is never left silently unreachable, and never quietly
  downgraded to another difficulty

### Requirement: A generator that runs out of tries is answered, not thrown

Where a deal finds no board before its deadline, or a count of the
generator's own runs out, the engine SHALL report it to the caller as a sentence a
player can be shown, and SHALL leave the board in play, and the parameters it
was dealt at, as they were. Either says that no board was found, which is an
answer about the parameters and not a fault. The sentence SHALL say that the
tier may be rare or may be absent, and SHALL NOT assert either, since the
generator cannot tell them apart.

#### Scenario: A deal that finds no board keeps the one in play

- **WHEN** a type is chosen whose generator finds no board before the deadline
- **THEN** the player is shown a sentence saying no puzzle of that type was
  found
- **AND** the board that was on screen is still in play
- **AND** the type shown as chosen is that board's

#### Scenario: A seed that finds no board is refused like any other id

- **WHEN** a game ID carrying a seed is loaded and its generator finds no
  board before the deadline
- **THEN** loading returns the same sentence, as it returns any other refusal

### Requirement: Only an exhausted retry bound is answered

Parameter validation SHALL remain where a counted absence is reported: the
answer to an exhausted retry bound covers only what validation does not name.
Any other error a generator throws SHALL propagate.

#### Scenario: A fault is not mistaken for an answer

- **WHEN** a generator throws anything other than its exhausted retry bound
- **THEN** the error propagates to the caller

### Requirement: Every generate-until-success loop is bounded by the shared retry limit

Every generate-until-success retry loop in a game generator SHALL be finitely
bounded, and the bound SHALL come from the shared `engine/contract/retry-limit.ts`
helper rather than a hand-rolled counter, so every loop reports failure the
same way: `RetryLimitExceeded`, naming the loop and the tries it made. A loop
whose only termination argument is probabilistic counts as unbounded. Fixpoint
solvers, and loops that terminate by a stated monotone-progress argument, are
exempt.

#### Scenario: A runaway generator fails fast instead of orphaning a worker

- **WHEN** a game generator's retry loop is given an input for which it never
  reaches success (a porting divergence, or params that admit no puzzle)
- **THEN** it throws `RetryLimitExceeded`, naming the loop, after a finite number
  of attempts rather than looping forever, so the worker returns control (and can
  be torn down) instead of becoming an uninterruptible orphan

### Requirement: An exhausted retry limit throws, or hands over to a bounded recovery

Exhaustion of a retry limit SHALL either throw, or transfer to a recovery path
that is itself bounded. Throwing is the default, and cannot alter a seed that
converges. Recovery SHALL be preferred where the algorithm already has such a
path, since a cap that throws turns a rare but legal seed into a failed puzzle
where recovery makes it a slower one.

#### Scenario: A stalled loop recovers rather than failing the puzzle

- **WHEN** a retry loop has a natural recovery path and stops making progress
  (Net's loop-fixing rounds ceasing to reduce the loop-square count)
- **THEN** it takes that recovery path (a full reshuffle) once the stall is
  detected, bounded by an outer `retryLimit`, so the player gets a slower puzzle
  rather than an error

### Requirement: The gate holds every open loop that draws randomness to a stated bound

A loop under `src/games/` or `src/engine/` whose header does not count (a
`while`, a `do…while`, or a `for` missing its condition or its incrementor) and
which draws from the RNG SHALL either call a `retryLimit` guard once per pass,
or be listed in a ledger with what ends it. The ledger SHALL be asserted equal
to the set of such loops the scan finds unguarded, in both directions. A
deterministic open loop is outside this requirement: the first test to reach
one that never ends finds it.

#### Scenario: A generator's guard is removed

- **WHEN** the call to a `retryLimit` guard is removed from a retry loop that
  draws from the RNG, whatever file it is in and whether the loop is
  `for (;;)`, `while (true)`, `do…while` or `while (!generate(rng))`
- **THEN** the gate fails in its source-scan pass, naming the loop by file,
  function and line

#### Scenario: A ledger entry outlives its loop

- **WHEN** a ledgered loop is deleted, renamed with its function, or given a
  guard
- **THEN** the gate fails until the entry is removed

### Requirement: The open-loop scan keys on shape and references

The open-loop scan SHALL key on the loop's shape and on references, not on a
file name or a list of games: an RNG is a declaration typed `RandomState` or
initialized from a function declared to return one, a draw is followed through
local functions and relative imports, and a guard is a variable initialized
from the `retryLimit` that `engine/contract/retry-limit.ts` exports.

#### Scenario: A deal lives in a file not named for generation

- **WHEN** a game's retry loop sits in its state or solver module
- **THEN** the scan finds it by its shape and its draw, as it finds one in a
  generator module

### Requirement: The open-loop scan runs in the source-scan pass and carries its known positives

The open-loop scan SHALL run in the gate's source-scan pass, and SHALL carry
its own known positives: a bare loop of each open shape that it finds, and a
guard that is not the loop's own that it refuses.

#### Scenario: A loop borrows another loop's guard

- **WHEN** the scan is given an open loop that draws from the RNG and whose
  only guard call belongs to a nested loop or function
- **THEN** it reports the loop as unguarded

### Requirement: A loop that deals a whole board again takes the guard, and the ledger is for the rest

A loop that deals a whole board again until one is acceptable SHALL take the
guard, a loop that only rejects an already-solved shuffle included. A ledger
entry is for a loop that uses something up each pass, that counts for itself,
or that is rejection sampling for a single item; for the last, the reason SHALL
say what keeps an acceptable draw on offer. A default-budget guard SHALL NOT be
put on per-item rejection sampling, because a legal board can exhaust it.

#### Scenario: A loop rejects a shuffle that is already solved

- **WHEN** a generator shuffles a whole board again until it is not solved
- **THEN** the loop takes a `retryLimit` guard, and a ledger entry does not
  excuse it

#### Scenario: A new game samples a free square by rejection

- **WHEN** a generator draws a square until it finds one not taken, in an open
  loop
- **THEN** the gate fails until the ledger says what keeps a free square on
  offer

### Requirement: A board that comes solved is dealt again

Where a generator hands over a board that is solved before a move, the engine
SHALL deal again from the same random stream, and SHALL do so for every game
with no check in the game. Where a bounded run of deals all come solved, it
SHALL answer as for a generator that ran out of tries.

#### Scenario: A layout of one rectangle is not handed to the player

- **WHEN** a 3×3 Rectangles board is dealt and the generator's layout is a
  single rectangle, whose one number leaves nothing to draw
- **THEN** the board the player is handed is another, with a move to make

#### Scenario: A size whose every board comes solved finds no board

- **WHEN** every board a generator hands over at some parameters is solved
- **THEN** the player is shown the sentence for a deal that found no board,
  and the board in play stays

### Requirement: A deal is bounded by one deadline, the same in every game

The engine's deal SHALL arm one wall-clock deadline, of the same length in
every game and at every size, and a retry loop that states no count SHALL give
up when it passes and not at a count of tries. A generator SHALL NOT state a
budget for its deal. The length is weighed between two waits: a size with no
board answers after the whole of it, and a tier found once in `m` seconds runs
it out with chance `e^(-length/m)`.

#### Scenario: A size with no board is answered after the same wait in any game

- **WHEN** the app deals a type whose generator never finds a board, in a game
  where a try takes microseconds and in one where it takes milliseconds
- **THEN** each is answered with the sentence for a deal that found no board
  when the deadline passes
- **AND** neither generator states how many tries it may make

#### Scenario: A board rarer than the house count is dealt

- **WHEN** the app deals a type whose board is found once in more tries than
  a generator called directly is allowed, and within the deadline
- **THEN** the board is dealt

#### Scenario: The deadline ends a deal and never chooses its board

- **WHEN** a seed's deal ends with a board under one deadline
- **THEN** it ends with the same board under any longer one, and with the same
  board where the generator is called directly and its count allows
- **AND** a deadline that passes first deals no board, and never an earlier one

### Requirement: A generator called directly is bounded by a count

Where no deal armed a deadline, a retry loop that states no count SHALL give
up after the house count of tries, and SHALL read no clock, so that what a
test or a census is answered does not depend on the load on the machine. A
test that deals a board known to be rarer than that SHALL raise the count for
that deal, and SHALL NOT arm a deadline to find it.

#### Scenario: A test's deal does not fail for a busy machine

- **WHEN** a test calls a generator directly on a machine too busy to finish
  the deal within the app's deadline
- **THEN** the deal ends as it does on an idle machine: with its board, or at
  the house count of tries

#### Scenario: A test deals a cell known to be rare

- **WHEN** a test pins that a size deals its tier, and a board there is found
  once in more tries than the house count
- **THEN** the test raises the count for that deal, in one place the engine's
  test helpers share, and the game's generator states no number for it

### Requirement: A generator's board depends only on its params and its random state

The board `newDesc` returns SHALL depend on nothing but its params and the
random state it is handed: called again with the same params and a state at
the same point of its stream, it SHALL return the same description and the
same aux. A generator SHALL take every random choice from that state, and
no clock, no other source of randomness and nothing an earlier deal left
behind SHALL choose its board. The promise is of one build: a change to a
generator may change the board a seed deals.

#### Scenario: A game ID carrying a seed opens one board

- **WHEN** a `<params>#<seed>` game ID is loaded twice in one build, and each
  load finds a board
- **THEN** both loads show the same board
- **AND** Solve is handed the same aux on each

#### Scenario: A generator that draws again draws on

- **WHEN** a generator throws a candidate away and draws another, or one of
  its stages runs out and the stage before it is drawn again
- **THEN** the next draw continues the stream it was handed, so the board it
  ends on is still the seed's

#### Scenario: A generator keeps what it computed between deals

- **WHEN** a generator memoizes a value across calls, and the same params and
  seed are dealt before and after a deal of another board
- **THEN** both deals return the same description

#### Scenario: A change moves the board a seed deals

- **WHEN** a change to a generator makes a seed deal a different board
- **THEN** nothing a player holds is broken, since a saved game and a shared
  game ID carry the description

### Requirement: A count on a retry loop is the algorithm's and not a budget

A retry loop SHALL state a count of its own only where the number is part of
the algorithm: a stage that hands over to the next when it is spent, or a
maximum the board itself sets. Such a count SHALL apply whether or not a
deadline is armed, and the loop SHALL give up at the deadline as well. A count
sized from how rare a board is, or from how long giving up takes, is a budget
and SHALL NOT be stated.

#### Scenario: A stage hands over at its count under a deadline

- **WHEN** a generator draws its boards in stages, and a stage's run-out is
  caught and answered by drawing the stage before it again (Loopy's boards on
  one patch of an aperiodic tiling)
- **THEN** the stage gives up at its count while the app's deadline is armed,
  as it does when the generator is called directly

#### Scenario: A new generator's deal-again loop states no number

- **WHEN** a new generator deals a whole board again until one is good
- **THEN** its guard is given a label and no count

### Requirement: The tier gate's cost is measured in seconds, by its worst case

The cost of the tier gate's extra solver run, and of the rejections it causes,
SHALL be measured in seconds a board, by the worst case over repeated seeds
and not the median: a deal that a legal seed can carry past the deadline turns
a rare puzzle into a visible failure.

#### Scenario: A gate's cost is weighed

- **WHEN** the time a gated generator takes over a board is measured over
  repeated seeds
- **THEN** the largest seen is what is set against the deal's deadline, and
  not the median

### Requirement: A rare tier is dealt under the deadline

A tier or size that is merely *rare* or slow SHALL NOT be refused: it is
generated by retrying under the engine's deadline, and the game states no
bound for it. A size SHALL be refused only where no board exists, shown by a
count or a proof ("A refusal that claims absence rests on a count"), or for a
structural limit such as memory or an encoding, and never by a bound drawn
from deal times or acceptance rates.

#### Scenario: A rare tier that deals promptly is dealt

- **WHEN** a size has boards at a tier that the generator finds only after
  many tries, each try taking a small fraction of a second in total
- **THEN** the app's deal keeps trying and deals a board that needs that tier
- **AND** the generator states no count of tries for it

#### Scenario: A rare tier that takes seconds is dealt

- **WHEN** a size has boards found once in a measured number of tries, taking
  seconds or minutes a board, or that the deal gives up on more often than it
  finds
- **THEN** parameter validation accepts it when a board is to be dealt
- **AND** the deal runs out only where the deadline passes first

### Requirement: A strip is asked within the engine's dealing budget

The engine SHALL ask a strip's questions within one budget of positions, the
same in every game and well under any game's own. It SHALL hand a strip only
a candidate the search proves within that budget, and SHALL ask a stripped
candidate once more before keeping it.

#### Scenario: A strip stops where the dealing budget does

- **WHEN** a board the game's own budget would strip bare is stripped by the
  engine's deal
- **THEN** the board dealt shows as much as the search needs to prove one
  answer within the dealing budget

#### Scenario: A candidate the search cannot prove is not stripped

- **WHEN** a candidate needs more positions than the dealing budget
- **THEN** it is thrown away with nothing taken from it

#### Scenario: A strip that leaves a second answer is thrown away

- **WHEN** a game's strip leaves a board with two answers
- **THEN** the engine does not deal it

### Requirement: A game that searches has a tier for each deduction and Unreasonable above them

The engine SHALL give a game whose top tier is the search's its tiers from
its description's `tiers` (`searchTiers`), which SHALL end in Unreasonable
or be refused: a difficulty field, and a contract that asks the game's
deduction below Unreasonable and its search there. `searchTierSegment` SHALL
write a tier as `d` and the first letter of its name, in the full form only,
and SHALL leave a string with no `d` at the game's `defaultParams` tier, which
SHALL be Easy.

#### Scenario: One deduction is Easy and Unreasonable

- **WHEN** a game asks for the tiers of one deduction
- **THEN** they are Easy and Unreasonable, written `de` and `du`

#### Scenario: A second deduction is Normal, and Unreasonable keeps its letter

- **WHEN** a game asks for the tiers of two deductions
- **THEN** they are Easy, Normal and Unreasonable, written `de`, `dn` and `du`

#### Scenario: A board is solved at the tier its deduction first finishes it

- **WHEN** a board's deduction finishes it at the second tier and not at the
  first, and its search says one answer
- **THEN** the contract says unsolved at Easy and solved at Normal and at
  Unreasonable

#### Scenario: A string that states no tier

- **WHEN** a game on these tiers decodes `7x7`, or `7x7dn` where it has no
  Normal
- **THEN** the first reads as Easy, the tier its default params hold, and the
  second is refused as a letter the tag does not list

### Requirement: The engine counts a searching game's answers up to two, within a budget of positions

`searchAnswers` SHALL count a board's answers up to two by trial and error
over the game's own deduction, and SHALL say the one answer, several, none,
or out of reach, where its budget ran out first. The budget SHALL be counted
in positions and never in time, so a board is kept or refused alike on every
machine. The game SHALL supply the board as dealt, its deduction, which
reports a contradiction, what to assume where that stops, each answer under
one assumption only, and its budget.

#### Scenario: The budget runs out with one answer in hand

- **WHEN** a search has found one answer and still has a position to try when
  its budget is spent
- **THEN** it says out of reach and not one answer, since a second is not
  ruled out

#### Scenario: A board the deduction finishes

- **WHEN** the game's deduction finishes the board as dealt, and the budget
  is one position
- **THEN** the search says one answer, having tried that position alone

#### Scenario: A contradiction is not an answer

- **WHEN** every way of the one assumption a search makes ends in a
  contradiction
- **THEN** the search says none

### Requirement: One search answers a board for everything that asks

A game on the search's tiers SHALL take a board's answer from one search
wherever one is asked for: the contract at Unreasonable, solved for one
answer, impossible for none and unsolved otherwise; `findMistakes`; and Solve,
save on a board whose deal recorded its answer. `answerCache` SHALL keep each
board's answer, searched once, by the part of the state no move replaces, so
the search SHALL NOT read the player's entries. The deal asks the same search
afresh and never the kept answer.

#### Scenario: A board whose search runs out does not load as Unreasonable

- **WHEN** a pasted board's deduction stops short and its search spends the
  game's budget
- **THEN** the contract says unsolved at every tier, and the board is refused
  as one with no single answer

#### Scenario: The mistake check after each move searches once

- **WHEN** `findMistakes` is asked after each of several moves on one board
- **THEN** the search ran for the first and its answer is read for the rest

### Requirement: Solve from the search shows the one answer or says which it lacks

`solveFromAnswer` SHALL make a game's Solve from a search's verdict, at any
tier: the game's solve move of the one answer, and otherwise a refusal,
`MULTIPLE_SOLUTIONS` for several, `NO_SOLUTION` for none and
`PUZZLE_NOT_REASONABLE` where the budget ran out. A game on the search's tiers
SHALL answer `solve` through it.

#### Scenario: Solve on an Easy board

- **WHEN** Solve is asked on a board the game's deduction finishes, whose
  deal recorded no answer
- **THEN** the move is of the search's answer, the same one the mistake check
  reads, and not of a second solve by deduction

#### Scenario: A board with two answers

- **WHEN** `solveFromAnswer` is handed a verdict of several
- **THEN** Solve is refused with "This puzzle has more than one solution, so
  there is no single answer to show."

### Requirement: The engine deals the Unreasonable board of a game that searches

A game whose difficulty contract is the search's tiers SHALL deal its
Unreasonable boards through the engine's deal, and SHALL hold no retry loop
for the tier. The engine SHALL keep a candidate only where the game's
deduction stops short of it and the game's search proves it has one answer.
The game SHALL supply how a candidate is drawn, its deduction, its search,
and a strip where it has one.

#### Scenario: A candidate is kept only with one answer that deduction stops short of

- **WHEN** a game's draw hands the engine a candidate its deduction finishes,
  one its search finds two answers for, and one with a single answer that the
  deduction stops short of
- **THEN** the third is the board dealt

#### Scenario: A size with no such board runs the deal's bound out

- **WHEN** no candidate a game draws at some parameters has the tier
- **THEN** the deal gives up at the bound every deal is under, and is
  answered as a generator that ran out of tries is

#### Scenario: A game with a middle tier deals its top one through the engine

- **WHEN** a game whose contract is the search's tiers, two of them or three,
  deals an Unreasonable board at its first preset that allows one
- **THEN** the engine's deal is what dealt it

### Requirement: A described game names its tiers once, in its description

A game whose description states `tiers` SHALL write its tier names there and
nowhere else: its difficulty field SHALL take its choices from the compiled
module's `tiers`, the search's tier included, and a game with one tier SHALL
offer no difficulty field. A guard over every compiled module SHALL fail
where a game's menu differs from its description's tiers, its population
derived from the modules and not listed.

#### Scenario: A menu passed a list of its own

- **WHEN** a described game's difficulty field offers names its compiled
  `tiers` do not hold, or in another order
- **THEN** the guard fails, naming the game

#### Scenario: A description renamed

- **WHEN** a description's tier is renamed on the scale
- **THEN** the menu shows the new name with no other edit

### Requirement: Code names a tier by its description's name

A described game's compiled module SHALL export `TIER`, each tier's index by
its name in lower case, and `SCALE` the same for each of its other scales. A
game's code SHALL read a tier's index from it: a `DIFF_*` constant holding one
SHALL be named for the tier it holds, and none SHALL write the index as a
number. A source scan SHALL fail a constant that does either.

#### Scenario: A constant holds one tier under another's name

- **WHEN** a game declares `DIFF_TRICKY = TIER.normal`
- **THEN** the scan fails, naming the constant and the tier it holds

#### Scenario: A tier is removed from a description

- **WHEN** a description drops a tier that a game's code still names
- **THEN** the game no longer typechecks

### Requirement: No parameter or tier deals an unchecked board

No game SHALL offer a parameter or a tier that switches its generator's checks
off: a board that needs trial and error SHALL be dealt only at a tier named
Unreasonable, and every board dealt SHALL have one solution.

#### Scenario: A game ID an earlier build dealt with its checks on

- **WHEN** a desc in `src/guards/__fixtures__/old-ids.json` is loaded
  under the params string it is listed under
- **THEN** the params pass as a written board's do and the desc loads; the
  corpus holds no board with several answers
