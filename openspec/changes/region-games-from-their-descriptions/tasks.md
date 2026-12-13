## Next

2.7e3, then on in order (design.md § "Decisions" 23).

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
- [x] 2.3 Rect born, its gap list re-read against `4bf047b12` and at the
      flip (design.md § "The gap list (1.1)" § "Rect"); its numbers `plain`.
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
  - [x] 2.3f The flip, with the text format's padding, `a` after `e`, a
        block's ring as round as a cell's (design.md § "Decisions" 15)
        and no step a claim board draws no differently.
- [x] 2.4 Galaxies born, its gap list re-read against `08df520d8` (design.md
      § "The gap list (1.1)" § "Galaxies"). Each on a fixture, `orbiting`,
      Galaxies' rules and its plainest techniques:
  - [x] 2.4a Clues at centers (1): `at: center` in a fill game, the ID's dot
        runs over the centers with a black dot its capital (7, `dot` two
        values), a dot drawn as a disc at a cell, an edge or a point.
  - [x] 2.4b No line through a dot (5): an edge's domain narrowed by a
        clue, refused as a move and read so by the ladder.
  - [x] 2.4c The division grown symmetric about its dots, the wiggliest of
        ten (3), its dots dealt at the parts' centers.
  - [x] 2.4d A cell mark on an edge answer (2), a commit each:
    - [x] 2.4d1 The arrow: a square's mark naming a dot, saved, drawn
          toward it, red when wrong (`markHolds`, design.md § "Decisions"
          16), read by the ladder and the hint.
    - [x] 2.4d2 The drag from a dot, its mirror placed with it
          (`play.mirrored`), an arrow moved or dropped off the board, and
          the hint's gesture; a press on a line sweeps edges.
    - [x] 2.4d3 The reverse drag, its rings (`play.rings`), the keyboard's
          drag, the reach and finished-region refusals, the preview in blue.
  - [x] 2.4e The search's branch (4): measured first, as Decisions 5 and 9;
        needed, and built (`aim-search.ts`), design.md § "Decisions" 17.
  - [x] 2.4f The reasons as `says`: `steps`, `reasonOf` and
        `hint-marks.ts` gone; a mark between squares keyed by its sort
        (Decision 18). Taken in one commit with 2.4g.
  - [x] 2.4g The flip: the cross on the right button (6), the status line
        and `hold` dropped, a black dot's finished region dark, its dots in
        the text, Decision 4's check (2.4e's 600 boards).
  - [x] 2.4h What the guards found filtered to Galaxies: callouts drawn the
        hint's way, a sort read only where marked (`MARKED_SORTS`), no arrow
        asked in a finished galaxy; `npm run flip` now runs those guards.
  - [x] 2.4i The fixtures as games (2026-12-12): every dealing fixture runs
        the born-game guards (`testing/fixture-games.ts`), and what that
        found is fixed.
  - [x] 2.4j The uniqueness check against a count: `guards/search-count.test.ts`,
        on the deal's uncertified draws (`fillDraws`) and clues taken off.
- [x] 2.5 Filling born, its gap list re-read against `8f5a680e3`
      (design.md § "The gap list (1.1)" § "Filling"), a commit each, on a
      `heaping` fixture:
  - [x] 2.5a A technique that strikes on a board of numbers with no notes,
        where it states no `says` (7); a firing that says nothing is no step.
  - [x] 2.5b Numbers dealt as their part's size, no two parts side by side
        alike (1).
  - [x] 2.5c A free selection (2): the squares a drag passes over, and the
        keyboard's.
  - [x] 2.5d Walls read off the values and the finished shade (3).
  - [x] 2.5e A whole group of the answer's hidden before single clues (5).
  - [x] 2.5f The flip (2026-12-12): every entry met; what it found is
        design.md § "Decisions" 19 and § "What each flip changed for a player".
- [x] 2.6 Dominosa born, its gap list re-read against `e0e58a38b`
      (design.md § "The gap list (1.1)" § "Dominosa"), a commit each, on a
      `matching` fixture:
  - [x] 2.6a Each part dealt a set of values no other part holds (1), mended
        by swaps between parts (`deal.everySet`), and a grid of one number
        turned by a letter (3, a `span` setting), which the fixture needed.
  - [x] 2.6b A value an edge holds alone (4, `play.alone`) and the painter
        over both squares (5, `domino`); design.md § "Decisions" 20.
  - [x] 2.6c Every square of a number the player picks, two at once (6,
        `play.picks`); a board of dominoes puts no disc under a number.
  - [x] 2.6d The reference panel of the whole set (`play.sets`), a pick
        lighting every pair that holds it, as the hand-written panel does (7).
        Looked at in the browser at the flip.
  - [x] 2.6e Bracketed numbers in the ID (2): `cells` with `bracketed`.
  - [x] 2.6f The flip (2026-12-12): every entry met; the ring and the win
        flash of a two-square mark became the engine's (`covers`).
- [ ] 2.7 Slant born, its gap list re-read against `69d05b802` (design.md
      § "The gap list (1.1)" § "Slant"). Each on a fixture, `leaning`,
      Slant's rules and its plainest techniques:
  - [x] 2.7a Clues at points, the rim's among them (`at: point`, a disc as a
        corner's, `engine/fill/discs.ts`), and the two diagonals (`falling`,
        `rising`) with keys `\` and `/`; loop lines red (`implied`).
  - [x] 2.7b The buttons' order as a preference (`play.buttonOrder`) and
        lines joined to the rim drawn quieter (a `faded` highlight), on
        `leaning`, by Slant's preference keys.
  - [x] 2.7c The hide's order, the readiest numbers first above Easy: `by`
        by tier (`byTier`). Slant's Normal rank is `leaning`'s formula.
  - [x] 2.7d The same-slant marks: `play.tie` (design.md § "Decisions" 22),
        drawn across the side, by tap, drag and Enter's pin, judged by Check
        & Save. Seen only as drawing ops: look at it in the browser at 2.7f.
  - [ ] 2.7e The hint places those marks as steps (design.md § "Decisions"
        23), a commit each, on `leaning` grown to Slant's whole ladder:
    - [x] 2.7e1 `straight` over points, and `line` in place of the four
          partial strikes: the ladder finishes the boards the hand-written
          Slant's does, counted (design.md § "Decisions" 23).
    - [x] 2.7e2 The hint reads the player's ties and asks for the ones its
          steps cite. Look at a tie's ring between two discs at 2.7f.
    - [ ] 2.7e3 Every technique's words (`slant.description.yaml`'s steps,
          said by each technique's `says`). `leaning`'s `share`, `line`,
          `pair` and `same` have stand-in words from 2.7e2, `line` outlining
          only the pair's own numbers and no caps.
          Also fix `premiseOf` (`described-hint.ts`), seen 2026-12-13: it
          hands the walk's continuity every marked element as a square, so
          an edge's, a point's or a center's number is read as a square's
          (likewise `filledBy` of a firing that strikes an edge's mark).
  - [ ] 2.7f The flip. Its hint's dead-end and loop steps mark squares,
        not points: a point with no number draws no mark.

## 3. Judged

- [ ] 3.1 The family judged by `docs/descriptions.md` § "Judging a family
      moved onto its description" against a worktree of `a5fdd0a08`,
      recorded in design.md § "The figures (3.1)". Verify:
      `npm run test:hint-sweeps`, then the gate, pass.
- [ ] 3.2 Archive with the last commit; mark the route's task 1.3 done.
