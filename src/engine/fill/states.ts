/** The modes that decide something of a board, and the extras that keep
 * something on one (`state.ts`), registered. */

import { type BandsEdit, bandsState } from "./bands/state.ts";
import type { FillBoard, FillModule } from "./board.ts";
import { claimsReading } from "./claims/claims.ts";
import type { Edit } from "./edit.ts";
import { type DividerMove, dividersPart } from "./extras/dividers.ts";
import { orderPart, type ReorderMove } from "./extras/order.ts";
import { followState } from "./follow/state.ts";
import { type LampsEdit, lampsState } from "./lamps/state.ts";
import { type SequenceEdit, sequenceState } from "./sequence/state.ts";
import { type ShapingEdit, shapingState } from "./shaping/state.ts";
import { type SpansEdit, spansState } from "./spans/state.ts";
import { type SquareEdit, squaresPart } from "./squares/state.ts";
import {
  type BoardPart,
  type BoardState,
  boardSlot,
  type ExtraPart,
  type ExtraReading,
  type OwnMove,
} from "./state.ts";
import { type TieEdit, tiePart } from "./ties/state.ts";
import { type TilingEdit, tilingState } from "./tiling/state.ts";
import { type TurningEdit, turningState } from "./turning/state.ts";

const STATES = [
  turningState,
  sequenceState,
  tilingState,
  followState,
  spansState,
  bandsState,
  lampsState,
  shapingState,
] as const;

/** The modes' own fields of an edit. */
export type ModeEdits = BandsEdit &
  LampsEdit &
  SequenceEdit &
  ShapingEdit &
  SpansEdit &
  TilingEdit &
  TurningEdit;

const BOARD_STATES: readonly BoardState[] = STATES;

/** The record of the mode that claims a board of `module`'s, or `null`. No
 * board has two (`mode-keys.ts`). */
export const stateOf = (module: FillModule): BoardState | null =>
  BOARD_STATES.find((s) => s.claims(module)) ?? null;

/** What extras keep on a board. */
const PARTS = [dividersPart, orderPart, squaresPart, tiePart] as const;
const EXTRA_PARTS: readonly ExtraPart[] = PARTS;

/** Every part a board of some module keeps. */
export const ALL_PARTS: readonly BoardPart[] = [...STATES, ...PARTS];

/** The extras' own fields of an edit. */
export type ExtraEdits = SquareEdit & TieEdit;

type MarksIn<R> = Extract<R, { readonly marks: readonly unknown[] }>["marks"][number];

/** The kinds of mark the modes and the extras add to every board's. */
export type OwnMarkKind =
  MarksIn<(typeof STATES)[number]>["kind"] | MarksIn<(typeof PARTS)[number]>["kind"];

/** The parts the extras of a board of `module`'s keep. */
export const extraPartsOf = (module: FillModule): readonly ExtraPart[] =>
  EXTRA_PARTS.filter((part) => part.claims(module));

/** The values an extra's marks leave each square of `board`, a mask of them
 * (`ExtraPart.allows`); `null` where none keeps such marks. */
export function allowsOf(
  module: FillModule,
  board: FillBoard,
): ((c: number) => number) | null {
  const part = extraPartsOf(module).find(({ allows }) => allows !== undefined);
  return part?.allows?.(module, boardSlot(part.name).of(board)) ?? null;
}

/** The same of every square, as the compiled checks read them. */
export function masksOf(module: FillModule, board: FillBoard): Uint8Array | null {
  const allows = allowsOf(module, board);
  return allows === null
    ? null
    : Uint8Array.from({ length: board.w * board.h }, (_, c) => allows(c));
}

/** The extras that say how a board's values are read. */
const EXTRA_READINGS: readonly ExtraReading[] = [claimsReading];

const extraReadingOf = (module: FillModule): ExtraReading | null =>
  EXTRA_READINGS.find((reading) => reading.claims(module)) ?? null;

/** The values of `board` as the player means them (`ExtraReading.meant`): its
 * own, where no extra reads them. */
export const meantValues = (module: FillModule, board: FillBoard): Int16Array =>
  extraReadingOf(module)?.meant(module, board) ?? board.values;

/** `board` with what each part keeps on it after `edit`, whose values, notes
 * and marks it already holds. */
export function applyParts(
  module: FillModule,
  edit: Edit,
  board: FillBoard,
): FillBoard {
  return partsOf(module).reduce((b, { name, apply }) => {
    const slot = boardSlot(name);
    return apply === undefined
      ? b
      : slot.put(b, apply(module, slot.of(board), edit, b));
  }, board);
}

/** `board` as a hint's walk reads it (`BoardPart.hinted`). */
export const hintedBoard = (module: FillModule, board: FillBoard): FillBoard =>
  partsOf(module).reduce((b, { hinted }) => hinted?.(module, b) ?? b, board);

/** The extras' own moves. */
export type ExtraMove = DividerMove | ReorderMove;

/** The extra whose move `move` is, or `null`. */
const moverOf = (move: unknown): OwnMove | null =>
  EXTRA_PARTS.find((part) => part.move?.shaped(move))?.move ?? null;

/** Whether `move` has the shape of an extra's, as a save holds it. */
export const isExtraMove = (move: unknown): move is ExtraMove => moverOf(move) !== null;

/** The board after an extra's move. */
export function applyExtraMove(board: FillBoard, move: ExtraMove): FillBoard {
  const mover = moverOf(move);
  if (mover === null) throw new Error(`fill: no extra makes ${JSON.stringify(move)}`);
  return mover.apply(board, move);
}

/** An extra's move with each line it names taken to where `line` says it is
 * (`OwnMove.across`). */
export function extraMoveAcross(
  move: ExtraMove,
  line: (l: number) => number,
): ExtraMove {
  return (moverOf(move)?.across?.(move, line) ?? move) as ExtraMove;
}

/** `board` with what each extra keeps on it as the view drawn in the order
 * `lines` holds it (`ExtraPart.viewed`). */
export function withPartsViewed(board: FillBoard, lines: Int32Array): FillBoard {
  return EXTRA_PARTS.reduce((b, { name, viewed }) => {
    const slot = boardSlot(name);
    const state = slot.peek(b);
    if (state === null || viewed === undefined) return b;
    const seen = viewed(state, lines);
    return seen === null ? slot.drop(b) : slot.put(b, seen);
  }, board);
}

/** Everything kept on a board of `module`'s beside every board's fields: the
 * mode's, then the extras'. */
export function partsOf(module: FillModule): readonly BoardPart[] {
  const state = stateOf(module);
  const extras = extraPartsOf(module);
  return state === null ? extras : [state, ...extras];
}
