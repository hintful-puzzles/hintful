/** The `dots` segment: a two-valued kind at cells or centers as upstream's
 * dot runs. */

import { readDotRuns, writeDotRuns } from "../../game-id/dot-runs.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { type SegmentKind, universeOf } from "./segment.ts";

/** Its value the letter's case (`cases`, lowercase then uppercase), after
 * `before` and written only where one is dealt where `before` is given; in
 * the runs' open form where `closed` is false. */
export type DotsSegment = {
  readonly dots: string;
  readonly cases: readonly [number, number];
  readonly before?: string;
  readonly closed?: false;
};

export const dots: SegmentKind<DotsSegment> = {
  encode(seg, { sp, deal, listOf }) {
    const list = listOf(seg.dots);
    // Behind its mark, the segment is written only where it holds a clue.
    if (seg.before !== undefined && list.at.length === 0) return "";
    const [lower, upper] = seg.cases;
    return (
      (seg.before ?? "") +
      writeDotRuns(
        sp[universeOf(deal, seg.dots)].length,
        (c) => {
          const v = list.valueAt[c];
          return v === upper ? 1 : v === lower ? 0 : null;
        },
        seg.closed ?? true,
      )
    );
  },
  decode(seg, { r, sp, deal, out }) {
    const at: number[] = [];
    const v: number[] = [];
    const n = sp[universeOf(deal, seg.dots)].length;
    if (seg.before === undefined || r.accept(seg.before))
      readDotRuns(
        r,
        n,
        (c, kind) => {
          at.push(c);
          v.push(seg.cases[kind]);
        },
        seg.closed ?? true,
      );
    out[seg.dots as keyof typeof out] = clueList(at, v, n);
  },
};
