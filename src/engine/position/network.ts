/**
 * A planning game's network: wires on the sides of its cells, which meet
 * across those sides but where a barrier stands. The wires are a layer, the
 * bits of the sides each cell has an arm on (`board/square-edges.ts`), and
 * what is across each side is a table the board deals.
 */

import { DIRECTIONS } from "../board/square-edges.ts";
import type { DescReader } from "../game-id/desc-reader.ts";
import { type BoardParams, dealValue } from "../game-id/settings/setting.ts";
import {
  addBorderBarriers,
  collectBarrierCandidates,
  encodeWireDesc,
  growSpanningTree,
  offset,
  placeBarriers,
  readWires,
} from "../mechanics/wires.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import { relationOf } from "./board.ts";

/** Where a board holds its network. */
export interface Network {
  /** The table from a cell and a side's bit to the cell across it, `-1` at a
   * barrier. */
  readonly across: string;
  /** The size that is 1 where the sides of the grid meet round its edge, and
   * 0 where a barrier runs all round it. */
  readonly wraps: string;
}

/** A description's network: where a board holds it, and what its drawing
 * asks. */
export interface PoweredNetwork<P, B> extends Network {
  /** The layer of its wires. */
  readonly wires: string;
  source(sp: GridSpace): number;
  /** The cells joined to the source, which the drawing lights. */
  lit(p: P, sp: GridSpace, dealt: B): readonly number[];
}

/** A finished board the deal grows: a spanning tree of layer `wires` from the
 * cell `source`, with barriers on the share of the sides it leaves bare that
 * the setting `barriers` says. */
export interface Tree extends Network {
  readonly wires: string;
  readonly barriers: string;
  source(sp: GridSpace): number;
}

/** A network's table: by cell, by side's bit, the cell across. */
export type Across = readonly (readonly number[])[];

/** One more than the highest side's bit. */
const SIDES = Math.max(...DIRECTIONS) + 1;

/** The table of a board with these `barriers`, which need not hold the ones
 * round its edge. */
function acrossOf(
  barriers: Uint8Array,
  w: number,
  h: number,
  wraps: boolean,
): number[][] {
  const all = Uint8Array.from(barriers);
  if (!wraps) addBorderBarriers(all, w, h);
  return Array.from(all, (walls, c) => {
    const across = new Array<number>(SIDES).fill(-1);
    for (const d of DIRECTIONS) {
      if (walls & d) continue;
      const n = offset(c % w, Math.floor(c / w), d, w, h);
      across[d] = n.y * w + n.x;
    }
    return across;
  });
}

/** The sides of each cell that `across` has a barrier on. */
export const barriersOf = (across: Across): Uint8Array =>
  Uint8Array.from(across, (to) =>
    DIRECTIONS.reduce((walls, d) => (to[d] < 0 ? walls | d : walls), 0),
  );

/** The table of `network` in what a board deals. */
export const acrossIn = (network: Network, dealt: unknown): Across =>
  relationOf(dealt, network.across);

const wrapsOf = (sizes: BoardParams["sizes"], { wraps }: Network): boolean =>
  sizes?.[wraps] === 1;

/** A network `r` reads next, as `mechanics/wires.ts` writes it. */
export function readNetwork(
  r: DescReader,
  network: Network,
  { w, h, sizes }: Pick<BoardParams, "w" | "h" | "sizes">,
): { readonly wires: Int32Array; readonly across: number[][] } {
  const wraps = wrapsOf(sizes, network);
  const { tiles, barriers } = readWires(r, w, h, wraps);
  return { wires: Int32Array.from(tiles), across: acrossOf(barriers, w, h, wraps) };
}

/** What {@link readNetwork} reads as `wires` and the table of `dealt`, which
 * holds the board's sizes too, on a board `w` wide. */
export function writeNetwork(
  network: Network,
  w: number,
  wires: Int32Array,
  dealt: object,
): string {
  const barriers = barriersOf(acrossIn(network, dealt));
  const wraps = wrapsOf(dealt as Readonly<Record<string, number>>, network);
  return encodeWireDesc(Uint8Array.from(wires), barriers, w, wires.length / w, wraps);
}

/** A tree grown for board `p`, and the table its barriers leave. */
export function grownTree(
  tree: Tree,
  p: BoardParams,
  sp: GridSpace,
  rng: RandomState,
): { readonly wires: Int32Array; readonly across: number[][] } {
  const { w, h } = p;
  const wraps = wrapsOf(p.sizes, tree);
  const source = tree.source(sp);
  const tiles = new Uint8Array(w * h);
  const center = { x: source % w, y: Math.floor(source / w) };
  growSpanningTree(tiles, w, h, wraps, center, rng);
  const barriers = new Uint8Array(w * h);
  const bare = collectBarrierCandidates(tiles, w, h, wraps);
  placeBarriers(barriers, bare, w, h, dealValue(p, tree.barriers, 0), rng);
  return { wires: Int32Array.from(tiles), across: acrossOf(barriers, w, h, wraps) };
}
