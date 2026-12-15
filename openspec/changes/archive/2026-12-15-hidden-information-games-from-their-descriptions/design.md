## Context

Filed 2026-12-14 at `fb85ee884` (this change's baseline), when
`untangle-from-its-description` was archived, as the route's task 1.6
(`describe-the-whole-catalog/design.md` § "The order"). The route's
`gaps.md` § "Hidden information" was read at `fd9ed95f9` (2026-11-28) and is
superseded by § "The gap list (1.1)" here.

The premise all four break: a fill board's answer is what the clues alone
give. `engine/fill/answer.ts` judges `status` by the rules, finds the answer
for mistakes by the ladder or the search, and solves by the deal's `aux` or
the ladder. Here the answer is dealt into the desc and the clues come later,
one a probe. Each description says so (`freedom: { kind: query }`), and
nothing reads it.

## Goals / Non-Goals

**Goals:**

- Each of the four played from its description, its directory holding no
  TypeScript but tests.
- The family judged by `docs/descriptions.md` § "Judging a family moved onto
  its description", against a worktree of the baseline.

**Non-Goals:**

- A model of what the player knows beyond the clues revealed so far. Each
  description already states a probe's response as a clue kind, so the clues
  revealed are what the player has found out.

## The rules

The route's design.md § "What every group does", unchanged: a game a
commit, run in the app before it is done; every capability adoptable, tested
on a fixture of its own with a plant for `npm run probe`; a game may change
to fit the engine, never significantly worse, each difference listed in its
flip's task and in § "What each flip changed for a player"; a flip moves the
game's tests to its `cases.yaml` and updates the guides for what it added; a
deal timed near the bar is timed on 100 seeds.

No new game is added (the route's rule leaves it to a group that moves
several).

## The gap list (1.1)

Read at the baseline from source, one reader two games, nothing run. Paths
are under `src/games/<game>/` and `src/engine/`. *Met* names what does it;
*New* names a concept. Each flip reads its game's entry again against the
tree it starts from.

### Shared

New:
- **S1. An answer held in the desc**, obfuscated as all four write it
  (`game-id/obfuscate.ts`), never read by the ladder or a live error. A
  segment of `fill/desc.ts`'s, which has none that is masked.
- **S2. `status`, mistakes and Solve read that answer**: three switches in
  `fill/answer.ts`, not one.
- **S3. A probe move** that appends what it reveals to a clue kind, which
  undo takes back and a save replays. A `FieldClue` is fixed at the deal
  today, and `fillMoveOf` (`fill/notes.ts:144`) takes no such move.
- **S4. A hint whose move is a probe** where nothing is forced, and a walk
  that gains clues between plans (`fill/hint.ts`). The `hint` description
  key is planning-only.
- **S5. A count kept on the `Ui` and saved** (Mines' deaths, Blackbox's
  errors): `play.losses` does it for position games alone.

S1 and S2 are built (2.1a): the `held` id segment, `FillBoard.held`, and a
load-time solve that takes a held board as solved at any cap. Its one layout
is Black Box's (`places`); Mines, Guess and Wordguess each add theirs.

To settle at the first flip: how a born game with one tier writes it in an
ID (existing IDs name none: `unnamedTier`).

### Blackbox (2,134)

Met: slots, the clue at a slot, `beam` and `ahead`, the count rule, the
`ray` technique and its `steps:` words; a rim of slots on the board; ball
and cross painters, the sweep, two-valued cells, reveal-one, the win wave.

New, beside S1 to S5:
1. **The probe at a rim slot**: the clue appears at both ends, numbered in
   firing order, and re-flashes while held, or briefly by key
   (`index.ts:209`, `state.ts:379`, `render.ts:315`).
2. **An explicit check**, offered once the ball count is in range, as a
   corner button the cursor reaches (`index.ts:142,286`, `state.ts:487`).
   Without it the board is won by toggling until it says so.
3. **A wrong check shows one laser of evidence**, counts an error and
   clears on the next move (`state.ts:438`, `index.ts:92`).
4. **A whole row or column marked** from its rim slot (`index.ts:247,296`).
5. **A deal built a ball at a time**, keeping one answer with every slot
   probed, and an ID of several answers refused, within a budget
   (`answer.ts:38,53`). Whether `fill/search.ts` can count these layouts is
   not determined.
6. **The hint's search fallbacks**: a layout consistent with every laser,
   then the count-only balls, then "check" (`hint.ts:381,504,535`).
7. **A status line** of marks against a range, errors and the check
   (`index.ts:369`); `play.status` substitutes sizes alone.
8. **A range setting `N-M`** as one dialog field, with its grammar in the
   params `w#h#m#M#` (`index.ts:417`, `state.ts`), which `fill/game-id.ts`
   cannot read.

### Mines (2,681)

Met: the count clue, rules and ladder; flags and their sweep in principle
(`play.values`, `buttons`); `WxH` params, a count under the area; the
superseded desc, `timerHolds` and `flashLength` in the contract and midend,
though not in `fill/game.ts`.

New, beside S1 to S5:
1. **A probe on a cell that floods** from a zero (`index.ts:101`).
2. **Won when every safe cell is open**, flags or none, then flagged for
   the player (`state.ts` `isWon`, `index.ts:130`).
3. **A chord**: a press on a satisfied number opens its neighbors, with a
   preview only when it will act (`index.ts:176,345`).
4. **A death that is undone**: the board holds until Undo, flashes, holds
   the clock and is counted (`index.ts:155,486,533`).
5. **The answer dealt at the first probe**, round it, carried by the move
   and the superseding desc, with a desc before it (`generator.ts:392`,
   `index.ts:398,445`).
6. **A deal that perturbs the answer until the ladder finishes**
   (`generator.ts:88,314`, `solver.ts:345`); `deal/mend-walls.ts` is the
   nearest seam.
7. **Flags are no premise**: the hint reads the revealed clues and not the
   player's marks (`solver.ts:284`, `hint.ts:132`).
8. **Its hint words**, mostly built in TypeScript: region and number
   clauses, "the lower 3", multi-cell legs (`hint.ts:165-390`). Whether
   `says:` can express them is not determined.
9. **A status line** of flags, safe squares left, a death and the count
   (`index.ts:490`).
10. **Its art**: flag, mine, a color a digit, covered against opened cells,
    a broken number's tint (`render.ts:251`).
11. **Params**: at least nine more cells than mines, a percentage typed, and
    reading `X#`/`Y#` (`state.ts:175`, `index.ts:271`).

Desc forms to keep reading: `rN,u|a,<generator state>` before the first
probe, `x,y,m<hex>` after, and the bare `m<hex>` and `u<hex>` upstream
writes.

### Guess (2,427, with `mechanics/code-rows.ts`)

Met: the rules, the score predicate, the techniques and `noRepeats`, words
and callouts; a board clue with fields; rule-outs as the complement of
candidate notes, and a note that drops the answer as a mistake; number
settings, variations and named boards.

New, beside S1 to S4 (1 to 5 serve Wordguess too):
1. **Params not of a `WxH` board**: a row of slots, letter fields in any
   order, `b/B` and `m/M` pairs (`state.ts:150`).
2. **A probe scored against the answer and appended to the rows**: `means`
   compiles to a predicate, so the score needs a stated forward formula.
3. **Lost at the row limit**, with the answer shown, and Solve as the
   winning row (`state.ts:299`, `index.ts:520`).
4. **The working row**: select, type, step on, rub out, submit, and a status
   line saying why it cannot (`code-rows.ts:119`, `index.ts:189,416`).
5. **Scored rows stacked** with their pegs, the current row marked, the
   answer row (`render.ts:267,642`).
6. **Holds** carried into the next row (`index.ts:116,267`).
7. **Values whose count is a setting**: painters, a color keypad, letter
   labels (`index.ts:182`, `render.ts:519`); `play.values` and `pictures`
   are one per static value.
8. **A tap on either row sets note mode** (`index.ts:238`).
9. **The probe hint**: of the answers that fit every score, the guess with
   the smallest worst case within a budget, from the scores and not the
   player's notes (`hint.ts:321,492`).
10. **Refusals**: no transpose; colors at least slots without repeats; a
    blank allowed in a guess and never in the answer (`state.ts:180`,
    `index.ts:344`).

Row 9 matters: the first fitting answer needs up to nine guesses on the
standard board where today's choice needs six (`hint.ts:351`).

### Wordguess (1,501)

Met: the score predicate, callouts and step words; letters as typed values;
the word list (`generate/word-list/`, bundled, so offline); the contract's
`reference`.

New, beside Guess's 1 to 5 and S1 to S4:
1. **The answer drawn from the word list**, and an ID taking any accepted
   word (`state.ts:157`).
2. **A probe the list must hold** (`state.ts:208`).
3. **Hard mode**, a predicate over a guess and the earlier scores, in the
   dialog and not yet in the description (`state.ts:217`).
4. **A refused row framed red** until edited (`index.ts:233`).
5. **A letter keyboard** with Submit and Clear, its keys colored by the
   scores (`index.ts:123,136`).
6. **A dictionary of answers**, the unfitting crossed out, a filter, a tap
   writing the row (`index.ts:299`); `wordPanel` is tied to `spelled`.
7. **Three tile looks** and a win wave along the row.
8. **A board with no tiers and no mistake check**.
9. **The probe hint's choice**: the best split of the fitting answers, then
   a look-ahead that finishes within the rows left, on a budget
   (`hint.ts:413`). The help page claims every preset is solved within six.

## Decisions

1. **Blackbox, Mines, Guess, Wordguess.** Blackbox's answer is dealt before
   play and its slots, beams and painters are met, so S1 to S5 are built on
   it without Mines' deal at the first probe, flood and hint words. Mines
   then adds those. Guess builds the row, which Wordguess takes and adds its
   list to.
2. **Each capability on a fixture first**, with its plant, as the line games
   did (`guards/capability-fixtures.test.ts` holds it).
3. **Game IDs and links keep loading**, every desc and params form the
   games or upstream write. A Mines desc from before the first probe may
   deal another board than it did; two players opening it still get one
   board. Saves break (pre-approved).
4. **Nothing above is dropped to fit.** The chord, the death count, the
   check and its evidence, the row and column marks, the holds and the two
   probe hints are what these games play like; the route allows a game to be
   a little worse for the engine, not to lose these.
5. **The `code` skeleton goes with Guess**, as `mechanics/code-rows.ts`
   moves into the fill engine: a new game of the kind is born, and
   `docs/new-game.md`'s routes point at Guess.

6. **Guess is a fill board `npegs x 1`, its cells the answer row** (settled
   2026-12-14, against the risk below). The answer row is the board's
   candidate notes, the complement of today's rule-outs: full as dealt and
   never placed, so narrowing a slot to one color enters no peg
   (`fullNotes`, which places it, is not this). The scored rows are a clue
   at the board with fields, to which a probe appends a record, scored by the
   formulas its `means` states; they are drawn above the grid. The working
   row and its holds stay the `Ui`'s, as today and as the cursor is, so no
   control changes; `mechanics/code-rows.ts`'s operations move into the fill
   engine to edit them, and the submit is the move that carries the row. A
   row wins by equaling the held answer, and the board is lost at the row
   limit, so neither is a formula.

7. **Wordguess is Guess's board with no notes** (2026-12-15). Its score is
   the built-in `placed(s, …)`, a mark a place: stated once, so the rules
   and the hint call one function, written by hand, where the list hint
   scores millions of pairs a press and the compiled formula would not. A row
   must be a word by a rule (`word(…)`), so an ID hiding no word is refused
   by the answer check, and hard mode is a variation's rules, their status
   words their `breaches`. A board with no marks draws no grid under its rows.

## What each flip changed for a player

Blackbox:

- A fired laser's two ends, or itself, are lit while the pointer holds it or
  the cursor is on it, in place of a flash held by a click or timed for a
  key (2.1b): one rule for both, with no timer.
- The status line's words for the check are the engine's: "Wrong! Guess
  again.", "Press the button to check." and "Errors: N" after a " · ", in
  place of "(N errors)" (2.1c). The count rule broken is a live error, which
  reddens the balls when there are too many (2.1c).
- The right button on a rim slot crosses the line's open squares, or takes
  its crosses off where none is open, in place of locking or unlocking every
  square by which most are (2.1c).

From the flip (2.1g):

- The "known" lock is the cross: a press on a crossed square empties it, and
  either button on a ball empties it, where a locked square took no press and
  the right button locked a ball in place.
- A fired laser's slot is a small box until it is fired and its result after,
  with no lifted square. A ball's key is O and a cross's X.
- The hint no longer says a pair's number; it outlines the two ends.
- A solved board can be edited, as every fill game's can.
- A game ID of too few or too many balls is refused as contradicting itself,
  in place of as too short or too long.
- The check's result, the dialog's refusals and the help page's Controls
  paragraph are worded by the engine.
- Gained: Check the last move's words, a text copy of the board, callouts on
  a solved board that outline the lasers.

Mines:

- The squares, flag, mine, cursor and hint marks are the fill board's (2.2f):
  a number is not grayed for having more flags beside it than it counts, and a
  death blinks as every dug board's does, in place of the three-step flash.
- A chord acts on the square the button is let go on, so a press on one number
  released on another chords the second, and a number of none chords too. A
  press under way shows the chord's squares only where it will chord.
- The status line reads "Marked: N / M · … · DEAD! · Deaths: N", the count
  marked staying when dead or won.
- A flood and a count of none are the fill board's drawing, and too many flags
  breaks the total rule live.
- A bare `m<hex>` or `u<hex>` ID is the layout it names, nothing opened, where
  the hand-written game dealt another at the first click. A game ID's
  refusals are the engine's words.
- A typed brief ID holds a width and height of 3 or more.
- The hint's later leg reads "…and this square must be safe, for the 3's mine
  is in the striped square", a region's sentence no longer repeats its count,
  and "all 0 of the 1's mines" is "none". A forced step says "this square",
  not "the ringed square".
- The help page's Controls are the engine's: it names F and O, and the drag.

Guess (2.3g):

- The answer row is the board's candidate notes: a square a peg, its colors
  small, in place of slots a row and a half tall in a dark well (six colors in
  two columns of three). The row being written is squares, with no bar beside
  it.
- A press acts as it goes down, as on every fill board, in place of on the
  release, and a second press on the chosen square puts the highlight away, as
  on every notes board.
- A suggested guess is a ringed small peg in each square of the row being
  written (a typed peg of another color stays, the suggestion in its corner),
  in place of ringed color blocks in the answer row.
- A colors' keypad has a Clear key, and the board has a text copy.
- The hint reads the player's notes for its strikes, as every notes board's
  does, where the hand-written one reasoned from the scores alone. A strike
  names colors ("the struck magentas must go"). A finished board has no hint,
  and the help page offers no sticky pencil, which does nothing here.
- The Custom dialog's "Allow duplicates" is "No duplicates"; a custom board is
  named "4x10, 6 colors", blanks a word after it, and the menu has a blanks
  line. The status line, the refusals and a game ID's refusals are the
  engine's words.
- The hint costs more, mostly the score read through the engine: the slowest
  press of four Super boards is 121 ms against 90 (2026-12-15, § "The figures
  (3.1)"). A custom board of 10 colors takes about 1 s a
  press at 8 pegs and 2.7 s at 40 before refusing, with the refusals the
  hand-written one gave.

Wordguess (2.4e):

- A half-written row is saved in the row board's form, so a save from before
  keeps its guesses' place no longer: saves break with the flip (approved).
- A second press on the chosen square puts the highlight away, as on every
  board. A press on a square of the row acts as before.
- A row refused is framed red a square at a time, not once round the row.
- Hard mode's reason shows as soon as the row breaks it, naming every place in
  the way before any dropped letter; a word not in the list is named once the
  row is full.
- A suggested word is shown in the ringed squares, not only named.
- The hard board follows 6x1g6 in the menu rather than sitting after 5x1g6.
- One guess is "1 guess" on a board's name.
- A lost board says "the answer was", and the text copy gains the rows.
- A solved example's two sentences, the refusals of the dialog and of a game
  ID, and the status line are the engine's words; hard mode's reasons and the
  word list's keep Wordguess's.

## The figures (3.1)

Against `fb85ee884`, read 2026-12-15, by `docs/descriptions.md`
§ "Judging a family moved onto its description". **Verdict on cost (4), the
owner, 2026-12-15: accepted**, counting the 100 ms bar by a press and not a
walk. Mines' `16x30n99` walk is past it (19 and 120 ms medians) and one board
of it has two later presses of 110 and 100 ms; Guess's slowest Super press is
121 ms against 90.

**1. Lines.** The four flips remove 8,754 lines of hand-written TypeScript
under `src/games/` (tests, JSON and YAML excluded): Blackbox 2,134, Mines
2,665, Guess 2,427, Wordguess 1,528. `src/engine/` (its `testing/` aside) and
`src/describe/` gain about 6,370 net, 0.73 of that, nearly all of it in the
fill engine, a module a concern. The `code` skeleton goes too. The four
descriptions go from 1,081 lines to 1,304. No file of TypeScript is left
under `src/games/` but the registry's `index.ts`.

**2. Capabilities, each a concept.**

| Flip | Added |
| --- | --- |
| Blackbox | an answer held in the description and judged against; a probe move revealing a clue; a board won by its check, with its evidence; marks over a slot's whole line; a deal pinned to one answer; a hint that probes; a fewest and a most as one setting |
| Mines | a probe that opens a square, floods and can kill; a chord; an answer dealt at the first probe; a deal that mends it until the ladder finishes; the hint of a dug board; a count of pieces as a setting |
| Guess | a kind probed by rows and scored; notes as the answer row; a row being written, its holds and refusals; a one-row board sized by a setting; a row board's hint; a count of the values two terms share (`common`, added at 3.1) |
| Wordguess | a row scored a place at a time; a row that must spell a word; rules that say what broke them; a dictionary of rows; a hint over a word list |

**3. Share met.** Counted from § "The gap list (1.1)", each listed need one
item: Blackbox 11 of 24, Mines 15 of 26, Guess 16 of 26, Wordguess 15 of 24.
It rises along the family, and then holds: what Wordguess did not meet is its
word list.

**4. Cost**, instructions in G over five rounds, the hand-written game then
the born one:

| Game | Walk | Deal | Tries, walk | Hint steps |
| --- | --- | --- | --- | --- |
| Blackbox | 2.63, 2.07 (-21%) | 1.82, 2.29 (+26%) | 21,464, 2,357 | 1,574, 1,567 |
| Mines | 3.03, 2.42 (-20%) | 0.010, 0.040 (+284%) | 8,931, 2,413 | 228, 235 |
| Guess | 4.70, 8.90 (+90%) | 0.022, 0.061 (+174%) | 574, 515 | 95, 97 |
| Wordguess | 29.0, 31.1 (+7%) | 0.023, 0.052 (+129%) | none | 52, 52 |

The Mines and Guess deals rise from next to nothing: no menu board of either
has a median deal of a millisecond. Black Box's was brought level in time at
3.2. Guess's walk is dearer by what a score costs through the engine; it was
+223% before `common`. The slowest press of four Super boards is now 121 ms
against the hand-written game's 90.

In time (`compare-cost --quick --times 12`), medians in ms, hand-written and
born: the one menu board past the bar is Mines' `16x30n99` walk, 19 and 120
(tasks.md 3.4; its eight-board figures are 3.3's). `16x30n170` is past 100 ms
in both, 116 and 175, and `16x16n99` is 154 and 81. Guess's Super walk is 34
and 72. Every other menu board's median deal and walk is under 30 ms in both.

**5. Steps.** Blackbox takes fewer: the same boards need 337 probes, not 348.
Mines takes 235 against 228 for the same 216 deductions after the first
squares: a comparison that settles mines and safe squares is two legs, and the
born walk picks 11 such where the hand-written picked 4. Guess takes 97
against 95: both strike the same 144 marks, the born walk in 38 steps and the
hand-written in 36, by the order the rules fire in. Wordguess is equal.

**6.** Not a born game.

## Risks / Trade-offs

- [The fill board is the wrong carrier for a row of scored guesses: a
  `n x 1` answer with rows round it] → settled on Guess's fixture, before
  its flip; the rows are a clue's drawing, and if they cannot be, the board
  is the engine's to gain, never game code.
- [A probe hint costs seconds on the large boards] → it keeps today's caps,
  and `compare-cost` takes its walk.
- [Mines' hint words do not fit `says:`] → the compiler gains the clause
  they need (S4 and Mines 8), judged by whether another game could use it.
