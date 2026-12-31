/**
 * The moves on a board of ropes: one end taken to another socket, and a rope
 * taken out. A move lays the end's stretch straight to its new socket over
 * everything in its way; then every rope pulls straight as far as a real one
 * could (`pull.ts`).
 */

import { distance } from "../../board/plane.ts";
import { needAt } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { spreadApart } from "./apart.ts";
import {
  bendPoint,
  GRAIN,
  type HookedBoard,
  pegPoint,
  type Rope,
  timesCrossed,
} from "./board.ts";
import { crossedAt } from "./geometry.ts";
import {
  ASTRAY,
  closed,
  endsOf,
  hookedOn,
  hooksOf,
  opened,
  tighten,
  unbend,
} from "./pull.ts";
import { crampedSpots } from "./readable.ts";
import { forget, type Line, segmentsOf, setOver, type Tangle } from "./sweep.ts";

/** One end of a rope to a socket. */
export interface EndMove {
  readonly rope: number;
  readonly end: 0 | 1;
  readonly to: number;
}

/** Why a move cannot be made: the socket is taken or not one, the rope is
 * off, it would wind two ropes round each other past {@link MOST_CROSSINGS},
 * or it would leave one over another and under it in one spot, which no
 * drawing can show ({@link crampedSpots}). */
export type Refusal = "occupied" | "off" | "wound" | "cramped";

/** How many times two ropes may cross each other: twice wound round, which
 * the owner's playtest found as far as winding is a puzzle. */
const MOST_CROSSINGS = 5;

/** Whether each socket holds an end. */
function takenSockets({ sockets, ropes }: HookedBoard): boolean[] {
  const taken = sockets.map(() => false);
  for (const r of ropes) for (const s of r?.ends ?? []) taken[s] = true;
  return taken;
}

/** Every move from `board`: each end of each rope on it to each empty
 * socket, in that order. */
export function endMoves(board: HookedBoard): EndMove[] {
  const taken = takenSockets(board);
  const out: EndMove[] = [];
  for (const [rope, r] of board.ropes.entries())
    for (const end of r === null ? [] : ([0, 1] as const))
      for (const [to, t] of taken.entries()) if (!t) out.push({ rope, end, to });
  return out;
}

/** The segments the way from `p` to `q` crosses, but `line`'s own last, which
 * runs to one of them. */
const meeting = ({ lines }: Tangle, line: Line, p: Point, q: Point): number[] =>
  lines.flatMap(
    (other) =>
      other?.ids.filter(
        (_, i) =>
          (other !== line || i < line.ids.length - 1) &&
          crossedAt(p, q, other.pts[i], other.pts[i + 1]) !== null,
      ) ?? [],
  );

/** How far from its peg an end is tried as a bend, in the bends' grid. */
const NUDGES = [0, 1, -1, 2, -2, 3, -3];

/** Takes the last end of `line` off its peg, to be a bend beside it: the
 * nearest place where its last stretch crosses what it did. */
function lift(t: Tangle, line: Line): void {
  const n = line.pts.length;
  const [next, peg] = [line.pts[n - 2], line.pts[n - 1]];
  // Its last stretch, but where the one before it is the rope's own too.
  const own = line.ids[n - 3];
  const met = (p: Point) => meeting(t, line, next, p).filter((q) => q !== own);
  const was = met(peg);
  const places = NUDGES.flatMap((dy) =>
    NUDGES.map((dx) =>
      bendPoint(line.rope, { x: peg.x + dx / GRAIN, y: peg.y + dy / GRAIN }),
    ),
  ).filter((p) => !line.pts.some((q) => q.x === p.x && q.y === p.y));
  const at = places.find((p) => met(p).join() === was.join()) ?? places[0];
  const id = line.ids[n - 2];
  const now = met(at);
  for (const q of was) if (!now.includes(q)) forget(t, id, q);
  for (const q of now) if (!was.includes(q)) setOver(t, id, q, true);
  line.pts[n - 1] = at;
}

/** `board`, opened, with a rope's end laid at its new socket and no rope
 * pulled straight yet: its stretch over everything, from a bend where it was. */
function laid(board: HookedBoard, { rope: a, end, to }: EndMove): Tangle | Refusal {
  const t = opened(board);
  const line = t.lines[a];
  if (line === null) return "off";
  if (takenSockets(board)[to] !== false) return "occupied";
  const turn = () => {
    if (end === 1) return;
    line.pts.reverse();
    line.ids.reverse();
  };
  turn();
  lift(t, line);
  const [from, goal] = [line.pts[line.pts.length - 1], pegPoint(board.sockets, to)];
  const id = t.next++;
  for (const q of meeting(t, line, from, goal)) setOver(t, id, q, true);
  line.pts.push(goal);
  line.ids.push(id);
  turn();
  return t;
}

/** The sockets of `board`'s ropes once `move` is made. */
const endsAfter = (board: HookedBoard, { rope, end, to }: EndMove) =>
  endsOf(board).map((e, i): Rope["ends"] | null => {
    if (e === null || i !== rope) return e;
    return end === 0 ? [to, e[1]] : [e[0], to];
  });

/** The board with `move`'s end laid at its new socket and no rope pulled
 * straight yet. */
export function laidEnd(board: HookedBoard, move: EndMove): HookedBoard | Refusal {
  const t = laid(board, move);
  return typeof t === "string" ? t : closed(board.sockets, t, endsAfter(board, move));
}

/** {@link laidEnd} of a move that is one of the board's, which is not refused
 * before its ropes come to rest. */
export function laidOut(board: HookedBoard, move: EndMove): HookedBoard {
  const end = laidEnd(board, move);
  if (typeof end === "string") throw new Error(`ropes: the board's own move is ${end}`);
  return end;
}

/** What a search ranks a move by, short of bringing its ropes to rest: with
 * every bend nothing holds straight, how many pairs are hooked, how many
 * places ropes cross, how many ropes stay when each that lies under none left
 * is taken out, and where every rope is straight, the ropes in an order they
 * come out in, each under none left, or `null` where some lie round in a
 * ring. */
export interface Outlook {
  readonly hooks: number;
  readonly crossings: number;
  readonly stuck: number;
  readonly comesOut: readonly number[] | null;
}

/** The {@link Outlook} once `move` is made on `board`. */
export function outlookAfter(board: HookedBoard, move: EndMove): Outlook | Refusal {
  const t = laid(board, move);
  if (typeof t === "string") return t;
  const hooks = hooksOf(unbend(t)).reduce((n, on) => n + on.size, 0) / 2;
  const left = new Set(t.lines.flatMap((l, a) => (l === null ? [] : [a])));
  const above = ropesAbove(t);
  const comesOut: number[] = [];
  const free = () => [...left].find((a) => ![...above[a]].some((b) => left.has(b)));
  for (let a = free(); a !== undefined; a = free()) {
    comesOut.push(a);
    left.delete(a);
  }
  const bent = t.lines.some((l) => l !== null && l.pts.length > 2);
  return {
    hooks,
    crossings: t.over.size,
    stuck: left.size,
    comesOut: bent || left.size > 0 ? null : comesOut,
  };
}

/** For each rope of `t`, the ropes that lie over it anywhere, itself among
 * them where it crosses itself: such a rope is bent, so {@link outlookAfter}
 * counts it as one that stays. */
function ropesAbove(t: Tangle): Set<number>[] {
  const ropeOf = new Map(
    t.lines.flatMap((l, a) => l?.ids.map((id): [number, number] => [id, a]) ?? []),
  );
  const above = t.lines.map(() => new Set<number>());
  for (const [pair, lowOver] of t.over) {
    const [p, q] = segmentsOf(pair).map((id) =>
      needAt(ropeOf, id, "the rope of a stretch"),
    );
    above[lowOver ? q : p].add(lowOver ? p : q);
  }
  return above;
}

/** `board` with the ropes `stirred` pulled as straight as they go, and those
 * their pull moves; every rope, where none is named. */
export function tightened(
  board: HookedBoard,
  stirred: Iterable<number> = board.ropes.keys(),
): HookedBoard {
  const t = opened(board);
  tighten(t, new Set(stirred));
  return closed(board.sockets, t, endsOf(board));
}

/** `board` {@link tightened}, and then moved apart where crossings are left
 * piled up in one spot. A deal, which keeps no such board, goes without. */
function atRest(board: HookedBoard, stirred: Iterable<number>): HookedBoard {
  const t = opened(board);
  const pulled = new Set(stirred);
  tighten(t, pulled);
  spreadApart(t, pulled);
  unbend(t);
  return closed(board.sockets, t, endsOf(board));
}

/** Whether every bend of `p` is one of `q`, less than {@link ASTRAY} from it. */
const nearly = (p: HookedBoard, q: HookedBoard): boolean =>
  p.ropes.every((r, a) => {
    const to = q.ropes[a]?.bends ?? [];
    const from = r?.bends ?? [];
    return (
      from.length === to.length && from.every((v, k) => distance(v, to[k]) < ASTRAY)
    );
  });

/** The board with rope `a` taken out, and what its peg held let go. A rope
 * still held near where it lay lies as it lay: its small shift would draw the
 * eye for no reason. */
export function takenOut(board: HookedBoard, a: number): HookedBoard {
  const left = {
    ...board,
    ropes: board.ropes.map((r, i) => (i === a ? null : r)),
    crossings: board.crossings.filter((c) => c.a !== a && c.b !== a),
  };
  const still = tightened(left, []);
  const pulled = atRest(left, hookedOn(board)[a]);
  return nearly(still, pulled) && crampedSpots(still) <= crampedSpots(pulled)
    ? still
    : pulled;
}

/** The board after `move`, or why it cannot be made. */
export function moveEnd(board: HookedBoard, move: EndMove): HookedBoard | Refusal {
  const end = laidEnd(board, move);
  if (typeof end === "string") return end;
  const after = atRest(end, [move.rope]);
  if (windsPast(board, after)) return "wound";
  const most = crampedSpots(board);
  if (crampedSpots(after) <= most) return after;
  // The ropes that lay still give way before the move is refused.
  const eased = atRest(after, after.ropes.keys());
  return crampedSpots(eased) > most ? "cramped" : eased;
}

/** Whether two ropes cross more than `most` times on `after`, and more than
 * they did on `before`: a board loaded so may still be played, toward
 * fewer. */
export function windsPast(
  before: HookedBoard,
  after: HookedBoard,
  most = MOST_CROSSINGS,
): boolean {
  return after.ropes.some((_, a) =>
    after.ropes.some((_, b) => {
      const n = b > a ? timesCrossed(after, a, b) : 0;
      return n > most && n > timesCrossed(before, a, b);
    }),
  );
}
