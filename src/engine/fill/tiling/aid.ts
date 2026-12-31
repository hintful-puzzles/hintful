/**
 * The aids a player may turn on for pressing an edge of a tiling, upstream
 * Loopy's and one of this collection's: following an edge's new value along
 * the edges that force its way, and ruling out what a drawn line settles by
 * counting alone. Both go in the press's own move, so one Undo takes it all
 * back, as `aided` values the player is not judged by.
 */

import type { GridDot, GridEdge } from "../../board/grid/index.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import { type ClueKind, listOf } from "../clues.ts";
import type { BornModule } from "../game.ts";
import { type FillPlay, type FillUi, isLineValue } from "../play.ts";
import { tilingOf } from "./geometry.ts";
import { tilingUi } from "./ui.ts";

/** The automatic follow's choices: off, by the grid's shape, or skipping the
 * edges already ruled out too. */
const FOLLOW_OFF = 0;
const FOLLOW_GRID = 1;

/** The edges `clicked`'s value carries along: out from both its ends, through
 * each dot with one way on, while the edge there holds what `clicked` held. */
function followed(
  values: ArrayLike<number>,
  clicked: GridEdge,
  mode: number,
  ruledOut: number,
): number[] {
  const held = values[clicked.index];
  const edges = new Set<number>([clicked.index]);
  for (const start of [clicked.dot1, clicked.dot2]) {
    let dot: GridDot = start;
    let from = clicked;
    for (;;) {
      // Ruled-out edges are no way on, except while ruling out, where
      // skipping them would lead back along what is already marked.
      const ways = dot.edges.filter(
        (e) =>
          e !== from &&
          (mode === FOLLOW_GRID || held === ruledOut || values[e.index] !== ruledOut),
      );
      const [next] = ways;
      if (ways.length !== 1 || values[next.index] !== held) break;
      if (next === clicked) return [...edges];
      dot = next.dot1 === dot ? next.dot2 : next.dot1;
      from = next;
      edges.add(next.index);
    }
  }
  return [...edges];
}

/** The open edges the lines drawn on `values` settle: the rest at a dot with
 * as many lines as it takes, and round a face with as many as its clue. Only
 * the dots and faces of the edges `drawn` are looked at. */
function settled(
  module: BornModule,
  b: FillBoard,
  values: ArrayLike<number>,
  drawn: readonly GridEdge[],
  counts: ClueKind,
): number[] {
  const { play } = module;
  const g = tilingOf(b);
  const sp = spaceOf(module, b);
  const out = new Set<number>();
  const settle = (edges: readonly (GridEdge | null)[], full: number): void => {
    const at = edges.filter((e) => e !== null);
    // Exactly as many, never more: a board in error has no marks hung off it.
    if (at.filter((e) => isLineValue(play, values[e.index])).length !== full) return;
    for (const e of at) if (values[e.index] === 0) out.add(e.index);
  };
  const clues = listOf(b.dealt, counts);
  for (const e of drawn) {
    for (const dot of [e.dot1, e.dot2]) {
      const takes =
        module.takesOf?.(sp, b.dealt, dot.index) ?? play.lines?.takes ?? null;
      if (takes !== null) settle(g.dots[dot.index].edges, takes);
    }
    for (const face of [e.face1, e.face2]) {
      if (face === null) continue;
      const count = clues.valueAt[face.index];
      if (count >= 0) settle(face.edges, count);
    }
  }
  return [...out];
}

/** The move that sets edge `e` to `value`, with what the player's aids set
 * beside it. */
export function aidedPress(
  module: BornModule,
  play: Required<Pick<FillPlay, "secondary">> & FillPlay,
  b: FillBoard,
  ui: FillUi,
  e: number,
  value: number,
): { set: number[]; aided?: number[] } {
  const g = tilingOf(b);
  const slot = tilingUi.of(ui);
  const mode = play.tiling?.autoFollow === undefined ? FOLLOW_OFF : slot.autoFollow;
  const along =
    mode === FOLLOW_OFF ? [e] : followed(b.values, g.edges[e], mode, play.secondary);
  const aided = along.filter((x) => x !== e).flatMap((x) => [x, value]);
  const ruled = play.tiling?.autoRuleOut;
  if (ruled !== undefined && slot.autoRuleOut && isLineValue(play, value)) {
    const values = b.values.slice();
    for (const x of along) values[x] = value;
    for (const x of settled(
      module,
      b,
      values,
      along.map((x) => g.edges[x]),
      ruled.counts,
    ))
      aided.push(x, play.secondary);
  }
  return { set: [e, value], ...(aided.length === 0 ? {} : { aided }) };
}
