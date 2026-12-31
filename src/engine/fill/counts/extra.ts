/** The row of counts (`counts.ts`), as the board's extra. */

import type { GamePref } from "../../contract/game.ts";
import { LEFT_BUTTON, stripModifiers } from "../../input/pointer.ts";
import type { FillExtra } from "../extra.ts";
import type { FillPlay, FillUi } from "../play.ts";
import {
  COUNT_STYLES,
  COUNTS_HEIGHT,
  type CountedKind,
  countedOf,
  countPressed,
  countRecords,
  countStyleOf,
  countsAcross,
  countsLayout,
  countsUi,
  DEFAULT_STYLE,
} from "./counts.ts";
import { paintCounts } from "./draw.ts";

function countedBy(play: FillPlay): CountedKind {
  const counted = countedOf(play);
  if (counted === null) throw new Error("play counts: the board has no row of counts");
  return counted;
}

export const counts: FillExtra = {
  has: (play) => countedOf(play) !== null,
  start: (ui) => {
    countsUi.put(ui, { style: DEFAULT_STYLE });
  },
  prefs: (play): readonly GamePref<FillUi>[] =>
    play.countStyle === undefined
      ? []
      : [
          {
            ...play.countStyle,
            type: "choices",
            choices: [...COUNT_STYLES],
            get: (ui) => countStyleOf(play, ui),
            set: (ui, v) => {
              countsUi.of(ui).style = v;
            },
          },
        ],
  records(play) {
    const counted = countedBy(play);
    return (b) => countRecords(b, counted);
  },
  colors: () => ({ graysPlaced: true }),
  drawn({ play, metrics, marginValues }) {
    const counted = countedBy(play);
    return {
      beneath: {
        name: "a row of counts",
        breaks: counted.kind,
        size: (w) => ({ across: countsAcross(w), height: COUNTS_HEIGHT }),
        paint: (f) => paintCounts(f, counted),
      },
      press({ b, ts, p, button }) {
        if (stripModifiers(button) !== LEFT_BUTTON) return "pass";
        const { x, y } = metrics.beneathAt(
          ts,
          metrics.depthOf(b, marginValues(b)),
          b.h,
        );
        const records = countRecords(b, counted);
        const lay = countsLayout(records, countsAcross(b.w));
        const i = countPressed(lay, x, y, ts, p.x, p.y);
        return i < 0 ? "pass" : { types: records[i].value };
      },
    };
  },
};
