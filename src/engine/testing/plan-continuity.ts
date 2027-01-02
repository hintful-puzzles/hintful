/**
 * How often a hint plan leaves the ground its previous step worked on while a
 * firing that continued it was available — the guard for `HintFrontier`.
 *
 * It reads a plan from the outside, through nothing but what every
 * candidate-elimination step carries, so it cannot share a blind spot with the
 * game's own candidate lists:
 *
 * - **a firing** is a journey (an unflagged step and its `continuesPrevious`
 *   legs);
 * - **what it wrote** is diffed off the state across its steps, never read off
 *   the move, so it cannot disagree with the board;
 * - **what it read** is its steps' `area ∪ hatch ∪ reads ∪ targets`, the
 *   premise the hint shows and the premise it rests on without drawing (a
 *   single in a note-less cell reads the cells holding its other values),
 *   narrowed for a placement to the placed value along its evidence (a hidden 7
 *   in a row reads only the row's 7s);
 * - **a candidate** at a position is a later firing of the same plan that reads
 *   nothing written between the two, so it was available then;
 * - **a firing continues** another when it reads a cell the other wrote.
 *
 * Populate and the obvious-clean opening read the whole board and are set
 * aside, as is anything else with no evidence and several targets.
 *
 * Dev/test-only.
 */
import type { AnyGame } from "./enrollment.ts";

type Pt = { x: number; y: number };

interface Firing {
  wCells: Set<number>;
  wPairs: Set<string>;
  area: Set<number>;
  targets: Set<number>;
  bookkeeping: boolean;
  /** The value a placement puts down, or `null` for a strike. */
  placed: number | null;
  digits: Set<number>;
}

function typedArrays(
  s: Record<string, unknown>,
  n: number,
): [string, ArrayLike<number>][] {
  return Object.entries(s).filter(
    ([, v]) =>
      ArrayBuffer.isView(v) && (v as unknown as ArrayLike<number>).length === n,
  ) as [string, ArrayLike<number>][];
}

/** What a step highlights, as every candidate-elimination step carries it. */
interface Highlights {
  area?: Pt[];
  hatch?: Pt[];
  reads?: Pt[];
  targets?: Pt[];
  marks?: (Pt & { n: number })[];
}

/** The firing step `s` belongs to, the last of `firings` where it continues
 * it or else a new one, with what the step reads and targets added. */
function firingOf(
  firings: Firing[],
  s: { move: unknown; continuesPrevious?: boolean },
  hl: Highlights,
  cell: (p: Pt) => number | null,
): Firing {
  // The line a step hatches is read as much as the cells it outlines.
  const read = [...(hl.area ?? []), ...(hl.hatch ?? []), ...(hl.reads ?? [])];
  let f = firings[firings.length - 1];
  if (!s.continuesPrevious || !f) {
    const area = read.filter((p) => cell(p) !== null);
    const targets = new Set((hl.targets ?? []).map(cell).filter((c) => c !== null));
    f = {
      wCells: new Set(),
      wPairs: new Set(),
      area: new Set(),
      targets: new Set(),
      bookkeeping:
        (s.move as { type?: string }).type === "pencilAll" ||
        (area.length === 0 && targets.size > 1),
      placed: null,
      digits: new Set(),
    };
    firings.push(f);
  }
  for (const p of read) {
    const c = cell(p);
    if (c !== null) f.area.add(c);
  }
  for (const p of hl.targets ?? []) {
    const c = cell(p);
    if (c !== null) f.targets.add(c);
  }
  return f;
}

/** The note bits `diff` of cell `i` that firing `f` changed, each written
 * by its bit; a lone bit a lone mark `named` names is that mark's value. */
function struck(
  f: Firing,
  i: number,
  diff: number,
  named: readonly { n: number }[],
  valueOfBit: Map<number, number>,
): void {
  const bits: number[] = [];
  for (let d = 0; d < 31; d++) if (diff & (1 << d)) bits.push(d);
  if (bits.length === 1 && named.length === 1) valueOfBit.set(bits[0], named[0].n);
  for (const d of bits) {
    f.wPairs.add(`${i}:#${d}`);
    f.digits.add(-1 - d);
  }
}

/** Every note any square holds along a plan's `states`. A square's first notes
 * strike those they leave out: where a blank square stands for all its values,
 * that is the only way a strike in one is written. */
function notesAlong(states: readonly Record<string, unknown>[]): number {
  let every = 0;
  for (const { pencil } of states)
    for (const bits of Array.from((pencil ?? []) as ArrayLike<number>)) every |= bits;
  return every;
}

/** What differs between two states, square by square. */
function changes(
  state: Record<string, unknown>,
  next: Record<string, unknown>,
  n: number,
): { key: string; i: number; was: number; now: number }[] {
  const after = new Map(typedArrays(next, n));
  return typedArrays(state, n).flatMap(([key, a]) => {
    const b = after.get(key) ?? a;
    return [...Array(n).keys()]
      .filter((i) => a[i] !== b[i])
      .map((i) => ({ key, i, was: a[i], now: b[i] }));
  });
}

function firingsOf(
  game: AnyGame,
  state0: Record<string, unknown>,
  steps: readonly {
    move: unknown;
    continuesPrevious?: boolean;
    highlights?: unknown;
  }[],
  width: number | null,
): Firing[] {
  const n = (state0["values"] as ArrayLike<number>).length;
  // A board with no dimension pair says its own width (a row to guess), or is
  // square: a Latin square, a Sudoku.
  const w = width ?? (state0["w"] as number | undefined) ?? Math.sqrt(n);
  if (!Number.isInteger(w)) throw new Error("a board of unknown width");
  const h = n / w;
  const cell = (p: Pt): number | null =>
    p.x >= 0 && p.y >= 0 && p.x < w && p.y < h ? p.y * w + p.x : null;
  // A note's bit is the game's encoding, not its value (Seismic keeps `n` at
  // bit `n − 1`), so a placement's value is matched to the notes it reads
  // through the values a strike's `marks` name at the bits it clears.
  const valueOfBit = new Map<number, number>();
  const firings: Firing[] = [];
  const states = [state0];
  for (const s of steps)
    states.push(
      game.executeMove(states[states.length - 1], s.move) as Record<string, unknown>,
    );
  const every = notesAlong(states);
  for (const [k, s] of steps.entries()) {
    const state = states[k];
    const hl = (s.highlights ?? {}) as Highlights;
    const f = firingOf(firings, s, hl, cell);
    const first = f.wCells.size === 0;
    for (const { key, i, was, now } of changes(state, states[k + 1], n)) {
      f.wCells.add(i);
      if (key === "pencil") {
        const named = (hl.marks ?? []).filter((m) => cell(m) === i);
        struck(f, i, was === 0 ? every : was ^ now, named, valueOfBit);
        continue;
      }
      f.wPairs.add(`${i}:*`);
      if (key !== "values" || now <= 0) continue;
      f.digits.add(now);
      if (first && f.placed === null) f.placed = now;
    }
  }
  // A bit no strike named keeps its index, which is its value in the `1 << n`
  // encoding.
  const bitValue = (d: number): number => valueOfBit.get(d) ?? d;
  for (const f of firings) {
    f.wPairs = new Set(
      [...f.wPairs].map((p) => p.replace(/#(\d+)$/, (_, d) => String(bitValue(+d)))),
    );
    f.digits = new Set([...f.digits].map((d) => (d < 0 ? bitValue(-1 - d) : d)));
  }
  return firings;
}

/** Does `f` read anything `by` wrote? */
function reads(f: Firing, by: Firing | { wCells: Set<number>; wPairs: Set<string> }) {
  for (const c of f.targets) if (by.wCells.has(c)) return true;
  for (const c of f.area) {
    if (f.placed === null) {
      if (by.wCells.has(c)) return true;
    } else if (by.wPairs.has(`${c}:*`)) return true;
    else for (const d of f.digits) if (by.wPairs.has(`${c}:${d}`)) return true;
  }
  return false;
}

export interface Continuity {
  /** Positions measured: firings after the first, bookkeeping aside. */
  positions: number;
  /** Positions whose firing reads nothing the previous firing wrote. */
  jumps: number;
  /** Of those, the ones where an available firing did read it. */
  avoidable: number;
}

/** The plan `game.hint` gives for `state`, walked and measured. `width` is
 * the board's (`boardWidth`), `null` for a square board. With no `ui` the
 * game plans on its own defaults. */
export function planContinuity(
  game: AnyGame,
  state: unknown,
  width: number | null,
  ui?: object,
): Continuity {
  const res = game.hint.plan(state, undefined, ui);
  if (!res.ok) return { positions: 0, jumps: 0, avoidable: 0 };
  const firings = firingsOf(game, state as Record<string, unknown>, res.steps, width);
  const out: Continuity = { positions: 0, jumps: 0, avoidable: 0 };
  // Bookkeeping is never a position or a candidate, but what it writes still
  // stands between a position and a later firing.
  let prev: Firing | null = null;
  for (let k = 0; k < firings.length; k++) {
    const fk = firings[k];
    if (fk.bookkeeping) continue;
    const before = prev;
    prev = fk;
    if (before === null) continue;
    out.positions++;
    if (reads(fk, before)) continue;
    out.jumps++;
    const between = { wCells: new Set(fk.wCells), wPairs: new Set(fk.wPairs) };
    for (let j = k + 1; j < firings.length; j++) {
      const fj = firings[j];
      if (!fj.bookkeeping && !reads(fj, between) && reads(fj, before)) {
        out.avoidable++;
        break;
      }
      for (const c of fj.wCells) between.wCells.add(c);
      for (const p of fj.wPairs) between.wPairs.add(p);
    }
  }
  return out;
}
