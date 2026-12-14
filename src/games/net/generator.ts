/**
 * Net board generation — an idiomatic port of `new_game_desc` in net.c, which
 * settles its networks by the description's ladder (`solver.ts`) where
 * upstream ran its own solver, so a seed deals upstream's board only where
 * the two settle alike.
 *
 * The RNG-consuming phases, in upstream's order:
 *
 *   1. Grow the solved grid outward from the center as a spanning tree.
 *   2. Run the ladder + `perturb` until it settles the grid (regenerating
 *      from scratch if perturbation stalls). An Unreasonable board stops
 *      this short, at the first grid the ladder cannot settle that a search
 *      proves has one answer.
 *   3. Collect the barrier candidates (edges the solution leaves unwired) and
 *      save the solved grid as `aux`.
 *   4. Shuffle: rotate every tile a random amount, reshuffle out of any loop,
 *      and require at least one mismatched non-wrapping edge (so the start isn't
 *      accidentally already solved).
 *   5. Choose barrier locations from the candidates.
 *
 * The ladder finishes an Easy board from its walls because it settled the
 * network without them: a wall only adds a side known, and every technique
 * concludes at least as much from more known sides.
 *
 * Barriers are chosen *after* the shuffle so that raising the barrier rate on a
 * fixed seed extends the previous barrier set rather than replacing it.
 */

import { retryLimit } from "../../engine/contract/retry-limit.ts";
import {
  rewireStalled,
  SETTLED,
  scrambleTurns,
} from "../../engine/generate/wire-network.ts";
import {
  collectBarrierCandidates,
  encodeWireDesc,
  growSpanningTree,
  placeBarriers,
} from "../../engine/mechanics/wires.ts";
import type { RandomState } from "../../engine/random/index.ts";
import {
  DEALING_BUDGET,
  DIFF_EASY,
  dealUnreasonable,
} from "../../engine/solve/answer-search.ts";
import { finishes, searchAnswers, settle } from "./solver.ts";
import { type NetParams, newState } from "./state.ts";

export function newDesc(p: NetParams, rs: RandomState): { desc: string; aux: string } {
  return p.diff === DIFF_EASY ? easyBoard(p, rs) : unreasonableBoard(p, rs);
}

/** An Easy board: a network rewired until the ladder settles it. */
function easyBoard(p: NetParams, rs: RandomState): { desc: string; aux: string } {
  return shuffled(p, rs, network(p, rs, false));
}

/**
 * An Unreasonable board: a network caught on its way to an Easy one, where
 * the ladder still stops short and the search proves the network is the only
 * answer. Walls can only tell the ladder more, so the board is asked again
 * with them, as every candidate is.
 */
function unreasonableBoard(
  p: NetParams,
  rs: RandomState,
): { desc: string; aux: string } {
  const { desc, aux } = dealUnreasonable({
    label: `net: Unreasonable generation (${p.w}x${p.h})`,
    draw() {
      const board = shuffled(p, rs, network(p, rs, true));
      return { ...board, state: newState(p, board.desc) };
    },
    deduced: ({ state }) => finishes(state),
    answer: ({ state }, budget) => searchAnswers(state, budget, true),
  });
  return { desc, aux };
}

/**
 * A network with one answer and no walls to go by: a tree drawn at random,
 * rewired where the ladder could not settle it until it can, as upstream
 * rewires where its solver could not. With `stuck`, the rewiring stops at
 * the first network the ladder's first ideas cannot settle and a search over
 * them proves has one answer within the dealing budget; one that needs more
 * is rewired like any other the search does not call unique. That is far
 * likelier than a tree being such a network as it is first drawn. Whether
 * the whole ladder finishes it is the deal's question, asked once.
 */
function network(p: NetParams, rs: RandomState, stuck: boolean): Uint8Array {
  const { w, h } = p;
  const wh = w * h;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const tiles = new Uint8Array(wh);
  const board = {
    w,
    h,
    tiles,
    barriers: new Uint8Array(wh),
    wrapping: p.wrapping,
  };

  // The outer loop is upstream's `begin_generation` label: the uniqueness gate
  // may give up and restart the whole grid.
  const attempt = retryLimit(
    stuck ? "net: a network the ladder cannot settle" : "net: generation",
  );
  beginGeneration: for (;;) {
    attempt();

    tiles.fill(0);

    growSpanningTree(tiles, w, h, p.wrapping, cx, cy, rs);

    let prevn = -1;
    // The ladder marks settled tiles LOCKED; the boundary between locked and
    // unlocked tiles bounds an ambiguous region, which `perturb` rewires.
    for (;;) {
      const settled = settle(w, h, tiles, null, p.wrapping, stuck);
      if (stuck) {
        // A network the ladder's first ideas settle is an Easy one: draw
        // another. One the whole ladder settles is refused as the deal
        // asks it once.
        if (settled) continue beginGeneration;
        if (searchAnswers(board, DEALING_BUDGET, true).kind === "one") break;
      } else if (settled) break;
      const n = rewireStalled(w, h, tiles, p.wrapping, rs);

      // If we couldn't reduce the number of ambiguous sections, give up and
      // regenerate the whole grid.
      if (prevn !== -1 && prevn <= n) continue beginGeneration;
      prevn = n;
    }

    // The ladder left LOCKED bits everywhere; clear them.
    for (let i = 0; i < wh; i++) tiles[i] &= ~SETTLED;

    return tiles;
  }
}

/** The board of a finished network: its tiles turned at random, and walls
 * drawn across some of the sides it leaves unwired. `tiles` is scrambled. */
function shuffled(
  p: NetParams,
  rs: RandomState,
  tiles: Uint8Array,
): { desc: string; aux: string } {
  const { w, h } = p;
  const barriers = new Uint8Array(w * h);

  // Barrier candidates are the edges the solution leaves unwired (before the
  // shuffle, since that is the grid the barriers must be compatible with).
  const candidates = collectBarrierCandidates(tiles, w, h, p.wrapping);

  // The unshuffled grid is the solution; `solve()` replays it.
  const aux = Array.from(tiles, (t) => (t & 0xf).toString(16)).join("");

  scrambleTurns(tiles, w, h, rs);
  placeBarriers(barriers, candidates, w, h, p.barrierProbability, rs);

  return { desc: encodeWireDesc(tiles, barriers, w, h, p.wrapping), aux };
}
