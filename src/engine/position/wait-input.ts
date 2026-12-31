/**
 * The input of a planning game whose player marks that one piece waits on
 * another (`waits.ts`): a drag of the right button from the one to the other,
 * or a press of the right button or Space on each. A left drag is left to the
 * view, which pans a zoomed board by it, so a left press acts on its release
 * and only where it stays on its piece. A pull of a piece with marks is the line of
 * pulls its chain takes, one move, which ends where one of them snags. A
 * target is a cell, `y * w + x` of the board.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { GridDrag } from "../input/pointer.ts";
import {
  beginDrag,
  isCancelKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  liveDrag,
  stripModifiers,
} from "../input/pointer.ts";
import {
  buttonVerb,
  interpretTargetVerbs,
  pressTarget,
  type TargetVerbs,
} from "../input/target-verb.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PlayedMove, PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { gestureSlot } from "./slot.ts";
import { chainOf, type Wait, type WaitPieces } from "./waits.ts";

/** The marks being made, in a game whose player marks between its pieces. */
export const WAITS = gestureSlot<{
  /** The piece picked as the one that waits, until the other is. */
  picked: number | null;
  /** The piece the pointer's press is on, whether the pointer has been off it
   * since, and the other piece a drag is over. */
  pressed: PressedPiece | null;
}>("waits");

type PressedPiece = GridDrag<{ readonly path: number; aim: number | null }>;

/** Holds a press on `piece`, or drops the one held where there is none. */
function pressOn(ui: PositionUi, piece: number | null, p: Point, button: number): void {
  if (piece !== null)
    WAITS.of(ui).pressed = beginDrag({ path: piece, aim: null }, p, button);
  // Only where there is one: a `Ui` change claims the press.
  else if (WAITS.of(ui).pressed) WAITS.of(ui).pressed = null;
}

/** A press's drag over the piece `over`, if any: the mark a release there
 * makes is drawn before it is made. */
function dragOver(pressed: PressedPiece, over: number | null): UiUpdate | null {
  const own = over === pressed.of.path;
  // Still on its own piece, the press is no drag yet.
  if (!pressed.dragged && own) return null;
  const aim = own ? null : over;
  if (pressed.dragged && aim === pressed.of.aim) return null;
  pressed.of.aim = aim;
  pressed.dragged = true;
  return UI_UPDATE;
}

/** A drag of the press held over the piece `over`, if any. A right drag
 * aims a mark. Off its piece, a left press is no click, and its drag means
 * nothing, so the view may pan by it. */
function draggedOver(
  ui: PositionUi,
  pressed: PressedPiece,
  over: number | null,
): UiUpdate | null {
  if (pressed.button !== LEFT_BUTTON) return dragOver(pressed, over);
  if (over === pressed.of.path && !pressed.dragged) return null;
  WAITS.of(ui).pressed = null;
  return UI_UPDATE;
}

/** How a board of marked pieces is played, beside its taps. */
export interface WaitPlay<P extends Layers, M, B> {
  isLost(s: PositionState<P, B>): boolean;
  play(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
  /** The move a press makes where its piece cannot leave, on the piece at
   * `at`, whether or not it could: a circle of marks snags. */
  snag(s: PositionState<P, B>, at: Point): M | null;
}

/** The piece on the target `at`, or `null` where there is none to press:
 * none of a lost board is. */
const pieceUnder =
  <P extends Layers, B>(
    pieces: WaitPieces,
    isLost: (s: PositionState<P, B>) => boolean,
  ) =>
  (s: PositionState<P, B>, at: Point | null): number | null =>
    at === null || isLost(s)
      ? null
      : pieces.at(s.position, at.y * s.board.w + at.x) || null;

/** A press of `taps`' first button on a board of marked `pieces`: the pull of
 * the piece pressed with the chain it takes (`chainOf`), as a line that ends
 * where one of them snags. A piece with no marks is pulled alone. */
function chainPull<
  P extends Layers,
  M extends { readonly move: string },
  B,
  Ds extends { readonly tileSize: number },
>(
  taps: TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>>,
  pieces: WaitPieces,
  { isLost, play, snag }: WaitPlay<P, M, B>,
) {
  type State = PositionState<P, B>;
  type Made = PositionMove<M> | UiUpdate | null;
  /** A cell of `piece`, which a press anywhere on it is. */
  const squareOf = (s: State, piece: number): Point => {
    const c = pieces.first(s.position, piece);
    return { x: c % s.board.w, y: Math.floor(c / s.board.w) };
  };
  const played = (m: Made): PlayedMove<M> => {
    if (m === null || m === UI_UPDATE || "line" in m || "place" in m)
      throw new Error(
        `position: a press on a piece makes no move it can play in a line`,
      );
    return m;
  };
  /** The press on `piece` in `s`. */
  const pressOf = (s: State, path: number, ui: PositionUi): PlayedMove<M> =>
    played(taps.primary.apply(s, squareOf(s, path), ui));
  /** Whether a piece leaves once the pieces `gone` have, each pressed in turn
   * from `s`, the boards between kept as the chain grows. */
  const leavesFrom = (s: State, ui: PositionUi) => {
    const boards = [s];
    return (p: number, gone: readonly number[]): boolean => {
      while (boards.length <= gone.length) {
        const last = boards[boards.length - 1];
        const next = gone[boards.length - 1];
        boards.push(isLost(last) ? last : play(last, pressOf(last, next, ui)));
      }
      const now = boards[gone.length];
      return !isLost(now) && !isLost(play(now, pressOf(now, p, ui)));
    };
  };
  return (s: State, at: Point, ui: PositionUi): Made => {
    const one = taps.primary.apply(s, at, ui);
    const path = pieceUnder(pieces, isLost)(s, at);
    if (path === null || one === null || one === UI_UPDATE) return one;
    const { order, circle } = chainOf(s.waits, path, leavesFrom(s, ui));
    if (order.length === 1 && circle === null) return one;
    const line: PlayedMove<M>[] = [];
    let now = s;
    for (const p of order) {
      const m = pressOf(now, p, ui);
      line.push(m);
      now = play(now, m);
      if (isLost(now)) return { line };
    }
    if (circle !== null) line.push(played(snag(now, squareOf(now, circle))));
    return { line };
  };
}

/** The input of a game played by `taps`, with marks between its `pieces`,
 * each of which is called a `noun`. */
export function waitInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  Ds extends { readonly tileSize: number },
>(
  taps: TargetVerbs<PositionState<P, B>, PositionUi, Ds, Point, PositionMove<M>>,
  pieces: WaitPieces,
  noun: string,
  playing: WaitPlay<P, M, B>,
) {
  type State = PositionState<P, B>;
  const pieceAt = pieceUnder<P, B>(pieces, playing.isLost);
  const mark = (wait: number, on: number): Wait => ({ wait, on });

  const targetVerbs: typeof taps = {
    ...taps,
    primary: { ...taps.primary, apply: chainPull(taps, pieces, playing) },
    secondary: {
      does:
        `pick ${taps.geometry.noun === noun ? "it" : `its ${noun}`}, and then another to mark that the first ${noun} ` +
        `waits on the second, or to take that mark off; the first again ` +
        `calls it off`,
      apply(s, at, ui) {
        const path = pieceAt(s, at);
        if (path === null) return null;
        const { picked } = WAITS.of(ui);
        if (picked !== null && picked !== path) return mark(picked, path);
        WAITS.of(ui).picked = picked === null ? path : null;
        return UI_UPDATE;
      },
    },
    drags: `Or drag with the right button from the first ${noun} to the second.`,
  };

  return {
    targetVerbs,

    /** Either piece may have left the board that replaces this one. */
    changedState(ui: PositionUi): void {
      WAITS.of(ui).picked = null;
    },

    interpretMove(
      s: State,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      rawButton: number,
    ): PositionMove<M> | UiUpdate | null {
      const button = stripModifiers(rawButton);
      const pointed = (): Point | null =>
        targetVerbs.geometry.pointerTarget(s, ds, p, ui);

      if (isMouseDown(button)) {
        const at = pointed();
        const path = pieceAt(s, at);
        pressOn(ui, path, p, button);
        if (at !== null && path !== null) {
          pressTarget(targetVerbs, ui, at);
          return UI_UPDATE;
        }
      }
      const pressed = liveDrag(WAITS.of(ui).pressed);
      if (pressed !== null && isMouseDrag(button))
        return draggedOver(ui, pressed, pieceAt(s, pointed()));
      if (pressed !== null && isMouseRelease(button)) {
        WAITS.of(ui).pressed = null;
        const at = pointed();
        const on = pieceAt(s, at);
        if (at === null || on === null) return UI_UPDATE;
        if (on !== pressed.of.path) return mark(pressed.of.path, on);
        // A drag that comes back to its own piece is let go of, and is no
        // click: a pull can lose the board.
        if (pressed.dragged) return UI_UPDATE;
        return buttonVerb(targetVerbs, button)?.apply(s, at, ui) ?? UI_UPDATE;
      }

      if (isCancelKey(button)) {
        if (WAITS.of(ui).picked === null) return null;
        WAITS.of(ui).picked = null;
        return UI_UPDATE;
      }
      return interpretTargetVerbs(targetVerbs, s, ui, ds, p, rawButton);
    },
  };
}
