## Next

5.7 and 5.8, the drawing faults 4.2's second reading found; then read the
hints against the running board once more (a subagent, as 4.2), then 4.5,
the owner's look: tell them a hook shows two crossings and each turn one
more, and that lines are now mostly 3 moves (design.md § "Measured: twists
and room").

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
- [ ] 4.5 The owner's word on the look and the play (asked for by name),
      after section 5.

## 5. The owner's playtest (2026-12-21)

The owner played it: "mostly cool", with four changes, all decided. Their
reference screenshot (another game): two ropes twisted round each other
along the stretch between their pegs, each turn a visible crossing, over
and under in turn; no numbers. Take the mechanic, never that game's look.

- [x] 5.1 Turns are drawn as a twist, over and under in turn; they take up
      length in the drawing, not the model (design.md § "The taut drawing").
- [x] 5.2 A coil wound where it has no room is refused, by play, search,
      deal and ID (`DESC_CRAMPED`); a single hook is drawn shorter instead.
- [x] 5.3 The deal rejects more than two crossings within 0.15 of a hole.
- [x] 5.4 Free ropes stay until the player takes them out, by a tap along
      the rope or Enter on its peg; a free rope shines; the hint offers it,
      and "takes off" becomes "frees".
- [x] 5.5 What 4.2's reader found hard to read: the outline is a box, as in
      every game; the hole's ring and where to look are the engine's, kept
      (design.md § "The hint").
- [x] 5.6 4.2's second reading (4 boards, 31 steps, 4x4 to 6x6): marks
      match the words; "last" said "frees every rope left" where ropes lay
      under the freed ones, and now says only ropes are left to take out.
- [ ] 5.7 A rope runs straight across another rope's peg on every board
      read, including where the hint's own move drops an end in a hole a
      rope crosses (6x6r6): the rope over a peg hides it, and a rope under
      a peg is held by it with nothing to show why. Route a taut rope round
      a peg it would cross in the drawing (or refuse such a lay in play as
      the deal does), and see what a player can read.
- [ ] 5.8 A twist the player cannot count: one wholly under a peg (5x6r5,
      purple and magenta looked side by side for five moves), one squeezed
      into a lump beside a peg after an unwind (4x4r3), one redrawn sideways
      between two pegs, and one over the hint's ringed target hole. A twist
      keeps clear of every peg and hole, not only its own pair's.
