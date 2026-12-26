/**
 * A deal of tetrominoes, a part of the grown partition round each
 * (`sample.tetrominoes` with `deal.grow`): the pieces laid, the parts grown
 * and mended for the tier, and where the mend gives up, the parts the ladder
 * decided kept and the rest of the board laid again.
 */

import { drawRejected } from "../../contract/deal-census.ts";
import { mendDivision } from "../../generate/mend-division.ts";
import { tetrominoCells } from "../../solve/describe-runtime.ts";
import type { TetrominoSample } from "../sample.ts";
import { partitionOf } from "../segments/segment.ts";
import type { DealContext } from "./context.ts";
import { partsJudge } from "./partition.ts";
import type { Drawn } from "./samplers.ts";
import {
  growTetrominoRegions,
  layTetrominoes,
  nothingLaid,
  type TetrominoRegions,
} from "./tetromino-regions.ts";

/** The times in a row the undecided part of a board is laid again, and no
 * less of it left undecided, before the whole is. */
const RELAYINGS = 12;

/** Every so many of those, the parts beside the undecided ones are laid again
 * with them: a hole too small to lay well stays one. */
const WIDEN = 3;

/** The moves a mend may make without a new best. Fewer than a mend that must
 * draw the whole board again where it fails: at the 30 of those a 10x10 dealt
 * in 465 to 1,010 ms at the median by tier, and at this in 357 to 863
 * (2026-12-26). */
const STALL = 12;

/** The parts of `laid` with none of the cells `open`, and their pieces. */
function decided(
  { pieces, region }: TetrominoRegions,
  open: readonly number[],
): TetrominoRegions {
  const undecided = new Set(open.map((c) => region[c]));
  const kept = pieces.flatMap((_, r) => (undecided.has(r) ? [] : [r]));
  return {
    pieces: kept.map((r) => pieces[r]),
    region: region.map((r) => kept.indexOf(r)),
  };
}

export function tetrominoRegions(
  sample: TetrominoSample,
  cx: DealContext,
): Drawn | null {
  const { sp, rs, spent } = cx;
  const { grow } = cx.deal;
  if (grow === undefined) throw new Error("deal sample tetrominoes: no grow");
  const { value } = sample.tetrominoes;
  let kept = nothingLaid(sp);
  let fewest = sp.cells.length;
  for (let again = 0; again <= RELAYINGS; again++) {
    const laid = layTetrominoes(sp, kept, rs);
    if (laid === null) return null;
    const { region } = laid;
    const fixed = new Set(laid.pieces.flatMap((p) => tetrominoCells(sp, p)));
    const g = Int16Array.from(sp.cells, (c) => (fixed.has(c) ? value : sample.rest));
    growTetrominoRegions(sp, region, rs);
    const judge = {
      ...partsJudge(cx, grow, g, cx.p.diff, region),
      // The search for a second answer cost more than it saved: without it a
      // 10x10 dealt in half the time (2026-12-26).
      others: () => [],
    };
    const mended = mendDivision({
      grid: { w: sp.w, h: sp.h },
      regions: region,
      fixed,
      smallest: 4,
      judge,
      stall: STALL,
      rng: rs,
      spent,
    });
    if (mended) return { g, grown: { [grow.partition]: partitionOf(region) } };
    const { open } = judge.deduce();
    kept = decided(laid, open);
    const left = kept.region.filter((r) => r === -1).length;
    if (left < fewest) {
      fewest = left;
      again = 0;
    } else if (again % WIDEN === WIDEN - 1) {
      const { region: held } = kept;
      const beside = sp.cells.filter((c) => sp.adj4[c].some((d) => held[d] === -1));
      kept = decided(laid, [...open, ...beside]);
    }
  }
  return drawRejected("fill: the part left undecided laid again too often");
}
