## Next

Task 3.4's compiler side, then its fixture: the drawing (3.2) and input
(3.3) are seen on it. The board is the pegs and the tangle layers (design.md
§ "The board, the id and the deal"), its id the engine's `ropes` segment.

## 1. The rope model

- [x] 1.1 Ropes, hooks, height orders, the move and coming off, cased by
      hand on the owner's screenshots (`src/engine/position/hooked-ropes.ts`).
- [x] 1.2 The taut drawing: contact points by least total length, fixed
      iteration, tested on a single hook.
- [x] 1.3 Measure over random play: how often each refusal meets a move,
      and how often a hook let go changes another pair's crossings. Recorded
      in design.md: the refusals are too frequent; the model needs coils.
- [x] 1.4 Any number of contacts a pair, a new hook where its rope
      crossed; the taut shape of a coil and of a rope round two, checked by
      hand and by the pulls canceling. The random walk again: no refusal.
- [x] 1.5 Count the crossings that appear when a contact lets go apart
      from those that vanish, and choose the rule that makes the top rope
      of an appearing one visible: the rope that swept lies over.

## 2. The deal and the search

- [x] 2.1 The search over boards (the hint's planner), and its cost by size:
      best first, recorded in design.md; the drawing takes Newton's step.
- [x] 2.2 The deal: straight ropes, random moves with coming off off, kept
      by the search's line; the deal rate by size; the size menu.

## 3. The board in the engine

- [x] 3.1 The id segment for ropes, sockets and hooks, with its refusals:
      `segments/ropes.ts`, the board as layers in `hooked-ropes-layers.ts`.
- [ ] 3.2 The drawing: holes, pegs, taut strings, hooks, the lifted end.
- [ ] 3.3 Input: drag, tap-tap, keyboard cursor; touch.
- [ ] 3.4 A capability fixture under `src/engine/testing/fixtures/`, with
      the compiler's side: the schema's `ropes` id entry and its check, a
      layer the rope board alone writes (the tangle), and the rules that
      lay the moved rope and take off what comes off after the compiled
      move carries a peg. Those rules wrap the compiled module's own
      `rules()` (written in `compile-position.ts`), so play, the hint, the
      deal and Solve all lay a rope the same way.
- [ ] 3.5 Take `played` and `hookedStart` off `KEPT_FOR_TESTS`
      in `scripts/checks/unused-exports.mjs` once the board reads them.

## 4. Knots

- [ ] 4.1 The description, cases and plants; `npm run game -- knots` green.
- [ ] 4.2 The hint's steps and words; a subagent reads them against the
      running board.
- [ ] 4.3 Help page, spec, icons, first save fixture.
- [ ] 4.4 Play it in the app with pointer, keyboard and touch.
- [ ] 4.5 The owner's word on the look and the play (asked for by name).