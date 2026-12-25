/**
 * Deals boards at a size and a tier, prints two and what they measure, and on
 * boards up to 6x6 checks each against a search that shares nothing with the
 * solver: `npm run scratch -- research/shade-and-loop/measure.ts 8 1 200`
 * (size, tier 0 to 2, boards).
 */

import { randomNew } from "../../src/engine/random/index.ts";
import { say } from "../progress.ts";
import { type Dealt, deal } from "./deal.ts";
import { Board, back, type Clues, solve, type Tier } from "./solve.ts";

/** Every answer of a board, up to `cap`: each shading that meets the clues,
 * and each loop through all the rest. An answer is each square's lines. */
function answers(b: Board, clues: Clues, cap: number): string[] {
  const out: string[] = [];
  const shaded = new Uint8Array(b.count);
  const line = new Uint8Array(b.count);
  const on = (c: number) => c >= 0 && !clues[c] && !shaded[c];
  const count = (c: number, d: number) => b.ray(c, d).filter((e) => shaded[e]).length;

  /** The loop from `start`, left by its right side and come home to from
   * below: its first square in reading order is a top left corner. */
  const draw = (start: number, c: number, passed: number, total: number): void => {
    for (let d = 0; d < 4 && out.length < cap; d++) {
      const e = b.to(c, d);
      if (!on(e) || (c === start && d !== 1)) continue;
      if (line[e] && (e !== start || d !== 0 || passed !== total)) continue;
      const [was, wasNext] = [line[c] ?? 0, line[e] ?? 0];
      line[c] = was | (1 << d);
      line[e] = wasNext | (1 << back(d));
      if (e === start) out.push(line.join());
      else draw(start, e, passed + 1, total);
      line[c] = was;
      line[e] = wasNext;
    }
  };
  const shade = (c: number): void => {
    if (out.length >= cap) return;
    if (clues.some((k, at) => k && count(at, k.d) > k.k)) return;
    if (c === b.count) {
      if (!clues.every((k, at) => !k || count(at, k.d) === k.k)) return;
      const open = [...Array(b.count).keys()].filter(on);
      if (open.some((o) => b.around(o).filter(on).length < 2)) return;
      const [start] = open;
      if (start !== undefined) draw(start, start, 1, open.length);
      return;
    }
    shade(c + 1);
    if (clues[c] || b.around(c).some((e) => shaded[e])) return;
    shaded[c] = 1;
    shade(c + 1);
    shaded[c] = 0;
  };
  shade(0);
  return out;
}

const LINES: Record<number, string> = {
  3: " └ ",
  5: " │ ",
  6: " ┌ ",
  9: " ┘ ",
  10: " ─ ",
  12: " ┐ ",
};
function draw(b: Board, { loop, shaded, clues }: Dealt): string {
  let out = "";
  for (let c = 0; c < b.count; c++) {
    const k = clues[c];
    if (k) out += `${k.k}${"^>v<"[k.d]} `;
    else out += shaded[c] ? "## " : LINES[loop[c] ?? 0];
    if (c % b.n === b.n - 1) out += "\n";
  }
  return out;
}

const [size = 8, asked = 1, boards = 200] = process.argv.slice(2).map(Number);
const tier = asked as Tier;
const b = new Board(size);
const rs = randomNew(`shade-and-loop ${size} ${tier}`);
const seen: Record<string, number[]> = {};
const note = (what: string, n: number) => {
  seen[what] ??= [];
  seen[what].push(n);
};
const finishedBy = [0, 0, 0];
let [checked, refused] = [0, 0];

for (let i = 0; i < boards; i++) {
  const from = performance.now();
  const dealt = deal(b, tier, rs);
  note("ms", performance.now() - from);
  note("loops drawn", dealt.loops);
  note("clues", dealt.clues.filter(Boolean).length);
  note("clues of 0", dealt.clues.filter((k) => k?.k === 0).length);
  note(
    "shaded",
    dealt.shaded.reduce((a, v) => a + v, 0),
  );
  const solved = solve(b, dealt.clues, tier);
  note("what-ifs", solved.tries);
  if (solved.line.join() !== dealt.loop.join())
    throw new Error("solved to another loop");
  const least = ([0, 1, 2] as const).find((t) => solve(b, dealt.clues, t).left === 0);
  if (least !== undefined) finishedBy[least] = (finishedBy[least] ?? 0) + 1;
  if (size <= 6 && i < 60) {
    if (answers(b, dealt.clues, 2).join("|") !== dealt.loop.join())
      throw new Error(`not the one answer:\n${draw(b, dealt)}`);
    checked++;
    // The search can say no: a clue raised by one asks for another board.
    const raised = dealt.clues.map((k) => k && { ...k, k: k.k + 1 });
    if (!answers(b, raised, 1).includes(dealt.loop.join())) refused++;
  }
  if (i < 2) say(draw(b, dealt));
  if (i % 20 === 19) say(`${i + 1} of ${boards}`);
}
say(`${size}x${size}, tier ${tier}, ${boards} boards: median, 95th of 100, most`);
for (const [what, all] of Object.entries(seen)) {
  all.sort((a, z) => a - z);
  const at = (p: number) => Math.round(all[Math.floor((all.length - 1) * p)] ?? 0);
  say(`  ${what}: ${at(0.5)}, ${at(0.95)}, ${at(1)}`);
}
say(`  finished by tier 0, 1, 2: ${finishedBy.join(", ")}`);
say(`  one answer by search: ${checked}; wrong clues refused: ${refused}`);
