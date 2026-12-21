## Next

5.11 to 5.14's rest; then a fourth reading (a
subagent, as 4.2), then 4.5, the owner's look: tell them a hook shows two
crossings and each turn one more, and that lines are now mostly 3 moves
(design.md § "Measured: twists and room").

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
- [x] 5.7 A rope goes round another's peg in the drawing; refusing the lay
      was measured and dropped; the ID loads a straight rope over a peg, and
      the deal rejects one still drawn over it (design.md § "The taut drawing").
- [x] 5.8 A twist is drawn along its legs clear of every peg, and where it
      can, of other twists and holes; a coil with no such place is cramped.
- [x] 5.9 The third reading (4 boards, 33 steps): no sentence false,
      every mark on what it names. B1 to B4 are in the commit that added it.
- [x] 5.10 A twist crosses `2k` times, `2k + 1` where the legs set an odd
      count, strictly in turn, in the rules' length; plies drawn narrower
      (design.md § "The taut drawing").
- [ ] 5.11 A twist lies lengthwise along a third rope, which weaves through
      it and shows round end caps mid-rope (B1 after step 1, the hint's
      step 2: purple/yellow along teal 14-1). A twist keeps clear of other
      ropes as of pegs, and a rope is never drawn with a cap mid-way.
      Done in part: a twist's crossings are painted run by run, so no cap
      ends on the other strand; placement prefers no rope along the twist;
      a crossing's repaint is as long as the crossing's angle needs and
      stops short of a crossing where its rope lies under (B4 start: teal
      over purple capped on olive).
      Left: B1 step 2 itself, a coil of three on a peg whose only places
      with room lie along teal. Making "clear of ropes" binding, as pegs
      are, would refuse those moves as cramped: weigh it.
- [ ] 5.12 A rope still drawn over another's peg (B2 after step 1: yellow
      3-22 over magenta's peg at 14), and a free rope wrapped round
      another's peg so that rope seems to start mid-air (B3 step 4: yellow
      round teal's peg 12). 5.7's routing misses both.
- [ ] 5.13 A rope crossing itself merges into one shape that looks forked,
      and a hairpin's round cap reads as a cut end (B4 start: magenta, and
      purple inside it; B4 step 2: olive twice, its twists with teal, orange
      and yellow in one cluster round holes 15/16/21/22 with a stray edge).
      Draw a self-crossing as a crossing, edged; and ask whether a deal
      should keep such a cluster (5.3's pile-up rule did not catch it).
      Done in part: a self-crossing is painted as a crossing and a fold with
      an edge. Self-crossings come of a V-shaped rope hooked round a straight
      one, which a straight twist cannot draw without them. The cluster:
      B4's olive is caught on yellow and orange at one point, and the deal
      now rejects a rope caught on two at one point (design.md § "The
      board, the id and the deal"). Left: such a rope in play still folds
      back between its two twists.
- [ ] 5.14 A hook drawn with no twist where none could be placed (B3 after
      step 1: teal on purple at purple's peg 17, `clear: false`): teal
      looks held by a peg, which the help says never happens. Done in part:
      a single hook is placed shorter where that clears the pegs, which
      halves the twists left on their point at 4×4 and 4×6 (design.md
      § "The taut drawing"). Left: B3's own, hemmed in, its only clear
      places up purple's leg across yellow, which is hooked on teal beside
      it: a place that is not faithful was tried and drew teal back past
      purple's peg across yellow and orange, worse; 2 to 45 such twists in
      72 played boards a size, none at a start. Weigh drawing it round the
      peg's foot instead. And lesser:
      a target hole under ropes (B1 s1, B2 s2, B3 s1 and s3), a straight
      rope over a run of empty holes (B4 orange 24-29), a coil over holes
      (B1 start). "Unhooks" now names every rope a move lets go (B4).
