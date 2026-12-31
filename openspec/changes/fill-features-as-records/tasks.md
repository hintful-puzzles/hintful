## Next

Task 2.2, whose decision is in design.md § "The modes on the shared grid". No open questions. The record and what the pilot settled are in
design.md § "The record".

## 1. The pilot

- [x] 1.1 Re-trace `picks`, `band` and `counts`, and settle the record.
- [x] 1.2 Move the three onto it, their part of the `Ui` in slots.
- [x] 1.3 Count the files naming each again, and decide in design.md whether
      the rest follow.

## 2. The rest

- [x] 2.1 The other features, a commit for each few; `squares` and `tie` last.
      Traced 2026-12-31, by what each asks of the record that it lacks:
  - [x] `highlights`: an extra's washes are a list, each with its paint.
  - [x] `check`: it stays with probing, and is no extra (design.md § "What
        stays central").
  - [x] `carry` and `select`: an extra's input on a board of numbers is a
        `TypedExtra` (`typed-extra.ts`). What the pointer holds is the extra's
        `held`, which both renderers draw.
  - [x] `dividers` and `order`, their side of the board: an `ExtraPart`
        (`state.ts`) each, sharing `BoardPart` with a mode's state.
  - [x] `dividers` and `order`, their input and drawing: a `TypedExtra` each,
        the walls an extra draws (`DrawnExtra.walls`), and the view of a board
        in an order (`view.ts`) apart from the order that gives it.
  - [x] `claims`: its input is a `ButtonExtra` (`button-extra.ts`), what
        `TypedExtra` is to a board of numbers; how it has the board read is an
        `ExtraReading` (`state.ts`), and its fills are `DrawnExtra.tints`.
  - [x] `tie`: its edit field, mark and bound on the ladder are its `BoardPart`'s,
        how a hint asks for it `ExtraPart.asks`, and its drawing
        `DrawnExtra.inTiles` and `rings`.
  - [x] `squares`: its marks are read as `ExtraPart.allows`, and its input is
        `ButtonExtra.targets` and `FillExtra.traced`.
- [ ] 2.2 `trace`, `shaping` and `pieces` stay modes, and what they draw on the
      shared grid moves out of it: first `shaping`'s letters and held shape onto
      `inTiles`, then its lit squares and finished pieces, then `traceUi`.
- [ ] 2.3 Split `FillRender`, and delete the stubs of `render/bare.ts`.

## 3. Hold it

- [ ] 3.1 A check refuses a shared module naming a mode or a moved feature.
      Plant one and see it fail.
- [ ] 3.2 Group the directory by owner.

## 4. Close

- [ ] 4.1 Snapshots and hint walks are unchanged; run the app on a game of each
      feature moved.
- [ ] 4.2 `docs/engine-catalog.md` says what a feature is and how one is added.
