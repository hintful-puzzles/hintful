/**
 * Whether a board hidden from is one of the asked tier: the last phase of a
 * draw below a search tier.
 */

import { isOn } from "../../game-id/settings/settings.ts";
import { type Caps, ladderTechniques, runLadder } from "../../solve/ladder-runtime.ts";
import type { Clues } from "../board.ts";
import { capsOf, isAnswerOf, marksOf } from "../solving.ts";
import type { DealContext } from "./context.ts";
import { hidesAny } from "./keeping.ts";

/** What a board of answer `g` is refused for, by the census's stage; `null`
 * where it is kept. Each check in turn, the cheapest refusal first. */
export function refusalOf<C extends Clues<C>>(
  cx: DealContext<C>,
): (clues: C, g: ArrayLike<number>) => string | null {
  const { module, deal, p, sp, variations, finishes } = cx;
  const placesAlone = placedAlone(cx);
  /** For each other scale this board's ladder runs an entry of, the caps of
   * the asked tier with that scale a tier under its top: a board is held to
   * need the top of each, as it is held to need the asked tier. */
  const belowTops: readonly Caps[] = Object.entries(module.scales ?? {})
    .filter(
      ([scale, tiers]) =>
        tiers.length > 1 &&
        module.ladder.some(
          (e) =>
            e.scale === scale &&
            (e.variation === undefined || variations.includes(e.variation)),
        ),
    )
    .map(([scale, tiers]) => ({
      ...capsOf(module, p.diff),
      [scale]: tiers.length - 2,
    }));
  const blank = module.play?.blank;
  return (clues, g) => {
    // A few techniques, and no answer check: cheaper than a finish.
    if (placesAlone?.(clues, g) === true)
      return "fill: the refused techniques alone place the value's squares";
    // Solved as `status` judges it: an open cell reads as `play.blank`, so a
    // board that gives every other value of its answer leaves nothing to do,
    // as one that gives them all does.
    const dealt = cx.board(clues);
    const read = dealt.values.map((v) => v || (blank ?? 0));
    if ((blank !== undefined || !read.includes(0)) && isAnswerOf(module, dealt, read))
      return "fill: the board is dealt solved";
    if (!finishes(clues, p.diff))
      return "fill: the tier stops short with the clues left";
    if (p.diff > 0 && finishes(clues, p.diff - 1))
      return "fill: the tier below finishes the board";
    // Upstream's solo.c merges Killer cages until the grade is
    // `DIFF_KINTERSECT` on the killer scale as well as the asked tier.
    if (belowTops.some((caps) => finishes(clues, caps)))
      return "fill: another scale's tier below its top finishes the board";
    // A board a flag asked to hide a kind hides one of it (upstream boats.c
    // refused a stripped board that showed every number).
    if (
      deal.hide?.some(
        (h) =>
          h.when !== undefined &&
          isOn(deal, p, h.when) &&
          !hidesAny(clues, deal, sp, h.kind),
      )
    )
      return "fill: the board hides none of the flag's kind";
    return null;
  };
}

/** Whether `deal.refuse`'s techniques alone, at the asked tier, place
 * every square of answer `g` that holds the refused value; `null` where the
 * deal refuses no such board. */
function placedAlone<C extends Clues<C>>(
  cx: DealContext<C>,
): ((clues: C, g: ArrayLike<number>) => boolean) | null {
  const { module, deal, p, sp, sizes, board } = cx;
  const by = deal.refuse?.by;
  if (by === undefined) return null;
  if (module.refusePlaces === undefined)
    throw new Error("deal: a refuse, and no value it places");
  const v = module.refusePlaces(sp, sizes);
  const caps = capsOf(module, p.diff);
  return (clues, g) => {
    const { marks, ok, entries } = marksOf(module, board(clues));
    if (!ok) return false;
    const alone = entries.filter((e) => by.includes(e.id));
    if (runLadder(marks, ladderTechniques(marks, alone, caps, {}))) return false;
    for (let c = 0; c < g.length; c++)
      if (g[c] === v && marks.grid[c] !== v) return false;
    return true;
  };
}
