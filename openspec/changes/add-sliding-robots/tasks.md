## Next

1.1: the prototype. design.md § "Questions for the prototype" says what it must answer,
and nothing is built before it does.

## 1. Prototype, before anything is built

- [ ] 1.1 Look for prior art in dealing it, and credit what is taken
- [ ] 1.2 A solver, and boards dealt by the length of their shortest line, two to four
      robots: how long a deal takes, and how many need a second robot
- [ ] 1.3 On 50 dealt boards, how many steps of the shortest line can be given a reason
      worked back from the target
- [ ] 1.4 Show the owner what was measured where the answer is not a clear yes, and
      stop there. Remove the prototype

## 2. The engine, on a fixture first

- [ ] 2.1 Each capability design.md § "What the engine lacks" still names, compiled,
      on a fixture, with its spec delta. Remove `skip_specs`

## 3. The game

- [ ] 3.1 The description: rules, ID, params, and the menu from measured deal times
- [ ] 3.2 The hint: worked back from the target, the stop a robot needs and who can be it
- [ ] 3.3 Its name and art, the help page, spec, icons and first save
- [ ] 3.4 Played in the app by pointer, touch and keyboard, light and dark; the
      hint's words read against the board by a subagent
- [ ] 3.5 `npm run game -- <id>` and `npm run test:hint-sweeps` green, pushed

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
