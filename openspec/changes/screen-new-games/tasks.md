## Next

3.2: the boards z3 draws given to the family's techniques, so that a description
with no deal gets the whole report; its rules compile without a deal, or the
report says what refused them. Then 4.0. Nothing waits on the owner.

## 1. One answer or many

- [x] 1.1 `SCREEN=<game>` counts boards of one answer, by z3, from the rules alone

## 2. Trust it

- [x] 2.1 A control: each board asked again with its clues hidden (design.md § "The control")
- [x] 2.2 Loops and dealt regions, which z3 does not draw in time: Fourfold, Bypass
      (design.md § "The engine's dealer")
- [x] 2.3 A game that outgrows memory is reported and does not end the run

## 3. The rest of the report

- [x] 3.1 How many boards the inherited techniques finish without a guess
      (design.md § "The family's techniques")
- [ ] 3.2 A description of rules alone is accepted (done: `candidates/`), its z3 boards
      reach the family's techniques, and what the compiler refuses is listed as
      what the engine lacks
- [ ] 3.3 One command and one report, with `inherit`'s table in it

## 4. Calibrate, then use

- [ ] 4.0 Net is dealt from its rules alone, which its `play.turns` and
      `sample.turned` name techniques against
- [ ] 4.1 Fourfold and Bypass come out worth building, and Net without its network
      and loop rules comes out shallow (the archived `next-games`, design.md)
- [ ] 4.2 Nurikabe (stated) and Kakuro (not yet) screened
- [ ] 4.3 What holds up is filed as `add-<game>`; `docs/new-game.md` § "Before you
      start" says to screen first
