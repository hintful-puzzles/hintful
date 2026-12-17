/**
 * A run of one move dragged along a line, beside a tap that has the press: a
 * press on a cell some legal move drags (Sokoban's barrel), or on the cell
 * behind one where the tap makes nothing (the player beside it), dragged the
 * way it goes, makes the move once for each square dragged, each from the
 * square the last reached, as far as each is legal. The run is one move of
 * the player's; `PositionUi.run` holds it while the pointer is down, which
 * the board draws as an arrow and an outline where it ends.
 */

import { coord, fromCoord } from "../board/geometry.ts";
import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  stripModifiers,
} from "../input/pointer.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { PositionMove, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { border } from "./render.ts";

/** The move `runs`, whose binder `drag` is the cell dragged and `behind` the
 * one beside it on the side it comes from. Its other binders are the ones the
 * legal move fixes. */
export interface RunningMove {
  readonly runs: string;
  readonly drag: string;
  readonly behind: string;
}

/** A run being dragged: the cell pressed, and the cell the first move drags
 * and the one the last leaves it on, each -1 while none is aimed. */
export interface Run {
  readonly at: number;
  readonly from: number;
  readonly onto: number;
}

const cellOf = (m: object, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

/** The moves of a run of `running` on `position`, the first dragging `from`
 * one square along `way`, each next one dragging the square the last reached,
 * at most `n` of them and only while each is legal. */
export function runLine<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  { runs, drag, behind }: RunningMove,
  rules: PositionRules<P, M, D>,
  position: P,
  board: { readonly w: number; readonly h: number },
  from: number,
  way: Point,
  n: number,
): M[] {
  const { w, h } = board;
  const line: M[] = [];
  let p = position;
  let [x, y] = [from % w, Math.floor(from / w)];
  while (line.length < n) {
    const [bx, by] = [x - way.x, y - way.y];
    if (x < 0 || y < 0 || x >= w || y >= h || bx < 0 || by < 0 || bx >= w || by >= h)
      break;
    const [at, back] = [y * w + x, by * w + bx];
    const m = rules
      .moves(p, runs)
      .find(
        (m) => m.move === runs && cellOf(m, drag) === at && cellOf(m, behind) === back,
      );
    if (m === undefined) break;
    line.push(m);
    p = rules.play(p, m);
    [x, y] = [x + way.x, y + way.y];
  }
  return line;
}

/** A run of moves as the one move the player makes. */
const asRun = <M>(line: readonly M[]): PositionMove<M> =>
  (line.length === 1 ? line[0] : { line }) as PositionMove<M>;

/** The run the pointer at `p` aims, pressed on `at`: along the drag's longer
 * axis, a square for each tile it has gone from the pressed square's middle,
 * rounded, so none within half a tile of it, and none off the board, which is
 * where a pointer that leaves the canvas is reported. */
function aimedRun<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  running: RunningMove,
  rules: PositionRules<P, M, D>,
  s: PositionState<P, B>,
  at: number,
  p: Point,
  ts: number,
): Run {
  const none = { at, from: -1, onto: -1 };
  const { w, h } = s.board;
  const inset = border(ts);
  if (p.x < inset || p.y < inset || p.x >= inset + w * ts || p.y >= inset + h * ts)
    return none;
  const [x, y] = [at % w, Math.floor(at / w)];
  const ox = p.x - (coord(x, ts, inset) + ts / 2);
  const oy = p.y - (coord(y, ts, inset) + ts / 2);
  const wide = Math.abs(ox) >= Math.abs(oy);
  const way = wide ? { x: Math.sign(ox), y: 0 } : { x: 0, y: Math.sign(oy) };
  const n = Math.round(Math.max(Math.abs(ox), Math.abs(oy)) / ts);
  // Pressed on the dragged cell, or on the one behind it.
  const [nx, ny] = [x + way.x, y + way.y];
  const ahead = nx >= 0 && ny >= 0 && nx < w && ny < h ? [ny * w + nx] : [];
  for (const from of [at, ...ahead]) {
    const line = runLine(running, rules, s.position, s.board, from, way, n);
    if (line.length > 0)
      return { at, from, onto: from + line.length * (way.y * w + way.x) };
  }
  return none;
}

/** `inner`'s input with a drag that runs `running`: a press the tap makes no
 * move with, on a cell a run starts from, is the drag's, and every other
 * press is `inner`'s. */
export function runInput<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  Ds extends { readonly tileSize: number },
  I extends {
    newUi(s: PositionState<P, B>): PositionUi;
    changedState?(ui: PositionUi, ...rest: never[]): void;
    interpretMove(
      s: PositionState<P, B>,
      ui: PositionUi,
      ds: Ds,
      p: Point,
      button: number,
    ): PositionMove<M> | UiUpdate | null;
  },
>(
  inner: I,
  running: RunningMove,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M, D>,
  /** Whether the tap makes a move with a press on the square at `at`. */
  taps: (s: PositionState<P, B>, at: Point, ui: PositionUi) => boolean,
): I {
  type State = PositionState<P, B>;
  const { runs, drag, behind } = running;
  /** Whether a run starts with a press on `at`. */
  const starts = (s: State, at: number): boolean =>
    rulesOf(s)
      .moves(s.position, runs)
      .some(
        (m) => m.move === runs && (cellOf(m, drag) === at || cellOf(m, behind) === at),
      );
  const aimed = (s: State, at: number, p: Point, ts: number): Run =>
    aimedRun(running, rulesOf(s), s, at, p, ts);
  const same = (a: Run, b: Run): boolean =>
    a.at === b.at && a.from === b.from && a.onto === b.onto;

  return {
    ...inner,
    newUi: (s: State): PositionUi => ({ ...inner.newUi(s), run: null }),
    /** A run held when the board changes under it, by an undo or a hint,
     * holds a square that may have changed, so it does not survive one. */
    changedState(ui: PositionUi, ...rest: never[]): void {
      ui.run = null;
      inner.changedState?.(ui, ...rest);
    },
    interpretMove(s: State, ui: PositionUi, ds: Ds, p: Point, rawButton: number) {
      const button = stripModifiers(rawButton);
      const ts = ds.tileSize;
      const { run } = ui;
      if (button === LEFT_BUTTON) {
        const inset = border(ts);
        const sq = { x: fromCoord(p.x, ts, inset), y: fromCoord(p.y, ts, inset) };
        const { w, h } = s.board;
        const on = sq.x >= 0 && sq.y >= 0 && sq.x < w && sq.y < h;
        const at = sq.y * w + sq.x;
        if (on && !taps(s, sq, ui) && starts(s, at)) {
          ui.run = { at, from: -1, onto: -1 };
          return UI_UPDATE;
        }
      }
      if (run === null || run === undefined)
        return inner.interpretMove(s, ui, ds, p, rawButton);
      if (button === LEFT_DRAG) {
        const now = aimed(s, run.at, p, ts);
        if (same(run, now)) return null;
        ui.run = now;
        return UI_UPDATE;
      }
      if (button === LEFT_RELEASE) {
        ui.run = null;
        if (run.from < 0) return UI_UPDATE;
        const { w } = s.board;
        const dx = (run.onto % w) - (run.from % w);
        const dy = Math.floor(run.onto / w) - Math.floor(run.from / w);
        const n = Math.abs(dx) + Math.abs(dy);
        const way = { x: Math.sign(dx), y: Math.sign(dy) };
        const line = runLine(
          running,
          rulesOf(s),
          s.position,
          s.board,
          run.from,
          way,
          n,
        );
        return line.length === 0 ? UI_UPDATE : asRun(line);
      }
      return inner.interpretMove(s, ui, ds, p, rawButton);
    },
  };
}
