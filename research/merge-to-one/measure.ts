/**
 * Checks the solver against one that tries every merge in every order, then
 * deals boards of one way, prints how hard they are, and picks the ones in
 * `boards.ts`, easy to hard: `npm run scratch --
 * research/merge-to-one/measure.ts`.
 */

import { randomNew } from "../../src/engine/random/index.ts";
import { say } from "../progress.ts";
import {
  type Board,
  canFinish,
  deal,
  equalsBeside,
  left,
  merge,
  solution,
  ways,
} from "./rules.ts";

/** Whether `b` can be finished, by trying every merge there is. */
function brute(b: Board, known: Map<string, boolean>): boolean {
  if (left(b) === 1) return true;
  const key = b.cells.join();
  const had = known.get(key);
  if (had !== undefined) return had;
  const found = b.cells.some(
    (v, i) =>
      v > 0 &&
      equalsBeside(b, i).some((j) => brute(merge(b, { from: i, to: j }), known)),
  );
  known.set(key, found);
  return found;
}

const random = randomNew("merge-to-one-check");
let [agreed, dead] = [0, 0];
for (let k = 0; k < 60; k++) {
  const known = new Map<string, boolean>();
  const board = deal(3, random);
  brute(board, known);
  for (const [key, found] of known) {
    const at = { n: 3, cells: key.split(",").map(Number) };
    if (canFinish(at) !== found) throw new Error(`the solvers differ on ${key}`);
    agreed++;
    if (!found) dead++;
  }
}
say(`solver agrees on ${agreed} positions, ${dead} of them dead`);

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
for (const [n, picks] of [
  [3, 5],
  [4, 8],
  [5, 7],
]) {
  const rng = randomNew(`merge-to-one-${n}`);
  const found = new Map<string, { board: Board; ahead: number[]; pairs: number }>();
  let deals = 0;
  const started = performance.now();
  while (found.size < 200) {
    const board = deal(n, rng);
    deals++;
    if (ways(board, 2) !== 1) continue;
    const steps = solution(board);
    found.set(board.cells.join(), {
      board,
      ahead: steps.map((s) => s.ahead).filter((a) => a > 0),
      pairs: steps.filter((s) => s.single === null).length,
    });
  }
  const ms = (performance.now() - started) / found.size;
  const all = [...found.values()];
  say(
    `${n}x${n}: 1 deal in ${(deals / found.size).toFixed(1)}, ${ms.toFixed(1)} ms each; ` +
      `largest number median ${median(all.map(({ board }) => Math.max(...board.cells)))}; ` +
      `steps to look ahead for ${[0, 1, 2, 3, 4, 5].map((k) => all.filter((a) => a.ahead.length === k).length).join("/")} (0 to 5); ` +
      `merges tried on them, median ${median(all.flatMap((a) => a.ahead))}`,
  );
  const effort = (a: { ahead: number[]; pairs: number }) =>
    a.ahead.length * 4 +
    a.pairs * 2 +
    a.ahead.reduce((x, y) => x + Math.log2(1 + y), 0);
  const fit = all
    .filter(({ board }) => Math.max(...board.cells) <= 512)
    .sort((a, b) => effort(a) - effort(b));
  for (let k = 0; k < picks; k++) {
    const pick = fit[Math.round(((k + 0.5) / picks) * (fit.length - 1))];
    say(`  "${pick.board.cells.join(" ")}", // ${effort(pick).toFixed(0)}`);
  }
}
