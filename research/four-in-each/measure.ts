/**
 * Deals boards at a size and a tier, prints two and what they measure, and on
 * boards of 6x6 checks each against a search that shares no rule with the
 * solver: `npm run scratch -- research/four-in-each/measure.ts 8 1 200 2 1`
 * (size, tier 0 to 4, boards, the most places a step may rule
 * out, 1 to refuse a board a lower tier finishes).
 */

import { randomNew } from "../../src/engine/random/index.ts";
import { say } from "../progress.ts";
import { type Dealt, deal } from "./deal.ts";
import { Board, placesIn, type Regions, RUNGS, solve, type Tier } from "./solve.ts";

/** Whether a whole board, each shaded square with its piece's shape and the rest
 * -1, meets the rules between the regions. */
function good(b: Board, regions: Regions, shape: Int8Array): boolean {
  let [first, total] = [-1, 0];
  for (let c = 0; c < b.count; c++) {
    if (shape[c] === -1) continue;
    first = c;
    total++;
    if ((b.blocks[c] ?? []).some((k) => k.every((d) => shape[d] !== -1))) return false;
    for (const d of b.near[c] ?? [])
      if (shape[d] === shape[c] && regions.of[d] !== regions.of[c]) return false;
  }
  const queue = [first];
  const seen = new Set(queue);
  for (const c of queue)
    for (const d of b.near[c] ?? [])
      if (shape[d] !== -1 && !seen.has(d)) {
        seen.add(d);
        queue.push(d);
      }
  return seen.size === total;
}

/** Every answer, up to `cap`: a place chosen for each region, the rules read
 * off the whole board alone. */
function answers(b: Board, regions: Regions, cap: number): string[] {
  const out: string[] = [];
  const all = placesIn(b, regions);
  const shape = new Int8Array(b.count).fill(-1);
  const from = (r: number): void => {
    if (out.length >= cap) return;
    if (r === regions.count) {
      if (good(b, regions, shape))
        out.push([...shape].map((s) => (s === -1 ? 0 : 1)).join(""));
      return;
    }
    for (const p of all[r] ?? []) {
      for (const c of p.cells) shape[c] = p.shape;
      from(r + 1);
      for (const c of p.cells) shape[c] = -1;
    }
  };
  from(0);
  return out;
}

function draw(b: Board, { regions, shaded }: Dealt): string {
  let out = "";
  for (let c = 0; c < b.count; c++) {
    const letter = String.fromCharCode(97 + (regions.of[c] ?? 0));
    out += `${shaded[c] ? letter.toUpperCase() : letter} `;
    if (c % b.n === b.n - 1) out += "\n";
  }
  return out;
}

const [size = 8, asked = 0, boards = 200, most = 2, means = 1] = process.argv
  .slice(2)
  .map(Number);
const tier = asked as Tier;
const b = new Board(size);
const rs = randomNew(`four-in-each ${size} ${tier} ${most}`);
const seen: Record<string, number[]> = {};
const note = (what: string, n: number) => {
  seen[what] ??= [];
  seen[what].push(n);
};
const finishedBy = [0, 0, 0, 0, 0];
const shapes = [0, 0, 0, 0];
let [checked, many] = [0, 0];

for (let i = 0; i < boards; i++) {
  const from = performance.now();
  const dealt = deal(b, tier, most, means === 1, rs);
  note("ms", performance.now() - from);
  note("boards begun", dealt.begun);
  note("regions tried", dealt.tried);
  note("regions", dealt.regions.count);
  const sizes = dealt.pieces.map(
    (_, r) => dealt.regions.of.filter((g) => g === r).length,
  );
  note("regions of four", sizes.filter((s) => s === 4).length);
  note("largest region", Math.max(...sizes));
  for (const p of dealt.pieces) shapes[p.shape] = (shapes[p.shape] ?? 0) + 1;
  RUNGS.forEach((rung, k) => {
    if (k <= tier) note(`squares by "${rung}"`, dealt.solved.used[k] ?? 0);
  });
  for (const n of dealt.solved.forShaded) note("places looked at for shaded", n);
  for (const n of dealt.solved.forClear) note("places looked at for clear", n);
  note(
    "the most in a board",
    Math.max(...dealt.solved.forShaded, ...dealt.solved.forClear),
  );
  for (const n of dealt.solved.dropped) note("places a step ruled out", n);
  for (let c = 0; c < b.count; c++)
    if ((dealt.solved.value[c] === 1) !== (dealt.shaded[c] === 1))
      throw new Error(`solved to another answer:\n${draw(b, dealt)}`);
  const least = ([0, 1, 2, 3, 4] as const).find(
    (t) => solve(b, dealt.regions, t, most).left === 0,
  );
  if (least !== undefined) finishedBy[least] = (finishedBy[least] ?? 0) + 1;
  if (size <= 6) {
    if (answers(b, dealt.regions, 2).join("|") !== dealt.shaded.join(""))
      throw new Error(`not the one answer:\n${draw(b, dealt)}`);
    checked++;
    // The search can say no: a clear square moved often lets in a second one.
    const of = dealt.regions.of.slice();
    const c = of.findIndex(
      (r, k) => !dealt.shaded[k] && (b.near[k] ?? []).some((d) => of[d] !== r),
    );
    of[c] = of[(b.near[c] ?? []).find((d) => of[d] !== of[c]) ?? 0] ?? 0;
    if (answers(b, { of, count: dealt.regions.count }, 2).length > 1) many++;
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
say(`  pieces I, L, S, T: ${shapes.join(", ")}`);
say(`  finished by ${RUNGS.join(", ")}: ${finishedBy.join(", ")}`);
say(`  one answer by search: ${checked}; a square moved lets in two: ${many}`);
