/**
 * A board of tubes that hang: strings of beads, each tied at the top to a
 * square of its color, or to a plain one, its other end free. A run is a bead
 * and every bead under it, so it moves as it hangs, whole, over the board; and
 * where it finishes its string, that string is then taken up into its square, its
 * beads one after another, and the square goes last.
 */

import { COL_BACKGROUND, COL_CURSOR } from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";
import { drawRectCorners } from "../render/draw.ts";
import { easeOut, uneased } from "../render/easing.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawPiece } from "../render/piece.ts";
import { drawSymbol } from "../render/symbols.ts";
import { WIN_NONE, winSlot } from "../render/win-wave.ts";
import {
  COL_BALL,
  COL_INSIDE,
  COL_SYMBOL,
  COL_WALL,
  drawBall,
  type InFlight,
  ringRows,
  type TubeLook,
} from "./tubes-balls.ts";
import {
  beadsOn,
  slotRect,
  stringDrop,
  type TubeBoard,
  tubeAt,
} from "./tubes-layout.ts";

/** In seconds: how long a run is on its way; and where it finished its string,
 * how long the full string is then seen, and how long its square takes to
 * gather each bead, and then to go. */
export const STRING_SECONDS = { moved: 0.2, full: 0.12, gathered: 0.11 } as const;

/** How long a move of a run takes to show on strings of `h` beads. */
export const strungSeconds = (h: number, done: boolean): number => {
  const { moved, full, gathered } = STRING_SECONDS;
  return done ? moved + full + (h + 1) * gathered : moved;
};

/** How many beads hang from row `from` of string `t` down. */
export const stringRun = (
  values: ArrayLike<number>,
  b: TubeBoard,
  t: number,
  from: number,
): number => Math.max(0, beadsOn(values, b, t) - from);

export function drawString(
  dr: GameDrawing,
  b: TubeBoard,
  ts: number,
  t: number,
  l: TubeLook,
): void {
  const { region, inside } = tubeAt(b, ts, t);
  dr.clip(region);
  dr.drawRect(region, COL_BACKGROUND);

  // A lane behind the string, as long as what it holds, and the string. The
  // win's highlight travels the whole board, so it lights the lanes of the
  // strings that are gone as it passes.
  const h = Math.max(0, inside.h - l.takenUp * ts);
  const lane = { ...inside, h };
  if (l.own !== null || l.tone !== WIN_NONE)
    dr.drawRect(lane, l.tone === WIN_NONE ? COL_INSIDE : winSlot(l.tone));
  if (l.own !== null) drawHung(dr, ts, lane, l.own, l);
  dr.unclip();
  dr.drawUpdate(region);
}

/** A string still there, down the lane `inside`, tied to a square of the color
 * `own`, and what it holds. */
function drawHung(
  dr: GameDrawing,
  ts: number,
  inside: Rect,
  own: number,
  l: TubeLook,
): void {
  const thick = Math.max(2, 2 * Math.round(ts / 24));
  const middle = inside.x + ts / 2;
  // The square goes once the whole string is up in it.
  const size = Math.min(1, 1 + l.balls.length - l.takenUp);
  const down = inside.h + (size * ts) / 2;
  dr.drawRect(
    { x: middle - thick / 2, y: inside.y - ts / 2, w: thick, h: down },
    COL_WALL,
  );

  const tie = { x: inside.x, y: inside.y - ts, w: ts, h: ts };
  if (own === 0) drawPiece(dr, tie, "square", COL_WALL, 0.5);
  else {
    drawPiece(dr, tie, "square", COL_BALL + own - 1, size);
    const at = { x: middle, y: tie.y + ts / 2 };
    drawSymbol(dr, own - 1, at, ts * 0.22 * size, COL_SYMBOL + own - 1);
  }

  const held = (y: number) => l.lifted !== null && y >= l.lifted.from;
  // Where row y's bead is drawn, down its string when it is picked up, and so
  // where a mark on it goes with it.
  const slot = (y: number): Rect => ({
    x: inside.x,
    y: inside.y + y * ts + (held(y) ? stringDrop(ts) : 0),
    w: ts,
    h: ts,
  });
  l.balls.forEach((v, y) => {
    if (v !== 0) drawBall(dr, slot(y), v, held(y));
  });
  for (const y of l.striped) dr.drawHatch(slot(y), hatchPeriod(ts));
  ringRows(dr, ts, l.ringed, slot);
  if (l.at >= 0) {
    const { x, y } = slot(l.at);
    const half = Math.floor(ts / 2);
    drawRectCorners(dr, x + half, y + half, half - 1, COL_CURSOR, Math.max(2, ts >> 4));
  }
}

/** One move of a run: the string and row it left, the one it came to, its
 * beads from the top, and whether that finished the string, which then left the
 * board with its beads. */
interface Strung {
  readonly from: number;
  readonly to: number;
  readonly beads: readonly number[];
  readonly done: boolean;
  /** Whether `now` is the board before it, an undo's. */
  readonly back: boolean;
}

/** The color each string is tied to, 0 for none. */
type Ties = readonly number[];

/** The slots of string `t`, from the top. */
const stringOf = (values: ArrayLike<number>, b: TubeBoard, t: number): number[] =>
  Array.from({ length: beadsOn(values, b, t) }, (_, y) => values[y * b.w + t]);

/** The move of a run that made `now` of `was`, played forward. One that finished
 * a string is to a string tied to its color, by `own`, which the beads alone do
 * not say: both strings are empty after it, and where all the color's beads came
 * at once its own was empty before it too. */
function runForward(
  was: ArrayLike<number>,
  now: ArrayLike<number>,
  b: TubeBoard,
  own: Ties,
): Omit<Strung, "back"> | null {
  const changed = Array.from({ length: b.w }, (_, t) => t).filter(
    (t) => String(stringOf(was, b, t)) !== String(stringOf(now, b, t)),
  );
  if (changed.length === 1) changed.push(own.indexOf(was[changed[0]]));
  if (changed.length !== 2 || changed.includes(-1)) return null;
  for (const [from, to] of [changed, [...changed].reverse()]) {
    const left = stringOf(now, b, from);
    const beads = stringOf(was, b, from).slice(left.length);
    if (
      beads.length === 0 ||
      String(left) !== String(stringOf(was, b, from).slice(0, left.length))
    )
      continue;
    const landed = [...stringOf(was, b, to), ...beads];
    const after = stringOf(now, b, to);
    const whole = landed.length === b.h && landed.every((v) => v === landed[0]);
    const done = whole && own[to] === landed[0];
    if (done || String(after) === String(landed))
      return {
        from: left.length * b.w + from,
        to: (landed.length - beads.length) * b.w + to,
        beads,
        done,
      };
  }
  return null;
}

/** The one move of a run between two boards, or `null` where none made it: a
 * Solve's line. */
export function strungBetween(
  was: ArrayLike<number>,
  now: ArrayLike<number>,
  b: TubeBoard,
  own: Ties,
): Strung | null {
  const made = runForward(was, now, b, own);
  if (made !== null) return { ...made, back: false };
  const undone = runForward(now, was, b, own);
  return undone === null ? null : { ...undone, back: true };
}

/** The beads of string `t`, full of `color`, with `up` slots of them gathered:
 * each that much higher, and shrinking as it goes into the square the string is
 * tied to. */
const gathering = (
  b: TubeBoard,
  ts: number,
  t: number,
  color: number,
  up: number,
): InFlight["flight"] =>
  Array.from({ length: b.h }, (_, y) => y - up).flatMap((y) => {
    if (y <= -1) return [];
    const { x, y: top } = slotRect(b, ts, t);
    return [{ color, at: { x, y: top + y * ts }, grown: Math.min(1, 1 + y) }];
  });

/** What is out of its slot `animTime` into the move from `was` to `now`: the
 * run on its way, straight from its slot, or from under the pointer that let go
 * of it there (`dropped`), to where it hangs; then, where it finished its
 * string, that string as it is taken up. An undo's is the same, played back. */
export function strungFlight(
  b: TubeBoard,
  ts: number,
  was: ArrayLike<number>,
  now: ArrayLike<number>,
  { own, dropped }: { readonly own: Ties; readonly dropped: Point | null },
  animTime: number,
): InFlight | null {
  const strung = strungBetween(was, now, b, own);
  if (strung === null) return null;
  const { from, to, beads, done, back } = strung;
  const { moved, full, gathered } = STRING_SECONDS;
  const whole = strungSeconds(b.h, done);
  // The parts of a finishing move play on the plain clock, the run's eased as it
  // is alone.
  const clock = done ? uneased(animTime / whole) * whole : animTime;
  const time = back ? whole - clock : clock;
  const shown = Array.from(back ? now : was);
  beads.forEach((_, k) => {
    shown[from + k * b.w] = 0;
  });
  const way = Math.min(1, Math.max(0, time / moved));
  const away = done && !back ? easeOut(way) : way;
  if (done && way === 1) {
    const t = to % b.w;
    for (let y = 0; y < b.h; y++) shown[y * b.w + t] = 0;
    const slots = Math.max(0, time - moved - full) / gathered;
    const [color] = beads;
    return {
      shown,
      flight: gathering(b, ts, t, color, slots),
      takenUp: { t, color, slots },
    };
  }
  const half = Math.floor(ts / 2);
  const a =
    dropped === null || back
      ? slotRect(b, ts, from)
      : { x: dropped.x - half, y: dropped.y - half };
  const z = slotRect(b, ts, to);
  const x = a.x + (z.x - a.x) * away;
  const y = a.y + (z.y - a.y) * away;
  return {
    shown,
    flight: beads.map((color, k) => ({ color, at: { x, y: y + k * ts } })),
  };
}
