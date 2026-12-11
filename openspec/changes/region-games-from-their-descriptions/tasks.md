## Next

Rect (2.3b). Read design.md § "The gap list (1.1)" § "Rect" and
§ "Decisions" 4, 5 and 10 first; 2.3's subtasks are the gap list re-read.
No open question for the owner.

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
  - [ ] 2.3b The Unreasonable deal: a number moved inside its rectangle
        where the search finds a second answer (`mendedNumbers`; throwing
        such draws away took 1,000 to 4,000 at 15x15 to 30x30), on
        `framing` with a search tier. The shape read for it: the compiled
        module exposes each `oneIn` kind's group (`describe/fill/derive.ts`'
        `onceOf` holds the formula); `searchAgainst` (`fill/search.ts`)
        tries the dealt answer last, so its first answer is the other; a
        clue whose group there differs moves to a square of its own group
        outside the other's, as upstream's does, in place of
        `dealEveryClue`'s throw-away (`fill/deal.ts` picks the search
        tier's deal).
  - [ ] 2.3c The reasons as `says` (7): each technique's words and marks
        from its binding, `reasonOf` and the game's voice gone.
  - [ ] 2.3d Patches (5): the shape kind, a number hidden to `?` rather
        than taken off, the `A/S/T/W` letters and `S_3` in the ID.
  - [ ] 2.3e A part claimed by a drag (2), its clue's color (3) and the
        ring round a region a step decides (4).
  - [ ] 2.3f The flip.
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
