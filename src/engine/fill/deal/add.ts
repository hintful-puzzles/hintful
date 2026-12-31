/**
 * The deal of a hidden kind that is `added`: the board starts with only the
 * clues its `keep` keeps, clues are added one at a time in a random order
 * while each takes the ladder further, until it finishes the board at the
 * tier, and then each but the kept is taken off where it still does (upstream
 * tracks.c's `add_clues`).
 *
 * Where the kind is the one a board's squares are dealt lifted as
 * (`play.lifted`), its clue draws a square's lines, so no square without one
 * may show two of them from the squares beside it, and none is added at a
 * square whose two lines the ladder already has.
 */

import { shuffle } from "../../board/shuffle.ts";
import { need } from "../../contract/need.ts";
import { type Clues, listOf } from "../clues.ts";
import { solveBoard } from "../solving.ts";
import type { DealContext } from "./context.ts";
import type { Hide } from "./hide.ts";

/** Whether some square none of whose clues is `given` shows two lines, from
 * the given squares beside it. */
function showsPhantom(
  sp: DealContext["sp"],
  isLine: (e: number) => boolean,
  given: ReadonlySet<number>,
): boolean {
  const seen = new Uint8Array(sp.cells.length);
  for (const e of sp.edges) {
    if (!isLine(e)) continue;
    const a = sp.edgeEnds[2 * e];
    const b = sp.edgeEnds[2 * e + 1];
    if (given.has(a) === given.has(b)) continue;
    if (++seen[given.has(a) ? b : a] === 2) return true;
  }
  return false;
}

export function addUpTo(
  cx: DealContext,
  hide: Hide,
  clues: Clues,
  g: ArrayLike<number>,
  tier: number,
): Clues | null {
  const { module, rs, sp, finishes, board } = cx;
  const kind = need(cx.hide.kind, "the clue kind the deal hides");
  const list = listOf(clues, kind);
  const lifted = module.play?.lifted === kind;
  const line = module.play?.primary;
  /** Whether some square given no clue of `shown` shows two lines. */
  const phantom = (shown: readonly number[]): boolean =>
    lifted &&
    line !== undefined &&
    showsPhantom(sp, (e) => g[e] === line, new Set(shown.map((i) => list.at[i])));
  /** What the ladder makes of a board showing only `shown`, and the edges or
   * squares it decided. */
  const solve = (shown: readonly number[]) => {
    const { verdict, values } = solveBoard(
      module,
      board(hide.keeping(clues, shown)),
      tier,
    );
    return { verdict, values, decided: values.reduce((n, v) => n + (v ? 1 : 0), 0) };
  };
  /** Whether the tier below finishes it, which leaves it too easy. */
  const tooEasy = (shown: readonly number[]): boolean =>
    tier > 0 && finishes(hide.keeping(clues, shown), tier - 1);

  const kept = hide.keptOf(clues);
  let shown = [...kept].sort((a, b) => a - b);
  if (phantom(shown)) return null;
  let at = solve(shown);
  if (at.verdict === "solved")
    return tooEasy(shown) ? null : hide.keeping(clues, shown);

  const order = Array.from({ length: list.at.length }, (_, i) => i).filter(
    (i) => !kept.has(i),
  );
  shuffle(order, rs);
  let done = false;
  for (const i of order) {
    // A square whose two lines the ladder has would say nothing new.
    if (
      lifted &&
      sp.cellEdges[list.at[i]].filter((e) => at.values[e] === line).length === 2
    )
      continue;
    const next = [...shown, i].sort((a, b) => a - b);
    if (phantom(next)) continue;
    const got = solve(next);
    if (got.verdict === "solved") {
      if (tooEasy(next)) continue;
      shown = next;
      done = true;
      break;
    }
    if (got.decided > at.decided) {
      shown = next;
      at = got;
    }
  }
  if (!done) return null;

  const added = shown.filter((i) => !kept.has(i));
  shuffle(added, rs);
  for (const i of added) {
    const without = shown.filter((j) => j !== i);
    if (!phantom(without) && finishes(hide.keeping(clues, without), tier))
      shown = without;
  }
  return hide.keeping(clues, shown);
}
