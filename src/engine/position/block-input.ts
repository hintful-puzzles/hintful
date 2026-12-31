/**
 * The input of a planning game whose moves act on a square block of cells: one
 * by the left button and Enter, and the one that takes it back by the right
 * button and Space. The target is a block, named by its first cell, which the
 * pointer picks by its center and the cursor steps over.
 */

import { fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point, Size } from "../contract/types.ts";
import {
  digitOf,
  MOD_NUM_KEYPAD,
  newCursor,
  stripModifiers,
} from "../input/pointer.ts";
import {
  interpretTargetVerbs,
  squareGrid,
  type TargetVerbs,
} from "../input/target-verb.ts";
import { type PositionMove, type PositionState, sizeOf } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { namedMove } from "./named-move.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import { border } from "./render.ts";
import { gestureSlot } from "./slot.ts";

/** The move `move` of a block, whose binder `block` is the block's first cell,
 * and the move `back`, by the same binder, that undoes it. Each `does` is what
 * the move does, as the controls say it. */
export interface BlockGesture {
  readonly move: string;
  readonly block: string;
  /** The size that is how many cells wide the block is. */
  readonly side: string;
  readonly does: string;
  readonly back: { readonly move: string; readonly does: string };
}

/** The first cell of the block a press would take, while a mouse is over the
 * board. */
export const HOVER = gestureSlot<{ hovered: Point | null }>("hover");

/** The keys of the corner blocks, in reading order. A capital is the move
 * back. */
const CORNERS = "abcd";

/** The block a key has of its own, wherever the cursor is, of `w` by `h`: a
 * letter a corner's, its capital turning it back, and a digit of the keypad
 * the one that stands on the board as the digit does on the keypad, where a
 * block is exactly there. */
function fixedBlock(
  { w, h }: Size,
  rawButton: number,
): { readonly at: Point; readonly turnsBack: boolean } | null {
  const last = { x: w - 1, y: h - 1 };
  if ((rawButton & MOD_NUM_KEYPAD) !== 0) {
    const digit = digitOf(rawButton);
    if (digit === null || digit === 0) return null;
    // The pad's rows read 7 8 9, 4 5 6, 1 2 3 from the top.
    const x = (last.x * ((digit - 1) % 3)) / 2;
    const y = (last.y * (2 - Math.floor((digit - 1) / 3))) / 2;
    return Number.isInteger(x) && Number.isInteger(y)
      ? { at: { x, y }, turnsBack: false }
      : null;
  }
  const letter = String.fromCharCode(stripModifiers(rawButton));
  const corner = CORNERS.indexOf(letter.toLowerCase());
  if (corner < 0) return null;
  const at = { x: last.x * (corner % 2), y: last.y * Math.floor(corner / 2) };
  return { at, turnsBack: letter !== CORNERS[corner] };
}

/** The input of a game whose blocks `gesture` moves. */
export function blockInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
>(
  { move, block, side, does, back }: BlockGesture,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
) {
  type State = PositionState<P, B>;
  type Verbs = TargetVerbs<State, PositionUi, Ds, Point, PositionMove<M>>;

  const sideOf = ({ board }: State): number => sizeOf(board.dealt, side);
  /** How many blocks there are across the board, and down it. */
  const blocksOf = (s: State) => ({
    w: s.board.w - sideOf(s) + 1,
    h: s.board.h - sideOf(s) + 1,
  });
  /** Where the tile-sized squares round the blocks' centers begin. */
  const inset = (ts: number, s: State): number =>
    border(ts) + ((sideOf(s) - 1) * ts) / 2;

  /** The block whose center is nearest `p`, of those that hold the square
   * there, or `null` off the squares. */
  const blockAt = (s: State, { tileSize: ts }: Ds, p: Point): Point | null => {
    const { w, h } = s.board;
    const b = border(ts);
    if (p.x < b || p.y < b || p.x >= b + w * ts || p.y >= b + h * ts) return null;
    const blocks = blocksOf(s);
    const along = (v: number, n: number): number =>
      Math.min(Math.max(fromCoord(v, ts, inset(ts, s)), 0), n - 1);
    return { x: along(p.x, blocks.w), y: along(p.y, blocks.h) };
  };

  /** The move `name` of the block at `at`, where the rules allow it. */
  const made = (s: State, name: string, { x, y }: Point): M | null => {
    // The compiler holds both moves to this one binder.
    const m = namedMove<M>(name, { [block]: y * s.board.w + x });
    return rulesOf(s).legal(s.position, m) ? m : null;
  };

  const targetVerbs: Verbs = {
    geometry: {
      ...squareGrid<State, Ds>({ size: blocksOf, border: inset }),
      pointerTarget: blockAt,
      noun: "block",
    },
    primary: { does, apply: (s, at) => made(s, move, at) },
    secondary: { does: back.does, apply: (s, at) => made(s, back.move, at) },
  };

  const fixedKey = (s: State, rawButton: number): M | null => {
    const fixed = fixedBlock(blocksOf(s), rawButton);
    return fixed && made(s, fixed.turnsBack ? back.move : move, fixed.at);
  };

  return {
    targetVerbs,

    newUi: (): PositionUi => HOVER.start({ cursor: newCursor() }, { hovered: null }),

    interpretMove: (
      s: State,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      rawButton: number,
    ): PositionMove<M> | UiUpdate | null =>
      fixedKey(s, rawButton) ??
      interpretTargetVerbs(targetVerbs, s, ui, ds, p, rawButton),

    /** The block a press would take. */
    hover(s: State, ui: PositionUi, ds: Ds, p: Point | null): UiUpdate | null {
      const next = p === null ? null : blockAt(s, ds, p);
      const was = HOVER.of(ui).hovered;
      if (next?.x === was?.x && next?.y === was?.y) return null;
      HOVER.of(ui).hovered = next;
      return UI_UPDATE;
    },
  };
}
