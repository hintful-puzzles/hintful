## Next

Done; archive. No open questions.

## 1. What is held

- [x] 1.1 Write a save and a set of preferences from a game of each group
      before touching anything, and keep them as the reference. Confirmed:
      preferences are kept by their `kw` and a `Ui` is saved only through
      `uiCodec`, so no stored form changes. The reference was wider than asked:
      every game walked, with its preferences as dealt and flipped, recording
      frames, keypad, reference panel, saves and preferences.

## 2. The parts

- [x] 2.1 The notes mode is a plain member, `FillUi.notes`, `null` where the
      board takes none, and not a slot: a `FillUi` is then itself what
      `note-taking-cell.ts` works on, with no view between them. Mode and typing
      preferences are two parts, `NotesMode` and its `typing`, which is `null`
      on the boards whose notes are pressed. `cursorFromKeyboard` stays
      optional: the guard on note-taking games takes its population from it.
- [x] 2.2 `noteTaking` and its dropped writes are gone. `notesModeOf` throws on
      a board with no notes.
- [x] 2.3 The row is in the slot `rowUi`, and `RowUi` is gone.
- [x] 2.4 The other groups: `stroke` in the traced mode's slot, with the
      `marking` it kept undeclared; the aim drag and its rings in `aimUi`; the
      typing along a list in `alongUi`. `candidateReading` stays a member of its
      own, since a board of features has it with no mode.

## 3. Close

- [x] 3.1 Every save, preference and frame of the reference reads back the same.
      One thing differs, a defect the dropped writes hid: a tap on Word Guess's
      row wrote `pencilMode` on a board with no notes, and the keypad then grew
      a Marks key that did nothing. It no longer does, and `worded.test.ts`
      holds it. The snapshot moves only by the fields that moved.
- [x] 3.2 Played in Chrome: Solo with the mode sticky and not, Loopy's marks,
      Subsets, Guess with a row half written over a reload, and also Pearl's
      line, Galaxies' aim, Crossing, Net and Word Guess. The look found the
      board's last line cut at every other window width, in the view and not in
      the games; fixed on its own (`snapToPixels`).
