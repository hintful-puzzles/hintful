## Next

4.6's drawing questions go to the owner with 4.5: the owner's word on the
look and the play. Nothing else is open.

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
- [x] 3.2 The drawing: holes, pegs, taut strings, hooks, the lifted end
      (`hooked-ropes-draw.ts`); a straight-through hook and a coil a knot.
      Seen on rendered frames of dealt boards; in the browser at 4.4.
- [x] 3.3 Input: drag, tap-tap, keyboard cursor; touch. A carry that lands
      anywhere walks the cursor (`walks`, derived by the compiler).
- [x] 3.4 The `hooking` fixture and the compiler's side: the `ropes` id
      entry, the `over: tangle` layer, and `ropesLaid` round the compiled
      `rules()`, so every caller lays a rope one way.
- [x] 3.5 Take `played`, `hookedStart` and `ropesLaid` off `KEPT_FOR_TESTS`
      in `scripts/checks/unused-exports.mjs` once the board reads them.

## 4. Knots

- [x] 4.1 The description and cases (no plants: no technique is stated),
      the `ropes` deal and the `unhooks` planner; `npm run game -- knots`
      green.
- [x] 4.2 The hint's steps and words; a subagent reads them against the
      running board.
- [x] 4.3 Help page, spec, icons, first save fixture.
- [x] 4.4 Play it in the app with pointer, keyboard and touch. Two drawing
      faults found and fixed: a knot on a peg was hidden under it, and a
      straight rope over a peg showed under it whatever the order.
- [ ] 4.5 The owner's word on the look and the play (asked for by name).