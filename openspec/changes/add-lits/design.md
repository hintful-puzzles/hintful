## Context

Built 2026-12-26 as the game Fourfold. A prototype first said a clear yes, and was removed
once the engine dealt the game (its last commit is c86b0f77b, `research/four-in-each/`).

## The prototype, what it says

- **It deals, and most of a board needs nothing tried**: 200 boards at each of 6x6, 8x8
  and 10x10 and each of four rungs.
- **One answer.** The solver assumes no unique answer, so a board it finishes has one. On
  all 800 boards at 6x6 a search sharing no rule with it found the dealt answer and no
  other. The built game rests on the same: its techniques are checked sound.
- **The places need no mark.** Each step reads the ways left again off the marked squares,
  and seldom looks at more than four.
- **The pieces first**, all joined and dense, then a region round each, each square given
  where it adds the fewest ways, then clear squares moved between regions, as sen-ltd/lits
  (MIT) does. **What does not mend is laid again in part.**

## Built, what was measured

Deals through the engine's ladder on a busy machine, 30 to 60 a board, 2026-12-26, in ms:
the median, then the 95th of 100.

| Board | Easy | Normal | Tricky |
| --- | --- | --- | --- |
| 6x6 | 56, 295 | 50, 253 | 153, 2488 |
| 8x10 | | | 508, 1569 |
| 10x10 | 319, 1236 | 570, 2045 | 636, 1542 |
| 20x20 | 17 s | | 24 s |

- **The compiled ladder is quick enough**, the risk this was built to settle first.
- **A mend gives up after 12 moves without a new best**, not 30, and never searches for a
  second answer: starting the undecided part again is cheaper than either.
- **A hole that stays is widened**: where laying it again decides no more three times
  running, the regions beside it go too. It took the 95th of 100 at 10x10 Tricky from
  5.1 s to 1.5 s.

## Decisions

- **The tiers.** Easy is the squares every way takes in, and the two rules that need no
  counting. Normal adds a square no way takes in, one that leaves a region beside it no
  way, and one that joins the pieces. Tricky adds a way that leaves a region beside it
  none. The squares no way takes in were to be Easy's, but an Easy board never needs one.
- **At most four ways left to look at**, a limit in each technique, which cost the deal
  nothing. How many ways a step rules out is a preference, fewest first, and no limit: as
  one it was not monotone, and the hint ran dry on boards the deal had finished.
- **A sentence says what rules the other ways out**: a 2×2, a piece of the same shape, or
  being cut off, whichever apply ("this region's piece can't make a 2×2 at the outlined
  squares, so it must take in these squares"). On 300 boards the two kinds of step
  about one region (`everyWay`, `noWay`) were held to a reading of the rules written
  apart from the game, and each named the true reasons.
- **A region's shaded squares are drawn as one body.** As loose squares an L and an S
  looked alike at a glance, and the rules are about shapes. An engine capability
  (`play.pieces`).
- **Two finished like pieces turn red before the player crosses anything out**, by an
  implied rule: the rule itself waits for both regions to be decided.
- **The laying again is the tetrominoes' own**, not a step of every `deal.grow`: it needs
  a sampler that can lay beside regions already there, and Norinori's packs its dominoes
  over the whole board. Not tried on Norinori, whose menu deals in a median under 0.5 s.
- **The checker's sampled boards deal their regions as constants**, or no question on a
  board of 800 possible regions was asked in the time.

## The shapes to see and place

The owner, 2026-12-26, while playing: "For Fourfold, I want to see and place the shapes,
like in Pentominoes". So, as there: the shapes are keys beside the board or under it, a key
is dragged onto the board, tapped to pick its shape and again to turn it, and a finished
piece wears its shape's color, which also shows two like pieces side by side at a glance.

Built 2026-12-27, and what was decided on the way:

- **One mode's input, two layings.** Pentominoes' keys, turning, held preview and drag are
  the engine's (`fill/shaping/input.ts`); what laying and tapping do to the board is a
  `Laying`, one for walls and letters, one for shading (`shaping/shade.ts`). The key is
  `play.pieces`, which already named the partition and now names the shapes too, so a
  save or an ID holds nothing new.
- **A shape goes in the region under the pointer, turned if it must be.** The plan was the
  nearest place in any one region. But most regions here have room for a shape one or two
  ways only, so a tap would often have laid it next door, over the piece there. Where
  no turn fits, nothing is shown and nothing is laid.
- **The right button lays too**, as in Pentominoes, since a key's drag arrives as it, from a
  point that a finger's lift can put on the board. Crossing out is with Shade picked.
- **S is the shape's.** Shading from the keyboard is 1, as in Bricks, or Enter; X still
  crosses out.
- **The colors** are yellow, teal, orange and brown (`PIECE_FILLS`). Pentominoes' fills are
  washes, too pale to read as shaded, and pink stood too near a mistake's red and was
  lost on a pink region. A rule broken still turns its squares red over the color.

## For the owner

- Does it play apart from Norinori, or feel like it with a longer rule?
- The name, Fourfold, and its place among the shading games.
- The pieces drawn as one body: right, or should squares stay apart as in the other
  shading games?
