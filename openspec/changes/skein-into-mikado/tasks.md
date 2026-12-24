## Next

Nothing here. The owner chose (2026-12-24, after this was built) to list Skein as
Mikado's ruleset, a game whole as it was: `rulesets-are-games` 1.5 ends this
change. Do not archive it: its deltas remove Skein's spec.

## 1. The engine

- [x] 1.1 `design.md`: how a ruleset gives a board other layers, ID segment,
      deal, drawing and nouns
- [x] 1.2 Built on the `roping` fixture, which has a ruleset of each kind

## 2. The game

- [x] 2.1 Mikado's description holds both rulesets; its boards, saves and IDs of
      before read and write as they did
- [x] 2.2 Skein's cases, hint pins and boards are Mikado's
- [x] 2.3 Help, the words of both rulesets, the menu, the alias. Mikado's icons
      show Sticks, the default, and stay
- [x] 2.4 `src/games/skein/`, its icons and save fixture deleted, and the guards
      that named it; an installed app open on `/skein` lands on the home page
      when it updates, by the not-found page that did so for Tangle
- [x] 2.5 Played in the app, both rulesets, pointer, touch and keyboard, light
      and dark; `npm run game -- mikado` green; pushed
- [x] 2.6 Every true mark shows its arrow, however near its knot

## 3. Acceptance

- [ ] 3.1 Ended by `rulesets-are-games` 1.5, not archived
