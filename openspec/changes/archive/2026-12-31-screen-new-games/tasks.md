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
- [x] 3.2 A description that is no game is accepted (`candidates/`), its boards reach
      the family's techniques, and what the compiler refuses is said
- [x] 3.3 One command and one report, with the rules nothing inherited reads and a
      last line that says what it came to

## 4. Calibrate, then use

- [x] 4.1 Fourfold and Bypass come out worth building, and Net without its network
      and loop rules comes out shallow (design.md § "Two candidates and the
      calibration"; Net itself is not dealt so, § "Decisions")
- [x] 4.2 Nurikabe and Kakuro screened
- [x] 4.3 What holds up is filed: `add-nurikabe`, `add-kakuro`; `docs/new-game.md`
      § "Before you start" says to screen first
