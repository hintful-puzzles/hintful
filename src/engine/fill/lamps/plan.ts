/**
 * How a board of lamps (`play.lamps`) is solved by deduction alone, a step at a
 * time from any position with no switch wrong: what the hint shows, and what
 * the deal grades a board by.
 *
 * A lamp with one wire left settles a switch. Where there is none, two lamps are
 * joined into a note, toward the switch the fewest notes settle, none of them
 * longer than it need be. That settles every switch of a board with one answer:
 * resolution reaches whatever follows from the lamps.
 */

import { need } from "../../contract/need.ts";
import {
  DOWN,
  groupOf,
  isDead,
  isLit,
  isOpen,
  joined,
  type Lamp,
  noteOf,
  onlyWanted,
  shownLamps,
  switchOf,
  type Tie,
  tied,
  tieOf,
  UP,
  type Wire,
  wayOf,
} from "./lamps.ts";

/** A step of the line. */
export type LampsStep =
  | {
      readonly does: "settle";
      readonly lamp: number;
      readonly wire: Wire;
      /** The wires it makes live: its own, and those of the switches tied to it. */
      readonly live: readonly Wire[];
    }
  | {
      readonly does: "tie";
      readonly pair: readonly [number, number];
      readonly tie: Tie;
    }
  | {
      readonly does: "note";
      readonly pair: readonly [number, number];
      /** The switch the two want opposite ways. */
      readonly over: number;
      readonly makes: Lamp;
      /** The most wires not yet dead of any note on the way. */
      readonly width: number;
    };

/** Every answer of `lamps` on `switches` switches, up to `most` of them. */
export function answersOf(
  switches: number,
  lamps: readonly Lamp[],
  most: number,
): number[][] {
  const found: number[][] = [];
  const held = Array<number>(switches).fill(0);
  const go = (x: number): void => {
    if (found.length >= most) return;
    if (lamps.some((lamp) => lamp.every((s) => isDead(held, s)))) return;
    if (x === switches) {
      found.push([...held]);
      return;
    }
    for (const v of [UP, DOWN]) {
      held[x] = v;
      go(x + 1);
    }
    held[x] = 0;
  };
  go(0);
  return found;
}

/** A lamp as the search reads it: its wires not dead, as bits, and what it was
 * made of, a lamp on the board by its number. */
interface Node {
  readonly bits: number;
  readonly wires: Lamp;
  readonly from: readonly [Node, Node] | number;
}

const bitsOf = (wires: Lamp): number => wires.reduce((n, s) => n | (1 << s), 0);

/** The notes `node` is made through, itself among them. */
function madeOf(node: Node, into: Set<Node> = new Set()): Set<Node> {
  if (typeof node.from === "number" || into.has(node)) return into;
  into.add(node);
  for (const part of node.from) madeOf(part, into);
  return into;
}

/** What each pair of `front` and `pool` makes that no lamp of the pool covers,
 * at most `width` wires long, put in the pool. */
function wave(pool: Node[], front: readonly Node[], width: number): Node[] {
  const made: Node[] = [];
  for (const a of front)
    for (const b of [...pool]) {
      const wires = joined(a.wires, b.wires);
      if (wires === null || wires.length > width) continue;
      const bits = bitsOf(wires);
      if (pool.some((p) => (p.bits & bits) === p.bits)) continue;
      const node: Node = { bits, wires, from: [a, b] };
      pool.push(node);
      made.push(node);
    }
  return made;
}

/** The first note toward the switch that the fewest notes of at most `width`
 * wires settle, or `null` where none settle one. */
function firstNote(
  start: readonly Node[],
  width: number,
): readonly [Node, Node] | null {
  const pool = [...start];
  let front: readonly Node[] = start;
  while (front.length > 0) {
    front = wave(pool, front, width);
    const settling = front.filter((n) => n.wires.length === 1).map((n) => madeOf(n));
    if (settling.length === 0) continue;
    const fewest = settling.reduce((a, b) => (b.size < a.size ? b : a));
    for (const { from } of fewest)
      if (typeof from !== "number" && from.every((n) => typeof n.from === "number"))
        return from;
  }
  return null;
}

/** The first two of `at` that tie their switches. */
function firstTie(lamps: readonly Lamp[], at: readonly number[]): LampsStep | null {
  for (const i of at)
    for (const j of at) {
      const tie = i < j ? tieOf(lamps[i], lamps[j]) : null;
      if (tie !== null) return { does: "tie", pair: [i, j], tie };
    }
  return null;
}

/** The next step where each switch set is right, or `null` where every one is.
 * Switches are tied only where `ties` are given, those made so far. */
function nextStep(
  lamps: readonly Lamp[],
  values: ArrayLike<number>,
  ties: readonly Tie[] | null,
): LampsStep | null {
  if (Array.from(values).every((v) => v !== 0)) return null;
  const nodes: Node[] = [];
  for (const i of shownLamps(lamps)) {
    if (isLit(values, lamps[i])) continue;
    const wires = lamps[i].filter((s) => !isDead(values, s));
    if (wires.length === 1) {
      const live = groupOf(ties ?? [], values.length, wires[0]);
      return { does: "settle", lamp: i, wire: wires[0], live };
    }
    nodes.push({ bits: bitsOf(wires), wires, from: i });
  }
  const open = nodes
    .map((n) => n.from as number)
    .filter((i) => isOpen(values, lamps[i]));
  const tie = ties === null ? null : firstTie(lamps, open);
  if (tie !== null) return tie;
  const start = nodes.filter(
    (n, k) =>
      !nodes.some(
        (m, j) =>
          j !== k && (m.bits & n.bits) === m.bits && (m.bits !== n.bits || j < k),
      ),
  );
  for (let width = 1; width <= values.length; width++) {
    const pair = firstNote(start, width);
    if (pair === null) continue;
    const [i, j] = pair.map((n) => n.from as number);
    const makes = noteOf(lamps, i, j);
    if (makes === null) throw new Error(`lamps: ${i} and ${j} make nothing new`);
    const shared = need(
      lamps[i].find((s) => !makes.includes(s)),
      "the wire two lamps share",
    );
    return { does: "note", pair: [i, j], over: switchOf(shared), makes, width };
  }
  throw new Error("lamps: nothing follows, so the board has no one answer");
}

/** The lamps after `step`, whose switches it sets in `held`. */
export function taken(
  lamps: readonly Lamp[],
  held: number[],
  step: LampsStep,
): readonly Lamp[] {
  if (step.does === "note") return [...lamps, step.makes];
  if (step.does === "tie") return lamps.map((lamp) => tied(lamp, step.tie));
  for (const s of step.live) held[switchOf(s)] = wayOf(s);
  return lamps;
}

/** The whole line from `values`, and the notes it makes. It ties switches where
 * `made` is given, the ties so far: the hint does, and a board is graded without. */
export function lineFrom(
  dealt: readonly Lamp[],
  values: ArrayLike<number>,
  made: readonly Tie[] | null = null,
): readonly LampsStep[] {
  const steps: LampsStep[] = [];
  const held = Array.from(values);
  let lamps = dealt;
  let ties = made;
  for (;;) {
    const step = nextStep(lamps, held, ties);
    if (step === null) return steps;
    steps.push(step);
    lamps = taken(lamps, held, step);
    if (step.does === "tie") ties = [...(ties ?? []), step.tie];
  }
}

/** Whether some switch is wanted one way alone where the line has to combine two
 * lamps, so that a player could set it there and combine none: with switches tied,
 * as the hint goes, or without. */
export function onlyWantedMet(switches: number, dealt: readonly Lamp[]): boolean {
  const wires = Array.from({ length: 2 * switches }, (_, s) => s);
  return [null, []].some((ties) => {
    const values = Array<number>(switches).fill(0);
    let lamps = dealt;
    return lineFrom(dealt, values, ties).some((step) => {
      // The notes come after the dealt lamps, and say nothing those do not.
      const own = lamps.slice(0, dealt.length);
      if (step.does !== "settle" && wires.some((s) => onlyWanted(values, own, s)))
        return true;
      lamps = taken(lamps, values, step);
      return false;
    });
  });
}

/** The tiers a board of lamps is graded in, by the notes it takes: none, notes
 * that each settle a switch, a few of two wires, and any. */
export const LAMP_TIERS = ["Easy", "Normal", "Tricky", "Hard"] as const;

/** The most notes a Tricky board takes, so that it stays a puzzle and does not
 * become bookkeeping (owner, 2026-12-29). */
const FEW_NOTES = 6;

/** The tier of a board with one answer, as an index of {@link LAMP_TIERS}. */
export function tierOfLamps(switches: number, lamps: readonly Lamp[]): number {
  const notes = lineFrom(lamps, new Uint8Array(switches)).flatMap((s) =>
    s.does === "note" ? [s.width] : [],
  );
  const widest = Math.max(0, ...notes);
  if (widest < 2) return widest;
  return widest === 2 && notes.length <= FEW_NOTES ? 2 : 3;
}
