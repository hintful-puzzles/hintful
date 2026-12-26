/**
 * Deals boards of sliding robots by the length of their shortest line, and
 * reads each line back from the target:
 * `npm run scratch -- research/sliding-robots/measure.ts 8 3 5 50 1`
 * (side, robots, moves, boards, how many to print, the most moves a robot may
 * walk to one purpose). Given that last, a board has also one way, order aside,
 * and is then played at random, to see where a player who wanders ends up.
 */

import { randomNew, randomUpto } from "../../src/engine/random/index.ts";
import { say } from "../progress.ts";
import {
  alone,
  type Board,
  layWalls,
  legs,
  lines,
  type Move,
  purposes,
  reach,
  slide,
} from "./board.ts";

const [side = 8, robots = 3, moves = 5, boards = 50, shown = 1, walk = 0] = process.argv
  .slice(2)
  .map(Number);
const CAP = 400_000;
const LINES = 200;

interface Dealt {
  readonly b: Board;
  readonly start: number[];
  readonly target: number;
  readonly tries: number;
  readonly positions: number;
}

const rng = randomNew(`robots-${side}-${robots}-${moves}`);

/** One board whose marked robot needs `moves` moves and cannot come alone. */
function deal(): Dealt {
  for (let tries = 1; ; tries++) {
    const b = layWalls(side, side, Math.round((side * side) / 14), 4, rng);
    const start: number[] = [];
    while (start.length < robots) {
      const c = randomUpto(rng, side * side);
      if (!start.includes(c)) start.push(c);
    }
    const { far, positions } = reach(b, start, moves, CAP);
    const own = alone(b, start, 0);
    const good: number[] = [];
    far.forEach((f, c) => {
      if (f === moves && own[c] === -1) good.push(c);
    });
    const target = good[randomUpto(rng, Math.max(1, good.length))];
    if (target !== undefined) return { b, start, target, tries, positions };
    if (tries > 3000) throw new Error("no board in 3000 tries");
  }
}

function draw(d: Dealt): string {
  const { b, start, target } = d;
  let out = `+${"--+".repeat(b.w)}\n`;
  for (let y = 0; y < b.h; y++) {
    let [row, under] = ["|", "+"];
    for (let x = 0; x < b.w; x++) {
      const c = y * b.w + x;
      const r = start.indexOf(c);
      row += r === -1 ? (c === target ? "><" : " .") : ` ${"ABCD"[r]}`;
      row += b.next[c * 4 + 1] === -1 ? "|" : " ";
      under += `${b.next[c * 4 + 2] === -1 ? "--" : "  "}+`;
    }
    out += `${row}\n${under}\n`;
  }
  return out;
}

const square = (c: number): string =>
  `${"abcdefghijklmnop"[c % side]}${Math.floor(c / side) + 1}`;

function tell(b: Board, line: readonly Move[]): string {
  const why = purposes(b, line);
  return line
    .map((m, i) => {
      const p = why[i];
      const name = "ABCD"[m.robot];
      const says =
        p?.kind === "stop"
          ? `so ${"ABCD"[line[p.by]?.robot ?? 0]} stops at ${square(line[p.by]?.to ?? 0)}`
          : p?.kind === "onward"
            ? `on its way to ${square(line[p.by]?.to ?? 0)}`
            : p?.kind;
      return `  ${name} ${["up", "right", "down", "left"][m.way]} ${square(m.from)}-${square(m.to)}: ${says}`;
    })
    .join("\n");
}

const count = new Map<string, number>();
const add = (k: string, n = 1): void => void count.set(k, (count.get(k) ?? 0) + n);
const times: number[] = [];
const lost: number[] = [];

const waysOf = (all: readonly Move[][]): number =>
  new Set(
    all.map((l) =>
      l
        .map((m) => `${m.robot}${m.from}-${m.to}`)
        .sort()
        .join(),
    ),
  ).size;

/** The moves each robot makes to one purpose, the longest of them. */
const walkOf = (b: Board, line: readonly Move[]): number =>
  Math.max(
    ...legs(line, purposes(b, line)).map(
      (l) => line.slice(l.first, l.last + 1).filter((m) => m.robot === l.robot).length,
    ),
  );

function wanted(): [Dealt, Move[][]] {
  for (;;) {
    const d = deal();
    add("boards dealt");
    const all = lines(d.b, d.start, d.target, moves, LINES);
    if (walk === 0) return [d, all];
    if (waysOf(all) > 1) continue;
    if (all.some((l) => walkOf(d.b, l) <= walk)) return [d, all];
  }
}

/** Blind play: does it finish, and how far off does it leave the target? */
function blindGame(d: Dealt, measured: boolean): void {
  const now = [...d.start];
  for (let t = 1; t <= 50; t++) {
    const r = randomUpto(rng, robots);
    now[r] = slide(d.b, now, now[r] ?? 0, randomUpto(rng, 4));
    if (now[0] === d.target) {
      add("blind games done in 50");
      return;
    }
    if (t !== 10 || !measured) continue;
    const t0 = performance.now();
    const far = reach(d.b, now, 14, 2_000_000).far[d.target] ?? -1;
    lost.push(performance.now() - t0);
    const off = far > moves ? `${far - moves} further` : "no further";
    add(`after 10 blind moves, ${far === -1 ? "none found" : off}`);
  }
  add("blind games not done in 50");
}

for (let i = 0; i < boards; i++) {
  const before = performance.now();
  const [d, all] = wanted();
  times.push(performance.now() - before);
  add("tries", d.tries);
  if (lines(d.b, d.start, d.target, moves - 1, 1).length > 0)
    throw new Error("a shorter line than the search found");
  if (all.length === 0) throw new Error("the search found a length and no line");
  // The line whose legs are shortest and fewest is the one a hint would tell.
  const read = all
    .map((line) => {
      const why = purposes(d.b, line);
      const parts = legs(line, why);
      const longest = Math.max(...parts.map((l) => l.last - l.first + 1));
      const own = parts.map(
        (l) =>
          line.slice(l.first, l.last + 1).filter((m) => m.robot === l.robot).length,
      );
      const none = why.filter((p) => p.kind === "none").length;
      return { line, why, parts, own: Math.max(...own), longest, none };
    })
    .sort(
      (a, z) => a.none - z.none || a.parts.length - z.parts.length || a.own - z.own,
    );
  const best = read[0];
  if (!best) continue;
  // Lines that differ only in order are one way.
  const ways = waysOf(all);
  add(ways === 1 ? "boards with one way" : "boards with more ways");
  add(`robots moved ${new Set(best.line.map((m) => m.robot)).size}`);
  add(`legs ${best.parts.length}`);
  add(`longest leg ${best.own}`);
  if (best.none > 0) add("boards with a move of no purpose");
  for (const p of best.why) add(`steps: ${p.kind}`);

  // The reading's own check: a line one move too long has moves for nothing.
  for (const l of lines(d.b, d.start, d.target, moves + 1, LINES))
    for (const p of purposes(d.b, l))
      add(`one move too long: ${p.kind === "none" ? "for nothing" : "with a purpose"}`);

  if (i < shown) say(`${draw(d)}${tell(d.b, best.line)}\n  ${ways} ways`);
  if (walk > 0) {
    // How far a step is from the purpose its robot walks to.
    for (const l of best.parts) {
      const own = best.line
        .slice(l.first, l.last + 1)
        .filter((m) => m.robot === l.robot);
      for (const k of own.keys()) add(`steps ${own.length - 1 - k} from their purpose`);
    }
    for (let game = 0; game < 20; game++) blindGame(d, game < 4);
  }
  if (i % 25 === 24) say(`${i + 1} of ${boards}`);
}

times.sort((a, z) => a - z);
const pct = (p: number): string =>
  (times[Math.min(times.length - 1, Math.floor(times.length * p))] ?? 0).toFixed(0);
say(
  `${side}x${side}, ${robots} robots, ${moves} moves: deal ${pct(0.5)} ms median, ${pct(0.95)} ms 95th`,
);
for (const k of [...count.keys()].sort()) say(`  ${k}: ${count.get(k)}`);
if (lost.length > 0) {
  lost.sort((a, z) => a - z);
  say(
    `  a search from there: ${lost[lost.length >> 1]?.toFixed(0)} ms median, ${lost.at(-1)?.toFixed(0)} ms worst`,
  );
}
