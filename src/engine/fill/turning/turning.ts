/**
 * A board of pieces the player turns (`play.turns`, upstream Net's): each
 * square holds wires, turned a quarter at a time, and the answer is which
 * sides between squares a wire crosses. The player turns and locks squares
 * and notes sides; the notes are the board's values, and the turning and the
 * locks are state beside them. The rules read only what the player recorded,
 * a square turned but not locked saying nothing.
 *
 * A square's wires are upstream's `R U L D` mask
 * (`board/square-edges.ts`), and the squares are a tiling's dots
 * (`solve/square-tiling.ts`), so the sides join round the grid's edge on a
 * wrapping board.
 */

import {
  anticlockwise,
  clockwise,
  D,
  DIRECTIONS,
  L,
  opposite,
  R,
  U,
} from "../../board/square-edges.ts";
import {
  type ClueList,
  clueList,
  type GridSpace,
  tilingSpace,
} from "../../solve/describe-runtime.ts";
import { type SquareTiling, squareTiling } from "../../solve/square-tiling.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import { boardSlot } from "../state.ts";

/** A side a wire crosses, and one none does, as the answer's values. */
export const WIRE = 1;
export const NO_WIRE = 2;

/** The bit of a tile's mask saying the player locked it. */
export const LOCKED = 0x10;

/** What a board of turned pieces is looked at through, which is the player's
 * and no part of the board. */
export interface TurnedView {
  /** The square drawn at the top left of a wrapping board, `(0, 0)` else. */
  readonly origin: { readonly x: number; readonly y: number };
  /** The square the wires are lit from. */
  readonly source: number;
  /** Whether a loop through squares not yet locked shows as an error. */
  readonly loops: boolean;
}

/** A board first looked at: unscrolled, lit from its middle square. */
export const startView = (w: number, h: number): TurnedView => ({
  origin: { x: 0, y: 0 },
  source: Math.floor(h / 2) * w + Math.floor(w / 2),
  loops: true,
});

/** The turning of a board's squares. */
export interface Turned {
  /** Per square, its wires as turned, with {@link LOCKED}. */
  readonly tiles: Uint8Array;
  /** The one square the last edit turned and by how many quarters (1
   * anticlockwise, -1 clockwise, 2 half round), which the turn animates;
   * `null` where it turned none or many. */
  readonly spun: readonly [number, number] | null;
}

/** The kind of the clue list holding each square's wires as dealt, which the
 * game ID writes and no rule reads. */
export const START = "turnedStart";

/** A board's squares as a tiling, and the space the rules read it as. */
export interface TurnedGeometry extends SquareTiling {
  readonly sp: GridSpace;
  readonly w: number;
  readonly h: number;
}

const geometries = new Map<string, TurnedGeometry>();

/** The geometry of a `w × h` board, wrapping or not, built once a shape, so
 * that its space is one object. */
export function turnedGeometry(w: number, h: number, wraps: boolean): TurnedGeometry {
  const key = `${w}x${h}${wraps ? "w" : ""}`;
  let g = geometries.get(key);
  if (g === undefined) {
    const t = squareTiling(w, h, wraps);
    g = { ...t, sp: tilingSpace(t.tiling), w, h };
    geometries.set(key, g);
  }
  return g;
}

/** Whether the sides of a board dealt `dealt` meet round its edge. */
export function wrapsOf(module: FillModule, dealt: unknown): boolean {
  const name = module.play?.turns?.wraps;
  if (name === undefined) throw new Error("play turns: no board of turned pieces");
  return (dealt as Readonly<Record<string, number>>)[name] === 1;
}

export const geometryOfBoard = (
  module: FillModule,
  b: { readonly w: number; readonly h: number; readonly dealt: unknown },
): TurnedGeometry => turnedGeometry(b.w, b.h, wrapsOf(module, b.dealt));

/** A board of turned pieces' own space, its squares as a tiling whether or not
 * they wrap; `null` on another board. */
export const turnedSpace = (
  module: FillModule,
  b: { readonly w: number; readonly h: number; readonly dealt: unknown },
): GridSpace | null =>
  module.play?.turns === undefined ? null : geometryOfBoard(module, b).sp;

/** The piece a set of wires is, as the description numbers it: 1 a dead end,
 * 2 a straight, 3 a corner, 4 a T, 5 a cross, and 0 for no wires. */
function pieceOf(wires: number): number {
  let n = 0;
  for (const d of DIRECTIONS) if (wires & d) n++;
  if (n === 2) return wires === (L | R) || wires === (U | D) ? 2 : 3;
  return n === 0 ? 0 : n === 1 ? 1 : n + 1;
}

/** A square's wires turned `by` quarters: 1 anticlockwise, -1 clockwise, 2
 * half round. */
export function turn(wires: number, by: number): number {
  if (by === 1) return anticlockwise(wires);
  if (by === -1) return clockwise(wires);
  if (by === 2) return opposite(wires);
  throw new Error(`turn: no turn by ${by} quarters`);
}

/** The one turn taking `from`'s wires to `to`'s, or `null` where they are the
 * same or no turn does. */
function turnBetween(from: number, to: number): number | null {
  if (from === to) return null;
  return [1, -1, 2].find((by) => turn(from, by) === to) ?? null;
}

/** The answer on the sides that wires `tiles` make: a wire across each side a
 * square wires, which in a network both its squares do. */
export function valuesOfWires(g: TurnedGeometry, tiles: ArrayLike<number>): Int16Array {
  return Int16Array.from(g.edgeSquare, (i, e) =>
    tiles[i] & g.edgeSide[e] ? WIRE : NO_WIRE,
  );
}

/** The clues of the pieces `tiles`, each square's wires as dealt, walled
 * where `barriers` has a side, by the kinds `play.turns` names, and the
 * start. */
export function turnedClues(
  turns: { readonly piece: string; readonly wall: string },
  g: TurnedGeometry,
  tiles: Uint8Array,
  barriers: Uint8Array,
): Readonly<Record<string, ClueList>> {
  const all = [...tiles.keys()];
  const pieced = all.filter((i) => (tiles[i] & 0xf) !== 0);
  const walled: number[] = [];
  for (let e = 0; e < g.sp.edges.length; e++)
    if (barriers[g.edgeSquare[e]] & g.edgeSide[e]) walled.push(e);
  return {
    [turns.piece]: clueList(
      pieced,
      pieced.map((i) => pieceOf(tiles[i] & 0xf)),
      tiles.length,
    ),
    [turns.wall]: clueList(
      walled,
      walled.map(() => 1),
      g.sp.edges.length,
    ),
    [START]: clueList(
      all,
      all.map((i) => tiles[i] & 0xf),
      tiles.length,
    ),
  };
}

/** A board's pieces as dealt, none turned or locked. */
export function startTurned(dealt: unknown): Turned {
  const start = (dealt as Readonly<Record<string, ClueList>>)[START];
  return { tiles: Uint8Array.from(start.valueAt, (v) => Math.max(v, 0)), spun: null };
}

/** Each square's wires as turned, and its lock. */
const turnedSlot = boardSlot<Turned>("turning");

/** The turning of a board, which every board of turned pieces holds. */
export function turnedOf(b: FillBoard): Turned {
  return turnedSlot.of(b);
}

/** Each square's walled sides: the dealt walls, and the edge of a grid whose
 * sides do not meet round it. */
export function wallsOf(module: FillModule, b: FillBoard): Uint8Array {
  const g = geometryOfBoard(module, b);
  const kind = module.play?.turns?.wall as string;
  const dealt = b.dealt as Readonly<Record<string, { readonly at: ArrayLike<number> }>>;
  const out = new Uint8Array(b.w * b.h);
  const walled = new Set(Array.from(dealt[kind].at));
  for (let i = 0; i < out.length; i++)
    for (const d of DIRECTIONS) {
      const e = g.sideEdge[i * 16 + d];
      if (e < 0 || walled.has(e)) out[i] |= d;
    }
  return out;
}

/**
 * What the player has recorded of the sides: each side of a locked square as
 * it shows, else its value (a note, or a wall's none). Where two locked
 * squares disagree about a side it reads as a wire, so the rules find the
 * disagreement where it stands: a wire across a wall, or a locked piece given
 * a wire it has not.
 */
export function recordedValues(module: FillModule, b: FillBoard): Int16Array {
  const g = geometryOfBoard(module, b);
  const { tiles } = turnedOf(b);
  const out = new Int16Array(g.sp.edges.length);
  for (let i = 0; i < tiles.length; i++) {
    if (!(tiles[i] & LOCKED)) continue;
    for (const d of DIRECTIONS) {
      const e = g.sideEdge[i * 16 + d];
      if (e < 0) continue;
      if (tiles[i] & d) out[e] = WIRE;
      else if (out[e] === 0) out[e] = NO_WIRE;
    }
  }
  for (let e = 0; e < out.length; e++) if (out[e] === 0) out[e] = b.values[e];
  return out;
}

/** The answer the squares make as they are turned: a wire across a side both
 * its squares wire, and none across any other. A wire across a wall is left
 * for the wall's own meaning to refuse. */
export function turnedValues(module: FillModule, b: FillBoard): Int16Array {
  const g = geometryOfBoard(module, b);
  const { tiles } = turnedOf(b);
  const out = new Int16Array(g.sp.edges.length);
  for (let e = 0; e < out.length; e++) {
    const i = g.edgeSquare[e];
    const side = g.edgeSide[e];
    const j =
      g.sp.edgeEnds[2 * e] === i ? g.sp.edgeEnds[2 * e + 1] : g.sp.edgeEnds[2 * e];
    out[e] = tiles[i] & side && tiles[j] & opposite(side) ? WIRE : NO_WIRE;
  }
  return out;
}

/** Each square's wires as an answer on the sides has them. */
function wiresOfValues(g: TurnedGeometry, values: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(g.w * g.h);
  for (let i = 0; i < out.length; i++)
    for (const d of DIRECTIONS) {
      const e = g.sideEdge[i * 16 + d];
      if (e >= 0 && values[e] === WIRE) out[i] |= d;
    }
  return out;
}

/**
 * The edit turning every square of `b` to the answer `values` and locking it,
 * or `only` that square. A locked square turned wrong is unlocked, turned and
 * locked again.
 */
export function turnToward(
  module: FillModule,
  b: FillBoard,
  values: ArrayLike<number>,
  only?: number,
): Edit {
  const solution = wiresOfValues(geometryOfBoard(module, b), values);
  const { tiles } = turnedOf(b);
  const lock: number[] = [];
  const turns: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (only !== undefined && i !== only) continue;
    const by = turnBetween(tiles[i] & 0xf, solution[i]);
    const locked = (tiles[i] & LOCKED) !== 0;
    if (by !== null) {
      if (locked) lock.push(i, 0);
      turns.push(i, by);
      lock.push(i, 1);
    } else if (!locked) lock.push(i, 1);
  }
  return { turn: turns, lock };
}

/** The locked squares the answer `values` turns differently. */
export function wrongLocks(
  module: FillModule,
  b: FillBoard,
  values: ArrayLike<number>,
): number[] {
  const solution = wiresOfValues(geometryOfBoard(module, b), values);
  return [...turnedOf(b).tiles.keys()].filter((i) => {
    const t = turnedOf(b).tiles[i];
    return (t & LOCKED) !== 0 && (t & 0xf) !== solution[i];
  });
}

/** The square Reveal turns and locks: the first turned wrong and unlocked,
 * or once none is, the first left unlocked; `null` where all are locked. */
function nextToReveal(
  module: FillModule,
  b: FillBoard,
  values: ArrayLike<number>,
): number | null {
  const solution = wiresOfValues(geometryOfBoard(module, b), values);
  const { tiles } = turnedOf(b);
  const open = [...tiles.keys()].filter((i) => !(tiles[i] & LOCKED));
  return open.find((i) => (tiles[i] & 0xf) !== solution[i]) ?? open[0] ?? null;
}

/** One square of a board turned and locked as the solved board has it. */
export function revealTurn(
  module: FillModule,
  board: FillBoard,
  solved: FillBoard,
): Edit | null {
  const answer = turnedValues(module, solved);
  const at = nextToReveal(module, board, answer);
  return at === null ? null : turnToward(module, board, answer, at);
}
