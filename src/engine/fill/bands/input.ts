/**
 * The input of a board of rubber bands (`play.bands`). A click on a line paints
 * it in the color picked beneath the board, or takes that color off it. A drag
 * from a line says the lines it goes along are one band with it: each line it
 * is traced along, or where it is along none, the one it is let go on, takes
 * the color of the line it began on, its whole piece with it. The right button
 * starts a band, in a color no line has, or takes a line's paint off, and drags
 * as the left does.
 */

import { between, distance, passed } from "../../board/plane.ts";
import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { click, drag, type PointerAction } from "../../input/hint-gesture.ts";
import { stepToNearest } from "../../input/nearest-step.ts";
import {
  beginDrag,
  digitOf,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  liveDrag,
  moveDrag,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  buttonVerb,
  ERASE_KEYS,
  interpretTargetVerbs,
  pressTarget,
  type TargetGeometry,
  type TargetVerbs,
} from "../../input/target-verb.ts";
import type { LaidLines } from "../../solve/describe-runtime.ts";
import type { FillBoard } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillUi } from "../play.ts";
import {
  colorsOf,
  freeColor,
  JOINED,
  joinLines,
  linesOf,
  pairToJoin,
  spaceOfBands,
} from "./bands.ts";
import {
  type BandsLayout,
  bandsLayout,
  COLORS,
  endsOf,
  lineAt,
  shownPoint,
  swatchAt,
  tracedAt,
} from "./geometry.ts";
import { type BandsPress, bandsUi } from "./ui.ts";

interface Tiled {
  readonly tileSize: number;
}

/** The board's lines, and where they are drawn. */
interface Laid {
  readonly on: BandsLayout;
  readonly l: LaidLines;
  readonly ts: number;
}

const laidOn = (b: FillBoard, ds: Tiled): Laid => ({
  on: bandsLayout(b, ds.tileSize),
  l: linesOf(b.dealt),
  ts: ds.tileSize,
});

/** Where a press takes line `c` and no other, the places nearest where it shows
 * plainest first; that place alone where none does. */
function pressPoints({ on, l, ts }: Laid, w: number, c: number): Point[] {
  const shown = shownPoint(on, l, w, c);
  const [a, b] = endsOf(on, l, c);
  const places = Array.from({ length: 39 }, (_, k) => between(a, b, (k + 1) / 40)).sort(
    (p, q) => distance(p, shown) - distance(q, shown),
  );
  const own = [shown, ...places].filter((p) => lineAt(on, l, ts, p) === c);
  return own.length > 0 ? own : [shown];
}

const pressPoint = (laid: Laid, w: number, c: number): Point =>
  pressPoints(laid, w, c)[0];

const newPress = ({ l }: Laid, from: number): BandsPress => ({
  from,
  traced: [],
  passes: new Uint8Array(l.n),
  over: from,
});

/** Carries `press` on from `last` to `p`, by way of each point between. */
function carryOn({ on, l, ts }: Laid, press: BandsPress, last: Point, p: Point): void {
  for (const q of passed(last, p))
    for (const c of tracedAt(on, l, ts, q, press.passes))
      if (c !== press.from) press.traced.push(c);
  press.over = lineAt(on, l, ts, p);
}

/** The lines a press let go now joins to its own. */
const joinedBy = ({ from, traced, over }: BandsPress): readonly number[] =>
  traced.length > 0 ? traced : over >= 0 && over !== from ? [over] : [];

/** The board's colors were the drag let go now, or `null` where it joins
 * nothing. The picture of a drag and its release are both this. */
export function dragColors(b: FillBoard, ui: FillUi): Uint8Array | null {
  const held = liveDrag(bandsUi.of(ui).drag);
  if (held === null) return null;
  const lines = joinedBy(held.of);
  if (lines.length === 0) return null;
  const sp = spaceOfBands(b);
  const colors = colorsOf(b).slice();
  for (const c of lines) joinLines(sp, colors, held.of.from, c);
  return colors;
}

/** The edit that paints `b` as `colors` has it, `null` where it is so. */
function repaint(b: FillBoard, colors: Uint8Array): Edit | null {
  const was = colorsOf(b);
  const paint = [...colors.keys()].flatMap((c) =>
    was[c] === colors[c] ? [] : [c, colors[c]],
  );
  return paint.length === 0 ? null : { paint };
}

function geometryOf<D extends Tiled>(): TargetGeometry<FillBoard, FillUi, D, Point> {
  return {
    noun: "line",
    pointerTarget(b, ds, p) {
      const { on, l, ts } = laidOn(b, ds);
      const c = lineAt(on, l, ts, p);
      return c < 0 ? null : { x: c, y: 0 };
    },
    pointAt: (b, ds, { x: c }) => pressPoint(laidOn(b, ds), b.w, c),
    cursorTarget: (b, { cursor }) =>
      cursor.x < linesOf(b.dealt).n ? { x: cursor.x, y: 0 } : null,
    parkCursor({ cursor }, { x }) {
      cursor.x = x;
      cursor.y = 0;
    },
    moveCursor(b, { cursor }, button) {
      const { on, l } = laidOn(b, { tileSize: 100 });
      return stepToNearest(
        l.a.map((_, c) => shownPoint(on, l, b.w, c)),
        cursor,
        button,
      );
    },
  };
}

const verbsOf = <D extends Tiled>(): TargetVerbs<
  FillBoard,
  FillUi,
  D,
  Point,
  Edit
> => ({
  geometry: geometryOf<D>(),
  primary: {
    does: "paint it in the color picked beneath the board, or clear it if it has that color",
    apply(b, { x: c }, ui) {
      const { color } = bandsUi.of(ui);
      return { paint: [c, colorsOf(b)[c] === color ? 0 : color] };
    },
  },
  // Starts a band without a look at the colors beneath.
  secondary: {
    does: "paint it in a color no line has, or clear it if it is painted",
    apply(b, { x: c }, ui) {
      const colors = colorsOf(b);
      if (colors[c] !== 0) return { paint: [c, 0] };
      const color = Math.min(freeColor(colors), COLORS);
      bandsUi.of(ui).color = color;
      return { paint: [c, color] };
    },
  },
  keyOnly: [
    {
      does: "clear it",
      keys: ERASE_KEYS,
      apply: (b, { x: c }) => (colorsOf(b)[c] === 0 ? null : { paint: [c, 0] }),
      pointer: { kind: "cycle", button: "secondary" },
    },
  ],
  drags:
    "Drag from one line to another, or along several, to paint them as one band: " +
    "they take the first line's color, or a new one where none of them has any.",
});

/** The color a key picks: 1 to 9, then A, B and C; 0 for none. */
function colorKey(button: number): number {
  const digit = digitOf(button);
  if (digit !== null) return digit;
  const at = "ABC".indexOf(String.fromCharCode(button).toUpperCase());
  return at < 0 ? 0 : 10 + at;
}

export interface BandsInput<D> {
  readonly targetVerbs: TargetVerbs<FillBoard, FillUi, D, Point, Edit>;
  interpretMove(
    board: FillBoard,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The drag, or the clicks, that make a hint's step. */
  gesture(board: FillBoard, ui: FillUi, ds: D, move: Edit): PointerAction[];
}

/** The press on line `from` a pointer makes going `way`. */
function pressed(laid: Laid, from: number, way: readonly Point[]): BandsPress {
  const press = newPress(laid, from);
  for (const [k, p] of way.entries()) carryOn(laid, press, way[Math.max(0, k - 1)], p);
  return press;
}

/** The drag that makes the lines of pair `e` one band and paints no other: along
 * the two round the peg they share, or straight across, from where each shows
 * plainest or the nearest place that takes no third line in. */
function joining(b: FillBoard, ds: Tiled, e: number): PointerAction[] {
  const laid = laidOn(b, ds);
  const sp = spaceOfBands(b);
  const [c, d] = pairToJoin(sp, colorsOf(b), e);
  const peg = laid.on.peg(sp.edgeFaces[e][0]);
  const [froms, tos] = [c, d].map((x) => pressPoints(laid, b.w, x));
  // The nearest places first, whichever line they are on.
  for (let far = 0; far < froms.length + tos.length - 1; far++)
    for (let i = Math.max(0, far - tos.length + 1); i <= far && i < froms.length; i++) {
      const [from, to] = [froms[i], tos[far - i]];
      for (const through of [[peg], []]) {
        const lines = joinedBy(pressed(laid, c, [from, ...through, to]));
        if (lines.length === 1 && lines[0] === d) return [drag(from, to, { through })];
      }
    }
  // Two clicks do it where neither is painted, or the second alone.
  const color = colorsOf(b)[c] || freeColor(colorsOf(b));
  const { x, y, w, h } = laid.on.swatch(color);
  return [
    click({ x: x + w / 2, y: y + h / 2 }),
    ...[c, d]
      .filter((x) => colorsOf(b)[x] !== color)
      .map((x) => click(pressPoint(laid, b.w, x))),
  ];
}

type Verbs<D> = TargetVerbs<FillBoard, FillUi, D, Point, Edit>;

/** A press on the board or on a color beneath it. */
function pressDown<D extends Tiled>(
  verbs: Verbs<D>,
  b: FillBoard,
  ui: FillUi,
  ds: D,
  { p, button }: { readonly p: Point; readonly button: number },
): UiUpdate | null {
  const laid = laidOn(b, ds);
  const { on, l, ts } = laid;
  const slot = bandsUi.of(ui);
  const color = swatchAt(on, p);
  if (color > 0) {
    slot.color = color;
    return UI_UPDATE;
  }
  const from = lineAt(on, l, ts, p);
  if (from < 0) return null;
  slot.drag = beginDrag(newPress(laid, from), p, button);
  pressTarget(verbs, ui, { x: from, y: 0 });
  return UI_UPDATE;
}

/** The drag let go: what it joins, or on the line it began on, its button's
 * click. */
function letGo<D extends Tiled>(
  verbs: Verbs<D>,
  b: FillBoard,
  ui: FillUi,
): Edit | UiUpdate {
  const slot = bandsUi.of(ui);
  const held = liveDrag(slot.drag);
  const colors = dragColors(b, ui);
  slot.drag = null;
  if (held === null) return UI_UPDATE;
  const { from, over } = held.of;
  if (colors !== null) {
    slot.color = Math.min(colors[from], COLORS);
    return repaint(b, colors) ?? UI_UPDATE;
  }
  if (over !== from) return UI_UPDATE;
  return buttonVerb(verbs, held.button)?.apply(b, { x: from, y: 0 }, ui) ?? UI_UPDATE;
}

/** Color `color` picked, `null` where it is already. */
function pick(ui: FillUi, color: number): UiUpdate | null {
  const slot = bandsUi.of(ui);
  if (slot.color === color) return null;
  slot.color = color;
  return UI_UPDATE;
}

export function bandsInput<D extends Tiled>(): BandsInput<D> {
  const targetVerbs = verbsOf<D>();
  return {
    targetVerbs,
    interpretMove(b, ui, ds, p, raw) {
      const button = stripModifiers(raw);
      if (isMouseDown(button)) return pressDown(targetVerbs, b, ui, ds, { p, button });
      if (isMouseDrag(button) || isMouseRelease(button)) {
        const held = liveDrag(bandsUi.of(ui).drag);
        if (held === null) return null;
        const last = { x: held.ex, y: held.ey };
        if (moveDrag(held, p.x, p.y)) carryOn(laidOn(b, ds), held.of, last, p);
        return isMouseRelease(button) ? letGo(targetVerbs, b, ui) : UI_UPDATE;
      }
      const color = colorKey(button);
      return color > 0
        ? pick(ui, color)
        : interpretTargetVerbs(targetVerbs, b, ui, ds, p, raw);
    },
    gesture(b, _ui, ds, move) {
      const set = move.set ?? [];
      const out: PointerAction[] = [];
      for (let i = 0; i < set.length; i += 2)
        if (set[i + 1] === JOINED) out.push(...joining(b, ds, set[i]));
      return out;
    },
  };
}

/** The color picked for a fresh board. */
export const firstColor = (b: FillBoard): number =>
  Math.min(freeColor(colorsOf(b)), COLORS);
