## Context

Built and measured on 2026-12-26.

## Decisions

- **It is a modifier, not a ruleset.** It was proposed as a rule replacing "no two of one
  shape side by side", but it implies that rule. So it only adds, every technique of the
  plain game holds under it, and the game's own words for it are a checkbox and "each once".
- **The deal**: `walls: { pentominoes: apart, once: <variation> }`. The division refuses a
  shape already laid. `once` names a variation, so the deal and the rule are switched by
  one flag, and an answer dealt without it is refused by the rule's own check.
- **At most sixty squares**, the flag's own `area` bound.
- **The menu** gains `6x10 Normal, each once` and gives up 5x6, since a section holds twelve
  lines and a modifier has one. A 5x6 board is still had from Custom.
- **A used shape is faint on its key** (the look a word game's absent letter has), where a
  finished region has it. It can still be picked and dragged: laying a second is a breach
  the board shows, as any other. It says nothing the board does not.

## The techniques

All squares of one letter are taken as one region (`lettered(n)`), and no step says so,
since that only restates the rule (`openspec/changes/archive/2026-12-26-add-pentominoes/design.md`,
"The owner's review"). Three steps read it:

- `notWithBoth`, Easy: no shape of the letter holds them all with a further group.
- `everyWayOverAll`, Normal: what one or two ways left to lie over them all cover.
- `shapeTaken`, Easy: two groups that joined would be a shape found elsewhere.

**Dropped**: a square that no way *left* to lie over them all covers. It fired on 1 board of
48 and saved no letter.

## Measured, 40 boards a line

| Board | Easy: letters, median | Normal: letters, median | Deal, median / most |
| --- | ---: | ---: | ---: |
| 5x5 | 6 | 5 | 5 / 24 ms |
| 5x8 | 10 | 7 | 11 / 18 ms |
| 5x10 | 12 | 10 | 21 / 61 ms |
| 6x10 | 15 | 11 | 77 / 249 ms |
| 5x12 | 16 | 11 | 80 / 325 ms |

All 480 boards, 5x6 among the sizes, were dealt and finished by the ladder. A letter is shown
twice at the median on Normal and three times on Easy, four at most, so **the letters need
no thinning**. Without the three techniques a 6x10 Easy board shows 19 letters for 16
(12 boards).

## Found on the way

With the board focused, a letter pressed with Ctrl reached the game, against what
`shortcuts.ts` says: Ctrl+Z undid and then picked the Z. The view now keeps every such
letter from every game.

## For the owner

- Is it worth keeping beside the plain game, and are the faint keys a help or too much help?

## The owner's next idea

A board cut to a jagged outline, which is `openspec/changes/add-jagged-pentominoes`.

A reader who had not written the hint found every sentence true on 12 positions, and one
mark hiding what its sentence cites: the outline was drawn over the inner half of a wall, on
every board of walls. It now runs beside the wall.
