## 1. Pentominoes

- [x] 1.1 The owner's case as a failing test, on the `shaping` fixture: a letter penciled beside the same letter, and a hint that says the edge between is no wall
- [x] 1.2 What a hint does on a board with a wrong mark found out, and a wrong letter treated the same
- [x] 1.3 The hint reads penciled letters as given ones
- [x] 1.4 The help page says so, and every wording that names a letter is read for a penciled one

## 2. Finding them

- [x] 2.1 A guard with right marks of each kind on the board, seen to fail on 1.1 before the fix
- [x] 2.2 What it finds in other games fixed: it found no other deaf kind
- [x] 2.3 `hint-read` also plays random valid moves of the player's, pencil marks of every kind among them, and reads how the hints go on from there, not only boards reached by following the hints (owner, 2027-01-02)
- [x] 2.4 `reader.md` asks what the move told them that the board did not show, `SKILL.md` says how to judge the answer, and a planted useless hint is caught by it

## 3. Verification

- [x] 3.1 Pentominoes played in the browser with letters penciled
- [x] 3.2 `docs/hints.md` says the rule
- [x] 3.3 The soundness verdicts of the techniques the change touched recorded
