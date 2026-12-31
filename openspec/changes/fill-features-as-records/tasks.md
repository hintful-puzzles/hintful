## Next

Task 2.1, from `claims`. No open questions. The record and what the pilot settled are in
design.md § "The record".

## 1. The pilot

- [x] 1.1 Re-trace `picks`, `band` and `counts`, and settle the record.
- [x] 1.2 Move the three onto it, their part of the `Ui` in slots.
- [x] 1.3 Count the files naming each again, and decide in design.md whether
      the rest follow.

## 2. The rest

- [ ] 2.1 The other features, a commit for each few; `squares` and `tie` last.
      Traced 2026-12-31, by what each asks of the record that it lacks:
  - [x] `highlights`: an extra's washes are a list, each with its paint.
  - [ ] `check`: a site in the board's rim, words in the status line
        (`game-hooks.ts`), a field of the edit and one of the board (`checked`).
        It throws on a board that is not probed, and `probe-input.ts`,
        `probe-hint.ts`, `probe-game.ts` and `sites/slots.ts` read it, so weigh
        it as part of probing (design.md § "The flat directory") first. It has
        no board but a probed one, which is what speaks for it.
  - [x] `carry` and `select`: an extra's input on a board of numbers is a
        `TypedExtra` (`typed-extra.ts`). What the pointer holds is the extra's
        `held`, which both renderers draw.
  - [x] `dividers` and `order`, their side of the board: an `ExtraPart`
        (`state.ts`) each, sharing `BoardPart` with a mode's state.
  - [x] `dividers` and `order`, their input and drawing: a `TypedExtra` each,
        the walls an extra draws (`DrawnExtra.walls`), and the view of a board
        in an order (`view.ts`) apart from the order that gives it.
  - [ ] `claims`: a drag in place of the verbs, tints, and the values the
        answer check reads (`claimedValues`, called by `board.ts`, `answer.ts`
        and `solving.ts`: a mode's `ruled` and `judged` are the like of it).
        Its drag is in `buttons/buttons.ts`, whose verbs its click falls to, so
        a board of buttons needs what `TypedExtra` is to one of numbers; `tie`
        and `squares` are input there too.
  - [ ] `tie`, then `squares`: a `MarkRecord` each, beside the above.
- [ ] 2.2 Decide `trace`, `shaping` and `pieces`.
- [ ] 2.3 Split `FillRender`, and delete the stubs of `render/bare.ts`.

## 3. Hold it

- [ ] 3.1 A check refuses a shared module naming a mode or a moved feature.
      Plant one and see it fail.
- [ ] 3.2 Group the directory by owner.

## 4. Close

- [ ] 4.1 Snapshots and hint walks are unchanged; run the app on a game of each
      feature moved.
- [ ] 4.2 `docs/engine-catalog.md` says what a feature is and how one is added.
