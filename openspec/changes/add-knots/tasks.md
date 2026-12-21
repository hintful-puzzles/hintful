## Next

5.24 waits on the owner's word on its proposal (below); build what they
choose, then 4.5, the owner's look, the playtest going on; fix what they
choose of 5.16, and archive on their word.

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
      after section 5. Its question, room for a single hook, is answered
      by 5.18: no rule of room at all. Show them, too, what was weighed and kept: ropes lie over
      empty holes as on a pegboard, and the hint's ring is painted over the
      ropes, so a target hole under them still shows (5.14); and a rope
      going round two pegs on either side draws an S that can sit beside
      another rope's (B4 after its second step, purple by magenta); and
      5.15's kept faults.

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
- [x] 5.11 No round cap mid-rope at a twist or crossing; a coil with room
      only along a third rope (B1) stays, clear of ropes kept a preference.
- [x] 5.12 Ropes round pegs: B2's yellow goes round; a strand crossing the
      peg's rope beside the peg goes round wider, so that rope shows.
- [x] 5.13 A self-crossing painted as a crossing and an edged fold; no
      dealt rope caught on two at one point. Such a rope in play folding at
      a peg is the question in 4.5 (design.md § "Risks / Trade-offs").
- [x] 5.14 A single hook hemmed in along its legs is drawn round the peg,
      on its own rope's side; B3's own stays (4.5's question). The lesser
      faults are kept for the owner's look (4.5); "unhooks" names every rope.
- [x] 5.15 The fourth reading (C1 to C4, seeds `fourth-a` to `-d`): every
      sentence true; its drawing faults fixed but two kept for 4.5: a third
      rope across a hook on its taut point (C2 s1), a twist moved by a move.
- [ ] 5.16 The fifth reading (31 steps; `npm run game-id -- knots <size>
      --seed fifth-a` to `-d`: D1 4x4r3, D2 4x6r4, D3 5x6r5, D4 6x6r6).
      Every sentence true, every mark on what it names, every freed rope
      shining. A step says one effect, the first in `say`'s order: D2 s3
      unhooks yellow from magenta and unwinds it once from teal, and says the
      first; kept. Drawing, worst first, held for 4.5:
      - A hook hidden under a peg, no crossing shown (D3 s2, s3: magenta on
        orange at orange's peg 3,2): 4.5's question.
      - A lump with capped stubs on the ringed target hole (D2 s0, magenta
        and purple at 2,1); a center where teal seems cut and doubles past its
        own peg (D4 s0, s1, 2 to 3.7 by 1.4 to 3).
      - Ropes folding back past a hook in capped hairpins (D1 s1 teal, D2 s0
        to s3 yellow, teal and magenta, D3 s0 and s1 orange).
      - A twist moving when only another rope moved (D1 s0 to s1, D2 s0 to
        s1, D4 s0 to s1).
      - Twists of three turns or more too small to count unzoomed (D1 s0,
        D2 s0 to s2); ropes drawn round pegs reading as held (D3 s3 to s5
        yellow between 2,2 and 3,2).
- [x] 5.17 The owner found moving an end too slow to playtest: a press
      judged the position's every move; now its piece's alone, a board with
      no coil judged without its shapes (design.md § "Input").
- [x] 5.18 The owner's second playtest: no rule of room; a pair wound twice
      at most, a third turn refused with its reason in the status line
      (design.md § "The board, the id and the deal").
- [x] 5.19 The owner's third look: a deal hooks a pair once at most, and
      4x4 has 4 ropes (design.md § "The board, the id and the deal").
- [x] 5.20 The owner asked for smooth animation everywhere: a move's ropes
      glide 0.2 s from the old lines to the new, a dragged end from where
      it was let go (design.md § "The taut drawing").
- [x] 5.21 The owner's fourth look: a rope's taut line exactly through
      another's peg made a hook nothing showed; an end on a line is no
      crossing, and a dragged rope runs straight to its first twist.
- [ ] 5.22 The plain step ("Move the ringed end to the ringed hole.") says
      no reason, and fires on 18 of 793 positions the scan walked
      (2026-12-21): say what the move prepares, or find a line that does.
- [x] 5.23 Ropes' minimum is 3: two ropes, hooked once, never dealt. The
      owner allowed refusing two-rope IDs (2026-12-21). 5x5 with 3 ropes
      takes up to 5 s to deal (Custom only).
- [ ] 5.24 The owner (2026-12-22): "something is overcomplicated in the
      algorithm"; examine what could be simplified while making this board
      play as it looks: `6x6r6:12-5:0b;2-29:1b;31-14:2b3b;32-21:2a;0-27:1a;10-25:0b3b/011100010110100`.
      Its hint moves teal's end from (2,2) to (4,4): in one move teal comes
      off both olive and pink, and lies under pink, which the owner could
      not follow. The end's path runs exactly over pink's peg at (3,3).
      Report the simplification to the owner before building it.
      Found (2026-12-22): `NUDGE` tilts the carried end's path 1e-5 so the
      path passes a hair on pink's rope's side of its peg; it counts as
      crossing pink, teal's over leg slides off and teal is left under pink.
      With the path as drawn, over the peg, teal unhooks from olive alone
      and stays hooked on pink. Census, 8 deals a size played 6 random moves
      (4x4r4, 4x6r4, 5x6r5, 6x6r6): hooks exactly on a peg 41%, 36%, 29%,
      44%; twists drawn off their point 67%, 81%, 82%, 84%, past half a hole
      29%, 35%, 31%, 48%; legal moves carrying an end exactly over a peg
      17%, 15%, 13%, 16%, over a hook 5%, 4%, 3%, 2%. Weighed and dropped:
      straight ropes with hooks only at crossings, which cannot draw a hook
      between ropes that do not cross. **Asked of the owner:** (1) one tie
      rule in place of the nudge: a path meeting a rope only at its peg
      crosses nothing there, the hole an end leaves settled by the side its
      rope came from; (2) every hook drawn where the model holds it, a hook
      on a peg as its rope bent round that peg, no twist moved and no rope
      bent round a peg it passes; most of `hooked-ropes-twist.ts`'s placing
      and the deal's `ropeOverPeg` and `caughtOnTwoAtOnce` go.
- [x] 5.25 hooked-ropes-board.test.ts cost 189 s on CI, over 120 s a file:
      its peg twist test deals 10 boards of 4 ropes, not 40 of 3 (13 such
      twists); the file takes 20 s locally, not 60.
