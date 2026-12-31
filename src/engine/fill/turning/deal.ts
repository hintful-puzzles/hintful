/**
 * The answer of a board of turned pieces (`deal.sample`'s `turned`, upstream
 * net.c's `new_game_desc`): a tree of wire grown from the middle square,
 * rewired where the ladder cannot settle it until it can, then each piece
 * turned at random and walls drawn across sides the tree leaves unwired.
 *
 * At a search tier the rewiring stops instead at the first network the
 * sample's `quick` techniques cannot settle and a search over them proves has
 * one answer, which is far likelier than a tree being such a network as it is
 * first grown. Whether the whole ladder finishes it is the deal's question,
 * asked once: those techniques settle most networks, and asking the whole
 * ladder at every rewiring cost a 9x11 wrapping deal seconds (2026-09).
 */

import { retryLimit } from "../../contract/retry-limit.ts";
import { settingOf } from "../../game-id/settings/settings.ts";
import { rewireStalled, SETTLED, scrambleTurns } from "../../generate/wire-network.ts";
import {
  collectBarrierCandidates,
  growSpanningTree,
  placeBarriers,
} from "../../mechanics/wires.ts";
import { DEALING_BUDGET } from "../../solve/answer-search.ts";
import { ladderTechniques, runLadder } from "../../solve/ladder-runtime.ts";
import type { Clues } from "../board.ts";
import type { DealContext } from "../deal/context.ts";
import type { Drawn } from "../deal/samplers.ts";
import type { TurnedSample } from "../sample.ts";
import { searchAgainst, searches } from "../search.ts";
import { capsOf, isAnswerOf, marksOf } from "../solving.ts";
import {
  type TurnedGeometry,
  turnedClues,
  turnedGeometry,
  valuesOfWires,
} from "./turning.ts";

export function drawTurned(sample: TurnedSample, cx: DealContext): Drawn {
  const { module, p, rs } = cx;
  const turns = module.play?.turns;
  if (turns === undefined) throw new Error("deal sample turned: no `play.turns`");
  const { w, h } = p;
  const wraps = cx.sizes[turns.wraps] === 1;
  const g = turnedGeometry(w, h, wraps);
  const quick = new Set(sample.turned.quick);
  const stuck = searches(module) && p.diff === module.tiers.length - 1;
  const tiles = network(cx, g, wraps, stuck ? quick : null);

  // A wall may stand only where the grown tree wires nothing.
  const candidates = collectBarrierCandidates(tiles, w, h, wraps);
  const answer = valuesOfWires(g, tiles);
  scrambleTurns(tiles, w, h, rs);
  const barriers = new Uint8Array(w * h);
  const rate = settingOf(cx.deal, p, sample.turned.walls);
  placeBarriers(barriers, candidates, w, h, rate, rs);
  // With the sizes, which the board reads to wrap and no rule names.
  const own = { ...cx.given, ...turnedClues(turns, g, tiles, barriers) };
  return { g: answer, grown: null, own };
}

/** `own` beside the clues the params give. */
const withGiven = (cx: DealContext, own: object) => ({ ...cx.given, ...own }) as Clues;

/**
 * The wires of a tree through every square that the ladder settles with no
 * walls to go by, or with `stuck`, the techniques a search tier rewires by,
 * one they do not and a search over them proves has one answer. A wall only
 * adds a side known, so the ladder settles the board with its walls too.
 */
function network(
  cx: DealContext,
  g: TurnedGeometry,
  wraps: boolean,
  stuck: ReadonlySet<string> | null,
): Uint8Array {
  const { module, p, rs } = cx;
  const turns = module.play?.turns;
  if (turns === undefined) throw new Error("deal sample turned: no `play.turns`");
  const { w, h } = p;
  const tiles = new Uint8Array(w * h);
  const bare = new Uint8Array(w * h);
  const cap = searches(module) ? module.tiers.length - 2 : p.diff;

  /** Marks each square of `tiles` whose every side the ladder settles, and
   * whether that is all of them, and an answer. */
  const settle = () => {
    const board = cx.board(withGiven(cx, turnedClues(turns, g, tiles, bare)));
    const { marks, ok, entries } = marksOf(module, board);
    const ladder =
      stuck === null ? entries : entries.filter((e) => stuck.has(e.id as string));
    const possible =
      ok && !runLadder(marks, ladderTechniques(marks, ladder, capsOf(module, cap), {}));
    let all = possible;
    for (let i = 0; i < w * h; i++) {
      if (possible && g.sp.cellEdges[i].every((e) => marks.grid[e] !== 0))
        tiles[i] |= SETTLED;
      else {
        tiles[i] &= ~SETTLED;
        all = false;
      }
    }
    return { board, all: all && isAnswerOf(module, board, marks.grid) };
  };

  const attempt = retryLimit(
    stuck === null ? "fill: a network" : "fill: a network the ladder cannot settle",
  );
  grow: for (;;) {
    attempt();
    tiles.fill(0);
    growSpanningTree(tiles, w, h, wraps, { x: w >> 1, y: h >> 1 }, rs);
    let before = Number.POSITIVE_INFINITY;
    for (;;) {
      const { board, all } = settle();
      if (stuck === null) {
        if (all) break;
      } else {
        // One the quick techniques settle is a lower tier's: grow another.
        if (all) continue grow;
        const found = searchAgainst(
          module,
          board,
          valuesOfWires(g, tiles),
          DEALING_BUDGET,
          stuck,
        );
        if (found.kind === "one") break;
      }
      const stalled = rewireStalled(w, h, tiles, wraps, rs);
      // Rewiring that narrows nothing is given up on.
      if (before <= stalled) continue grow;
      before = stalled;
    }
    return tiles.map((t) => t & ~SETTLED);
  }
}
