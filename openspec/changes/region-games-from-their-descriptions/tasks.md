## Next

Rect 2.3f, the flip. Read design.md § "The gap list (1.1)" § "Rect" and
§ "Decisions" 4, 10 to 14 first, re-read Rect's gap entry against the tree
and list what is met; every item is now on `framing`. Its description takes
`framing`'s play (`frames`, `colored`, `closed`, `claims`), its Patches a
size's choice (Decision 13), and its `?` the one domain. Rect gains the
no-wall mark (`X`), which upstream lacks: name it in the flip's player list,
with Decision 14's three readings. Run it in the app: the drag, the
keyboard, the colors. No open question for the owner yet.

## 1. Design

- [x] 1.1 The gap list and order against `a5fdd0a08`, in design.md
      (§ "The gap list (1.1)", § "Decisions" 1 to 3): Wordtrail to lines
      and loops, Slant joins after Galaxies.

## 2. The games

Each its own commit, in design.md § "Decisions" 2's order: each capability
on a fixture first, with a plant for `npm run probe`, its schema text and
its guide; then the flip with its description's `play:`, `id:` and
`deal:`, cases, spec deltas, `npm run flip`, `play-smoke`,
`compare-cost --quick --times 12` (an unsettled board on 100 seeds),
`test:hint-sweeps`, and the guides updated for what it added. Each flip
reads its gap entry again against its tree and lists what it found met.
Subtasks are added as each game starts.

- [x] 2.1 Palisade born: the first born edge answer.
  - [x] 2.1a A division mended where the ladder stops, whole parts
        redivided (Palisade's 1), on a fixture; `sample.walls` opened past
        `equal`. Scored by edges left undecided; `mending` fixture.
  - [x] 2.1b The partition branch in the search (2): met, design.md
        § "Decisions" 5. The check of § "Decisions" 4 is repeated at the
        flip on Palisade's own sizes.
  - [x] 2.1c Closed-group live errors (3) and the finished shade (4) as
        `play.closed`, design.md § "Decisions" 6; the size line (5) as
        `play.status`. Looked at in the browser at the flip.
  - [x] 2.1d The omitted size (`absent: w`), the size limits (`under:
        area`, the size's `noBoard`) and the flip; design.md § "Decisions"
        7 and § "What each flip changed for a player".
- [ ] 2.2 Separate born.
  - [x] 2.2a A division whose parts are trees (Separate's 1):
        `division.trees` (`withoutRings`), refused with the walls mend.
  - [x] 2.2b Letters once each a part (2), mended by swaps (3), the search
        tier by swaps (4): `deal.onceEach`, on the `parting` fixture;
        design.md § "Decisions" 8.
  - [x] 2.2c A technique's `reads.at` names only the bindings whose clue it
        reads (`clueReadsAt`): neutral across the catalog and on
        `parting`'s deal, so not the gap; design.md § "Decisions" 8.
  - [x] 2.2d The search's branch on Separate (6) and the check of
        § "Decisions" 4 on its old boards: met with no new search;
        design.md § "Decisions" 9.
  - [x] 2.2e The letter glyph and ID (5): a clue's `letters`; the size
        limits and the flip. The border-grid render, hint and border-byte
        model, Separate their last user, are gone.
- [ ] 2.3 Rect born. Its gap list re-read against `4bf047b12`: every
      item but 6 is new; a number on a cell whose meaning measures its
      region ranges over no block, so the flip states it `plain` or the
      engine gains a block that is a region (the `framing` fixture is plain).
  - [x] 2.3a The rectangles division (1), stretched by the decimal setting
        `e`, and the numbers dealt `oneIn` with no winnowing (6): the
        `framing` fixture; design.md § "Decisions" 10.
  - [x] 2.3b A number moved inside its rectangle while the search finds a
        second answer (`deal/one-in.ts`), on `framing`; design.md
        § "Decisions" 11, which leaves 2.3d whether Patches mends first.
  - [x] 2.3c The reasons as `says` (7): each technique's words and marks
        from its binding, `reasonOf` and the voice gone; design.md
        § "Decisions" 12.
  - [x] 2.3d Patches (5) on `framing`'s Framed ruleset: `deal.beside`,
        `hide.to`, codes `A/S/T/W`, `said`; design.md § "Decisions" 13,
        which says what Rect's flip changes.
  - [x] 2.3e The board Rect's `render.ts` and `moves.ts` draw, a commit
        each on `framing`:
    - [x] 2.3e1 A Patches clue drawn: its shape's frame round the number
          (`play.frames`) and its `?` (a `said` sign), drawn and printed.
    - [x] 2.3e2 A color a clue, worn by its square and its closed region (3):
          `play.colored`; `framing` states `closed` (one number or none).
    - [x] 2.3e3 The ring round a region a step decides (4): where walls
          divide the board (`closed`); a joined block rings as one.
    - [x] 2.3e4 A part claimed by a drag (2); design.md § "Decisions" 14.
      - [x] 2.3e4a The claim read off the edges (`play.claims`): its walls
            none until its rules hold, its squares and sides in its colors.
      - [x] 2.3e4b The drag (`claim-drag.ts`): drawn, erased inside,
            resized, by keyboard, its size on the status line, the hint's.
  - [ ] 2.3f The flip. The engine's text format pads no column, so a
        number of two digits misaligns its row; Rect's pads to the widest.
- [ ] 2.4 Galaxies born.
- [ ] 2.5 Slant born.
- [ ] 2.6 Filling born.
- [ ] 2.7 Dominosa born.

## 3. Judged

- [ ] 3.1 The family judged by `docs/descriptions.md` § "Judging a family
      moved onto its description" against a worktree of `a5fdd0a08`,
      recorded in design.md § "The figures (3.1)". Verify:
      `npm run test:hint-sweeps`, then the gate, pass.
- [ ] 3.2 Archive with the last commit; mark the route's task 1.3 done.
