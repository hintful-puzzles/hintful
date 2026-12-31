## Next

Task 1.1. No open questions unless 1.1 finds something a player holds.

## 1. What is held

- [ ] 1.1 Write a save and a set of preferences from a game of each group
      before touching anything, and keep them as the reference. Preferences are
      kept by their `kw` and a `Ui` is saved only through `uiCodec`, by reading
      on 2026-12-31; confirm it. **If any stored form would change, stop and
      ask the owner.**

## 2. The parts

- [ ] 2.1 The notes mode. Decide first between a slot and a plain member that
      is `null` where there is none, by which lets `note-taking-cell.ts` keep
      taking the part it works on. Three games have
      the mode with no typed notes, so mode and typing preferences may be two
      parts.
- [ ] 2.2 `noteTaking` and its dropped writes go. A board with no notes does
      not reach the code that sets the mode.
- [ ] 2.3 The row, in a slot, and `RowUi` goes.
- [ ] 2.4 The other groups, each a commit, or a line here saying why not.

## 3. Close

- [ ] 3.1 The references of 1.1 read back the same. The snapshot moves only by
      the fields that moved.
- [ ] 3.2 Play one cell game with the mode sticky and not, Loopy's marks,
      Subsets, and a game of rows with a row half written over a reload.
