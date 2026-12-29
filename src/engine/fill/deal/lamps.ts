/**
 * The deal of a board of lamps (`deal.sample`'s `lamps`), each lamp needed for
 * the board to have its one answer. An Easy board is made so that its lamps
 * settle a switch each, one after another. Any other is lamps of two or three
 * wires drawn round an answer until it is the only one, and kept where it is of
 * the tier asked (`lamps/plan.ts`).
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { answerUpToTwo, dealUnreasonable } from "../../solve/answer-search.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clues } from "../board.ts";
import { encodeDesc } from "../desc.ts";
import type { FillDeal, FillParams } from "../game-id.ts";
import { rowsFor } from "../lamps/geometry.ts";
import {
  DOWN,
  isLit,
  type Lamp,
  otherSide,
  switchOf,
  UP,
  wayOf,
  wireOf,
} from "../lamps/lamps.ts";
import { answersOf, LAMP_TIERS, onlyWantedMet, tierOfLamps } from "../lamps/plan.ts";
import { type DealtFillModule, dealContext } from "./context.ts";

const eitherWay = (rs: RandomState): number => (randomUpto(rs, 2) === 0 ? UP : DOWN);

const inOrder = (wires: Wires): Lamp => [...wires].sort((s, t) => s - t);
type Wires = readonly number[];

/** A few of `from`, at least `least` of them where it has so many, drawn at
 * random. */
function someOf(from: readonly number[], least: number, rs: RandomState): number[] {
  const order = [...from];
  shuffle(order, rs);
  return order.slice(0, least + randomUpto(rs, 2));
}

/** Lamps that settle a switch each: every one's other wires are to switches
 * settled before it, the way that leaves them dead. */
function chainTo(answer: readonly number[], rs: RandomState): Lamp[] {
  const order = [...answer.keys()];
  shuffle(order, rs);
  const lamps = order.map((x, k) =>
    inOrder([
      wireOf(x, answer[x]),
      ...someOf(order.slice(0, k), 1, rs).map((y) => otherSide(wireOf(y, answer[y]))),
    ]),
  );
  shuffle(lamps, rs);
  return lamps;
}

/** Whether `lamp` is lit where bit `x` of `m` is set for a switch that is down. */
const litAt = (lamp: Lamp, m: number): boolean =>
  lamp.some((s) => ((m >> switchOf(s)) & 1) === wayOf(s) - 1);

/** Lamps of two or three wires that leave `answer` alone, none without another. */
function lampsRound(answer: readonly number[], rs: RandomState): Lamp[] {
  const boards = Array.from({ length: 2 ** answer.length }, (_, m) => m);
  let left = boards;
  let lamps: Lamp[] = [];
  const attempt = retryLimit("fill: lamps round an answer");
  while (left.length > 1) {
    attempt();
    const lamp = inOrder(
      someOf([...answer.keys()], 2, rs).map((x) => wireOf(x, eitherWay(rs))),
    );
    if (!isLit(answer, lamp)) continue;
    const next = left.filter((m) => litAt(lamp, m));
    // One that rules nothing out would only be taken out again.
    if (next.length === left.length) continue;
    left = next;
    lamps.push(lamp);
  }
  shuffle(lamps, rs);
  for (const lamp of [...lamps]) {
    const rest = lamps.filter((l) => l !== lamp);
    let answers = 0;
    for (const m of boards) if (rest.every((l) => litAt(l, m)) && ++answers > 1) break;
    if (answers === 1) lamps = rest;
  }
  return lamps;
}

interface Drawn {
  readonly answer: readonly number[];
  readonly lamps: readonly Lamp[];
}

/** The first board drawn that is of the tier `diff`. */
function drawnAt(diff: number, switches: number, draw: () => Drawn | null): Drawn {
  const top = LAMP_TIERS.length - 1;
  if (diff === top)
    return dealUnreasonable<Drawn>({
      label: `fill: lamps on ${switches} switches`,
      draw,
      deduced: ({ lamps }) => tierOfLamps(switches, lamps) < top,
      answer: ({ lamps }) => answerUpToTwo(answersOf(switches, lamps, 2), (g) => g),
    });
  const attempt = retryLimit("fill: deal");
  for (;;) {
    attempt();
    const drawn = draw();
    if (drawn === null) continue;
    if (tierOfLamps(switches, drawn.lamps) === diff) return drawn;
    drawRejected("fill: the lamps are of another tier");
  }
}

export function dealLamps(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
): { desc: string; aux: string } {
  const named = module.play?.lamps;
  if (named === undefined) throw new Error("deal lamps: no board of lamps");
  const cx = dealContext(module, deal, p, rs);
  const switches = cx.sp.cells.length;
  const draw = (): Drawn | null => {
    const answer = Array.from({ length: switches }, () => eitherWay(rs));
    const lamps = p.diff === 0 ? chainTo(answer, rs) : lampsRound(answer, rs);
    if (lamps.length > rowsFor(switches)) {
      drawRejected("fill: more lamps than the board has rows for");
      return null;
    }
    // An Easy board always has such a switch: the last its chain settles.
    if (p.diff > 0 && onlyWantedMet(switches, lamps)) {
      drawRejected("fill: a switch wanted one way alone where a note is due");
      return null;
    }
    return { answer, lamps };
  };
  const { answer, lamps } = drawnAt(p.diff, switches, draw);
  const wired = lamps.map((lamp) => {
    const values = Array<number>(switches).fill(0);
    for (const s of lamp) values[switchOf(s)] = wayOf(s);
    return values;
  });
  const clues = {
    ...cx.given,
    [named.kind]: { n: wired.length, [named.wires]: wired },
  } as unknown as Clues;
  return { desc: encodeDesc(module, deal, cx.sp, clues), aux: encodeAnswer(answer) };
}
