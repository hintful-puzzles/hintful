## Next

1.1. Nothing is built. Read from the two descriptions on 2026-12-24, to re-check:
they differ in the position's layers (two points a piece, or four), in the
relations `meets` and `dots` that only ropes have dealt, in what `covers` reads
(`crosses`, or `meets`), in the `sticks` ID segment, in the deal's `length` and
the drawing's `density`, in the most pieces (500, or 100) and the default, in the
nouns (stick, rope) through the help, the hint and the status bar, and in the
hint's `overDot` step.

## 1. The engine

- [ ] 1.1 Decide in a `design.md` how a ruleset gives a board other layers, ID
      segment, deal, drawing and nouns, and which of these Knots' rulesets
      already do. A capability another game could adopt, on a fixture first
- [ ] 1.2 Build it

## 2. The game

- [ ] 2.1 Mikado's description holds both rulesets; its boards, saves and IDs of
      today read and write as before
- [ ] 2.2 Skein's cases, hint pins and boards move to Mikado's
- [ ] 2.3 Help, the words of both rulesets, the menu, the alias, the icons
- [ ] 2.4 `src/games/skein/`, its spec, icons and save fixture deleted, and the
      guards that name it (`git grep -il skein`); an installed app open on
      `/skein` lands on the home page when it updates
- [ ] 2.5 Played in the app, both rulesets, pointer, touch and keyboard, light
      and dark; `npm run game -- mikado` green; pushed

## 3. Acceptance

- [ ] 3.1 The owner plays it. Archive on their word
