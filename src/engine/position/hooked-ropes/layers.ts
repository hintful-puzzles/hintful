/**
 * A board of hooked ropes (`board.ts`) as a planning game's layers:
 * the holes are the grid's cells, and two layers hold the rest. The pegs are
 * a layer of a value a hole, which a description's move carries from hole to
 * hole as any piece. The tangle, each rope's bends in order and which lies
 * over at each crossing, is one layer no formula reads: a list of
 * numbers as long as it needs, which the rope board alone writes. A board may
 * have two layers more, a value a hole: whose sockets the holes are, and which
 * holes keep the end in them (`task.ts`).
 */

import type { Point } from "../../contract/types.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import {
  bendPoint,
  crossed,
  freeRopes,
  GRAIN,
  type HookedBoard,
  type Rope,
} from "./board.ts";
import { moveEnd, type Refusal, takenOut } from "./moves.ts";
import { entangled, type RopeTask } from "./task.ts";

/** The layers of a board of hooked ropes, by name, as its description draws
 * them and its ID writes them. */
export interface RopeLayers {
  /** The pegs: 0 an empty hole. */
  readonly pegs: string;
  /** The ropes' bends and crossings. */
  readonly tangle: string;
  /** By hole, the rope whose socket it is, counted from 1, or 0; all 0 on a
   * board whose ropes are to be taken out. */
  readonly homes?: string;
  /** 1 on a hole whose end cannot be moved. */
  readonly fixed?: string;
}

/** The sockets of a grid `w` wide of `size` holes, a unit apart, in reading
 * order. */
export const socketGrid = (w: number, size: number): Point[] =>
  Array.from({ length: size }, (_, s) => ({ x: s % w, y: Math.floor(s / w) }));

/** The peg of end `end` of rope `rope`, as the peg layer holds it: 0 is an
 * empty hole. */
const pegOf = (rope: number, end: 0 | 1): number => 2 * rope + end + 1;

/** The rope and end of a peg the layer holds, which is not 0. */
const endOfPeg = (peg: number): { rope: number; end: 0 | 1 } => ({
  rope: (peg - 1) >> 1,
  end: ((peg - 1) & 1) as 0 | 1,
});

/** The board the layers hold: `peg` a value a hole, and `tangle` the number
 * of ropes, then each rope's count of bends and each bend's place on their
 * grid, then for each crossing, in the order `crossed` gives them, 1 where
 * the first of its two lies over. A rope with no peg is off. */
export function hookedOf(
  w: number,
  peg: ArrayLike<number>,
  tangle: ArrayLike<number>,
): HookedBoard {
  const n = tangle[0];
  const ends: [number, number][] = Array.from({ length: n }, () => [-1, -1]);
  for (let s = 0; s < peg.length; s++) {
    if (peg[s] === 0) continue;
    const { rope, end } = endOfPeg(peg[s]);
    ends[rope][end] = s;
  }
  let at = 1;
  const ropes: (Rope | null)[] = ends.map((e, a) => {
    const k = tangle[at++];
    const bends: Point[] = [];
    for (let i = 0; i < k; i++, at += 2)
      bends.push(bendPoint(a, { x: tangle[at] / GRAIN, y: tangle[at + 1] / GRAIN }));
    if (e[0] !== -1 && e[1] !== -1) return { ends: e, bends };
    if (e[0] !== e[1] || k > 0)
      throw new Error("hooked-ropes: a rope half off, or bent and off");
    return null;
  });
  const sockets = socketGrid(w, peg.length);
  const crossings = crossed(sockets, ropes).map((c) => ({
    ...c,
    over: tangle[at++] === 1,
  }));
  return { sockets, ropes, crossings };
}

/** One text for the board the layers hold, and no other's. */
export const layersKey = (peg: ArrayLike<number>, tangle: ArrayLike<number>): string =>
  `${Array.prototype.join.call(peg)}/${Array.prototype.join.call(tangle)}`;

/** The layers that hold `board` ({@link hookedOf}): the tangle a layer of
 * `integers`, as a description declares it. */
export function hookedLayers(board: HookedBoard): {
  peg: Int32Array;
  tangle: Float64Array;
} {
  const peg = new Int32Array(board.sockets.length);
  const tangle = [board.ropes.length];
  board.ropes.forEach((rope, a) => {
    tangle.push(rope?.bends.length ?? 0);
    if (rope === null) return;
    peg[rope.ends[0]] = pegOf(a, 0);
    peg[rope.ends[1]] = pegOf(a, 1);
    for (const p of rope.bends)
      tangle.push(Math.round(p.x * GRAIN), Math.round(p.y * GRAIN));
  });
  for (const { over } of board.crossings) tangle.push(over ? 1 : 0);
  return { peg, tangle: Float64Array.from(tangle) };
}

/** The task the layers of `position` that `names` names state. */
export function taskOf(
  { pegs, homes, fixed }: Omit<RopeLayers, "tangle">,
  position: Layers,
): RopeTask {
  const own = homes === undefined ? [] : Array.from(position[homes], (v) => v - 1);
  const held: (0 | 1 | null)[] = [];
  for (const [s, on] of (fixed === undefined ? [] : [...position[fixed]]).entries()) {
    if (on === 0) continue;
    const { rope, end } = endOfPeg(position[pegs][s]);
    held[rope] = end;
  }
  return { homes: own.some((a) => a >= 0) ? own : null, fixed: held };
}

/** The layers of `names` that state `task` on `board` ({@link taskOf}). */
export function taskLayers(
  { homes, fixed }: Pick<RopeLayers, "homes" | "fixed">,
  { sockets, ropes }: HookedBoard,
  task: RopeTask,
): Layers {
  const held = new Set(
    ropes.flatMap((r, a) => {
      const end = task.fixed[a] ?? null;
      return r === null || end === null ? [] : [r.ends[end]];
    }),
  );
  return {
    ...(homes === undefined
      ? {}
      : { [homes]: Int32Array.from(sockets, (_, s) => (task.homes?.[s] ?? -1) + 1) }),
    ...(fixed === undefined
      ? {}
      : { [fixed]: Int32Array.from(sockets, (_, s) => (held.has(s) ? 1 : 0)) }),
  };
}

/** What a move set in the layer of pegs: one peg carried from a hole to an
 * empty one, or one rope's two pegs taken out. */
type PegChange =
  | { readonly kind: "carry"; readonly from: number; readonly to: number }
  | { readonly kind: "out"; readonly rope: number };

/** What changed from `before` to `after`, where they differ in one of those
 * ways alone. */
function pegChange(before: ArrayLike<number>, after: ArrayLike<number>): PegChange {
  const changed: number[] = [];
  for (let s = 0; s < before.length; s++) if (before[s] !== after[s]) changed.push(s);
  const [p, q] = changed;
  const fits = (from: number, to: number) =>
    before[to] === 0 && after[from] === 0 && after[to] === before[from];
  if (changed.length === 2 && fits(p, q)) return { kind: "carry", from: p, to: q };
  if (changed.length === 2 && fits(q, p)) return { kind: "carry", from: q, to: p };
  if (
    changed.length === 2 &&
    after[p] === 0 &&
    after[q] === 0 &&
    before[p] !== 0 &&
    endOfPeg(before[p]).rope === endOfPeg(before[q]).rope
  )
    return { kind: "out", rope: endOfPeg(before[p]).rope };
  throw new Error(
    "hooked-ropes: a move that neither carries one peg to an empty hole nor takes out one rope",
  );
}

/**
 * The position a move leaves on a board of hooked ropes: `after` is what the
 * move set in layer `pegs`, leaving `tangle` as `before` held it. A peg
 * carried to an empty hole, the rope board lays that rope as the end lifted
 * and dropped (`moveEnd`); a rope's two pegs emptied, it takes the rope out.
 * So play, the hint, the deal and Solve lay a rope one way.
 */
export function laidRopes<P extends Layers>(
  w: number,
  before: P,
  after: P,
  pegs: keyof P & string,
  tangle: keyof P & string,
): P {
  if (after[tangle] !== before[tangle])
    throw new Error(`hooked-ropes: a move that sets ${tangle}`);
  const change = pegChange(before[pegs], after[pegs]);
  const board = hookedOf(w, before[pegs], before[tangle]);
  let next: HookedBoard;
  if (change.kind === "out") next = takenOut(board, change.rope);
  else {
    const { rope, end } = endOfPeg(before[pegs][change.from]);
    const moved = moveEnd(board, { rope, end, to: change.to });
    if (typeof moved === "string") throw new Error(`hooked-ropes: a move ${moved}`);
    next = moved;
  }
  const { peg, tangle: tangled } = hookedLayers(next);
  return { ...after, [pegs]: peg, [tangle]: tangled };
}

/** What the status line says of a carry that would wind a pair past
 * `MOST_CROSSINGS`, which the board does not show. */
export const WOUND_WORDS =
  "That would wind two ropes round each other a third time: two turns is the most.";

/** What the status line says of a carry that would leave a rope over another
 * and under it in one spot, which the board cannot show. */
export const CRAMPED_WORDS =
  "That would pull a hook too tight to see which rope is on top.";

/** What the status line says of a carry the model refuses for a reason the
 * board does not show. */
const WORDS: Partial<Record<Refusal, string>> = {
  wound: WOUND_WORDS,
  cramped: CRAMPED_WORDS,
};

/** Why `rules`' move may not be made on `p`, or `null` where it may: a
 * carry the model refuses (`Refusal`), and a rope taken out that is not free. */
function refusalsOn<P extends Layers, M, D extends string>(
  w: number,
  pegs: keyof P & string,
  tangle: keyof P & string,
  rules: PositionRules<P, M, D>,
  p: P,
): (m: M) => string | null {
  const board = hookedOf(w, p[pegs], p[tangle]);
  let free: number[] | null = null;
  return (m) => {
    const change = pegChange(p[pegs], rules.play(p, m)[pegs]);
    if (change.kind === "out") {
      free ??= freeRopes(board);
      return free.includes(change.rope) ? null : "not free";
    }
    const { rope, end } = endOfPeg(p[pegs][change.from]);
    const laid = moveEnd(board, { rope, end, to: change.to });
    return typeof laid === "string" ? (WORDS[laid] ?? laid) : null;
  };
}

/** How many positions' verdicts {@link ropesLaid} keeps. */
const KEPT_POSITIONS = 16;

/** The rules of a board of hooked ropes `w` holes wide (the ID's `ropes`
 * segment): `rules`, the description's, whose move carries a peg of layer
 * `pegs` or empties a rope's two holes, with the rope then laid or taken
 * out, a carry refused where it winds a pair past the most turns, a rope
 * taken out only where it is free, and no board finished while two ropes on it
 * cross. */
export function ropesLaid<P extends Layers, M, D extends string>(
  w: number,
  pegs: keyof P & string,
  tangle: keyof P & string,
  rules: PositionRules<P, M, D>,
): PositionRules<P, M, D> {
  // A carry's input asks a piece's moves on every press, and each move is
  // judged by laying it: the last few positions' verdicts are kept, a move
  // judged once.
  const judges = new Map<string, (m: M) => string | null>();
  const why = (p: P): ((m: M) => string | null) => {
    const key = layersKey(p[pegs], p[tangle]);
    let judge = judges.get(key);
    if (judge === undefined) {
      const refusal = refusalsOn(w, pegs, tangle, rules, p);
      const verdicts = new Map<string, string | null>();
      judge = (m) => {
        const id = JSON.stringify(m);
        const known = verdicts.get(id);
        if (known !== undefined) return known;
        const said = refusal(m);
        verdicts.set(id, said);
        return said;
      };
      if (judges.size >= KEPT_POSITIONS) judges.clear();
      judges.set(key, judge);
    }
    return judge;
  };
  const on = (p: P) => (m: M) => why(p)(m) === null;
  return {
    ...rules,
    moves: (p, only, keep) => rules.moves(p, only, keep).filter(on(p)),
    legal: (p, m) => rules.legal(p, m) && on(p)(m),
    refusal: (p, only, keep) =>
      rules
        .moves(p, only, keep)
        .map(why(p))
        .find((said) => said === WOUND_WORDS || said === CRAMPED_WORDS) ?? null,
    play: (p, m) => laidRopes(w, p, rules.play(p, m), pegs, tangle),
    finished: (p) => rules.finished(p) && !entangled(hookedOf(w, p[pegs], p[tangle])),
  };
}
