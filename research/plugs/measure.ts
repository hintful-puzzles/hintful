/**
 * What a deal of Plugs asks of a player: `npm run scratch -- <this file>
 * [deals a size]`. The question is whether the tangle matters, or whether
 * carrying each plug to a socket of its own, in any order, is all there is.
 */

import { hooksIn } from "../../src/engine/position/hooked-ropes/blocked.ts";
import type {
  HookedBoard,
  Rope,
} from "../../src/engine/position/hooked-ropes/board.ts";
import { endMoves, moveEnd } from "../../src/engine/position/hooked-ropes/moves.ts";
import {
  type RandomState,
  randomNew,
  randomUpto,
} from "../../src/engine/random/index.ts";
import { away, type Dealt, deal, done, finishing } from "./plugs.ts";

const each = Number(process.argv[2] ?? 10);
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

/** Plays each plug to a free socket of its own, in a random order, until none
 * can be: whether that finished the board, and whether plugs were left out. */
function straightHome({ board, homes }: Dealt, rng: RandomState) {
  let at: HookedBoard = board;
  for (;;) {
    const moves = endMoves(at).filter(
      (m) =>
        homes[m.to] === m.rope &&
        homes[(at.ropes[m.rope] as Rope).ends[m.end]] !== m.rope,
    );
    const next = moves.splice(randomUpto(rng, Math.max(1, moves.length)), 1)[0];
    const after = next === undefined ? "none" : moveEnd(at, next);
    if (typeof after === "string")
      return { won: done(at, homes), stuck: away(at, homes) > 0 };
    at = after;
  }
}

for (const [w, h, n] of [
  [4, 4, 3],
  [4, 4, 4],
  [4, 5, 5],
  [5, 5, 5],
  [5, 6, 6],
  [6, 6, 7],
  [6, 8, 8],
]) {
  const [ms, len, out, hooks, detours, hint]: number[][] = [[], [], [], [], [], []];
  let [won, stuck, plays] = [0, 0, 0];
  for (let k = 0; k < each; k++) {
    const rng = randomNew(`plugs-${w}x${h}r${n}-${k}`);
    const t0 = performance.now();
    const d = deal(w, h, n, rng);
    ms.push(performance.now() - t0);
    const t1 = performance.now();
    finishing(d.board, d.homes, 400);
    hint.push(performance.now() - t1);
    len.push(d.line.length);
    out.push(away(d.board, d.homes));
    hooks.push(hooksIn(d.board).length);
    detours.push(d.line.filter((m) => d.homes[m.to] !== m.rope).length);
    for (let p = 0; p < 20; p++) {
      const r = straightHome(d, rng);
      plays++;
      if (r.won) won++;
      else if (r.stuck) stuck++;
    }
  }
  const f = (v: number[]) =>
    `${median(v).toFixed(0)} (to ${Math.max(...v).toFixed(0)})`;
  process.stdout.write(
    `${w}x${h}r${n}: deal ms ${f(ms)}; hint ms ${f(hint)}; line ${f(len)}; away ${f(out)}; hooks ${f(hooks)}; moves not home ${f(detours)}; carrying home at random wins ${((100 * won) / plays).toFixed(0)}%, blocked by a taken socket ${((100 * stuck) / plays).toFixed(0)}%, all home but tangled ${((100 * (plays - won - stuck)) / plays).toFixed(0)}%` +
      "\n",
  );
}
