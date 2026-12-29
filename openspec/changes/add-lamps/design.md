# Design

## Decided by the owner (2026-12-29)

- **The game fits the collection.** A lit board wins, with no guess counted and
  no proof asked for. Easy boards are played by exploring, and harder ones lead
  a player to notes, as pencil marks do elsewhere.
- **Lamps, rows and toggle switches**, after a sketch the owner approved. The
  switches start in the middle.
- **Penciling is deductive**, so no board needs backtracking.
- **Boards too long to pencil are Unreasonable.**
- **Lamps that a note covers are hidden**, to save height.
- **The bulb is shared with Light Up**, one of the two to be chosen. It is Light
  Up's own: both were discs, and the live game stays as it is.

## Why combining is enough

Combining is resolution, which reaches whatever follows from the lamps. Of
about 22,000 random boards of one answer, 5 to 10 switches, every one was solved
with notes of at most three wires (throwaway solver, 2026-12-29).

## The grade

| Tier | Notes |
| --- | --- |
| Easy | none: some lamp always has one wire left |
| Normal | of one wire, each of which sets a switch |
| Tricky | of two wires, at most six |
| Unreasonable | longer, or more |

The line that grades is the hint's (`lamps/plan.ts`): at each step the narrowest
notes that settle a switch, and the fewest of those found first. It does not
prove its count the least, so a board may take fewer notes than its grade says,
never more.

Measured over 15 deals a size and tier (2026-12-29): the middle count of notes is
one at Normal, two to four at Tricky and seven or eight at Unreasonable. Every
deal took under a tenth of a second but Unreasonable's at 5 switches, up to half
a second, which is why that tier starts at 6.

## A switch wanted one way alone

Where no unlit lamp wants a switch down, up is always safe, and on a board of one
answer forced (the owner's find, 2026-12-29). It solves every Easy board from the
end of its chain backward, and stays there as something to discover: Check & save
credits it, and the hint does not teach it. Above Easy the owner wants it never to
happen, so the deal refuses a board that has one where the hint's line makes a
note. A player who sets switches in another order may still meet one.

It hardly bore on the grades: played wherever it was found, it saved a note on 8
of 2,200 boards dealt before the rule, 7 of them Unreasonable, and never all of
them. The rule costs little: the menu's boards deal in under a tenth of a second,
and the dearest, 10 switches at Normal, in 0.4 s, 1.9 s at worst (10 deals).

## Combining is shown (owner, 2026-12-29)

A note that simply appeared felt like magic. The two rows now slide onto the note's
and the opposite arrows vanish where they meet. The two lamps a note was made of
are kept beside the board and not on it, so a position is the same whichever two
made its notes. The count of lamps lit went from the status bar: the board shows it,
and it counted lamps that notes had hidden.

## Left out

- **Showing which note two lamps would make before they are combined.** The
  dotted rings say that they make one, and Undo takes it back.
- **A stored grade.** A pasted board is graded as it loads.

## For the owner's playtest

- Whether Tricky feels like a puzzle or like bookkeeping.
- Whether the dotted rings help, or give too much away.
