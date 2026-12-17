/**
 * A board of buttons' input, built from its description's `play:`: the
 * verbs each button and key applies, the drag, the Shift/Ctrl-arrow stroke
 * and the link gesture. Every move is an `Edit`, so no game writes its own
 * input. A board of numbers' is `numbers.ts`.
 */

import { UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import { isDigit } from "../../game-id/decimal.ts";
import {
  cursorDelta,
  endDrag,
  type GridDrag,
  isCursorMove,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  MOD_CTRL,
  MOD_SHFT,
  moveCursor,
  moveDrag,
  newDrag,
  numpadDirection,
  RIGHT_BUTTON,
  startDrag,
  stripModifiers,
} from "../../input/pointer.ts";
import {
  buttonVerb,
  digitKey,
  ERASE_KEYS,
  hexGrid,
  interpretTargetVerbs,
  type KeyOnlyVerb,
  letterKey,
  pressTarget,
  rulingOut,
  type Sweep,
  squareGrid,
  symbolKey,
  type TargetGeometry,
  type TargetVerbs,
  type VerbKey,
} from "../../input/target-verb.ts";
import { PAINTERS } from "../../render/pieces/index.ts";
import {
  type ClueList,
  clueAt,
  hexShift,
  inHexagon,
} from "../../solve/describe-runtime.ts";
import { type AimInput, aimDragSays, aimInput, aimRules } from "../aim-drag.ts";
import type { Clues, FillBoard, FillModule } from "../board.ts";
import { CLAIM_DRAG_SAYS, type ClaimInput, claimInput } from "../claim-drag.ts";
import { type Click, clickOf } from "../click.ts";
import {
  edgeGeometry,
  edgeReach,
  squareAtPoint,
  squaresAndEdges,
  squaresOfEdge,
} from "../edge-target.ts";
import { applyEdit, type Edit } from "../edit.ts";
import { aimedKind } from "../game-id.ts";
import { holdsLine } from "../line-room.ts";
import { pickArm } from "../picks.ts";
import { type FillPlay, type FillUi, newFillUi, putOutSpot } from "../play.ts";
import { CHECK_SAYS, probeInput } from "../probe-input.ts";
import { SQUARE_DRAG_SAYS, type SquareDragInput, squareDrag } from "../square-drag.ts";
import { type TieInput, tieInput } from "../tie.ts";
import { cluesOf, dragLink, joining, linkable, linkEdit } from "./links.ts";
import { clicking, elementAt, markedAt, setting, taken } from "./verbs.ts";

/** Whether the painter named `paint` draws one of a pair of alike pieces. */
const paired = (paint: string): boolean =>
  paint in PAINTERS && PAINTERS[paint as keyof typeof PAINTERS].pair !== undefined;

/** The line the painter named `paint` runs along, where it draws a line
 * through its cell. */
const axisOf = (paint: string): "row" | "column" | null =>
  paint in PAINTERS ? (PAINTERS[paint as keyof typeof PAINTERS].axis ?? null) : null;

/** A board played with the two buttons, each placing a value. */
export type ButtonPlay = FillPlay &
  Required<Pick<FillPlay, "values" | "primary" | "secondary">>;

/** `play` as a board of buttons: the schema gives one all three fields,
 * and a board of numbers (`FillPlay.numbers`) none. */
export function buttonsOf(play: FillPlay): ButtonPlay {
  const { values, primary, secondary } = play;
  if (values === undefined || primary === undefined || secondary === undefined)
    throw new Error("play: a board of numbers has no buttons");
  return { ...play, values, primary, secondary };
}

/** An edge sweep's reach (`edges`) on a board whose squares are targets too:
 * a square taken near its middle, where `geometry` aims a press at it. */
function squareSweepReach<C extends Clues<C>, D extends Tiled>(
  edges: Required<Pick<Sweep<FillBoard<C>, D, Point>, "within" | "middle">>,
  geometry: TargetGeometry<FillBoard<C>, FillUi, D, Point>,
): Required<Pick<Sweep<FillBoard<C>, D, Point>, "within" | "middle">> {
  return {
    within: (ds, b, t) =>
      squareAtPoint(b.w, t) < 0 ? edges.within(ds, b, t) : ds.tileSize * 0.3,
    middle: (ds, b, t) =>
      squareAtPoint(b.w, t) < 0
        ? edges.middle(ds, b, t)
        : geometry.pointAt(b, ds, t, newFillUi()),
  };
}

/** The values that are lines through their cell, by the line they run
 * along, or `null` where the values are not both lines. */
function axesOf(play: ButtonPlay): { row: number; column: number } | null {
  const by = new Map(
    Object.entries(play.values).map(([v, { paint }]) => [axisOf(paint), Number(v)]),
  );
  const row = by.get("row");
  const column = by.get("column");
  return row === undefined || column === undefined ? null : { row, column };
}

/** The Controls paragraph's sentence about the drag, for a game whose
 * values are lines (`lines`) or not. */
/** The line a modified arrow draws where the values are lines: Ctrl the one
 * along the way the cursor moves, Shift the one across it; both empty the
 * cells. */
function strokeLine(
  axes: { row: number; column: number },
  raw: number,
  delta: ReturnType<typeof cursorDelta>,
): number {
  const both = MOD_SHFT | MOD_CTRL;
  if ((raw & both) === both) return 0;
  const across = delta !== null && delta.dy === 0;
  return (raw & MOD_CTRL ? across : !across) ? axes.row : axes.column;
}

function dragWords(play: FillPlay, noun: string, lines: boolean): string {
  const along = play.straight === true ? " along a row or column" : "";
  if (lines)
    return (
      `Drag${along} to draw a line that way through each ${noun} you pass ` +
      `over; a drag that starts on a line already running that way clears ` +
      `them instead.`
    );
  const words =
    `drag${along} to do the same to every ${noun} you pass over that looked ` +
    `the same as the first.`;
  return play.sweepWith === undefined
    ? `Keep the button down and ${words}`
    : `Keep the right button down and ${words} A left drag acts only where it began.`;
}

const KEY_L = [..."Ll"].map((ch) => ch.charCodeAt(0));

/** What an arm of the input answers where the button is not its own, so the
 * next arm takes it: `null` is an answer, "nothing happened". */
const PASS = "pass";
type Arm = Edit | UiUpdate | null | typeof PASS;

/** What a fill game's input reads of its draw state. */
export interface Tiled {
  readonly tileSize: number;
}

/** A fill game's input: its verbs, `interpretMove`, and the edit a live drag
 * would make, which the renderer previews. */
export interface FillInput<C, D> {
  readonly targetVerbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>;
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  /** The edit releasing the live drag where it is now would make, `null`
   * where it would make none. */
  pendingEdit(board: FillBoard<C>, ui: FillUi): Edit | null;
  /** The board as the live drag would leave it, for the renderer. */
  previewed(board: FillBoard<C>, ui: FillUi): FillBoard<C>;
  /** On a board whose parts are claimed by a drag (`FillPlay.claims`), its
   * drag, `null` on any other. */
  readonly claim: ClaimInput<C, D> | null;
  /** On a board whose arrows aim at clues at centers, their drag, `null` on
   * any other. */
  readonly aim: AimInput<C, D> | null;
  /** On a board whose sides take a note (`FillPlay.tie`), its input, `null`
   * on any other. */
  readonly tie: TieInput<C, D> | null;
  /** The link edit joining cell `c` to the clue `q`'s cell, or parting them:
   * what a link drag between them makes. */
  linkEdit(board: FillBoard<C>, c: number, q: number): Edit;
}

/** The verbs no button applies: each value's by its own key, and emptying,
 * each made by `setting`. */
export function valueVerbs<S, T, M>(
  play: ButtonPlay,
  click: Click,
  setting: (to: (v: number) => number) => (s: S, t: T) => M | null,
  /** The value a press opens a square to, on a board opened a square at a
   * time: one click makes it, with nothing to go round. */
  opens?: number,
): KeyOnlyVerb<S, FillUi, T, M>[] {
  const keyOf = (k: string): VerbKey =>
    isDigit(k) ? digitKey(Number(k)) : /[A-Z]/.test(k) ? letterKey(k) : symbolKey(k);
  return [
    ...Object.entries(play.values).map(([k, pv]) => {
      const value = Number(k);
      return {
        does: pv.does,
        keys: (typeof pv.key === "string" ? [pv.key] : pv.key).map(keyOf),
        apply: setting(() => value),
        pointer:
          value === opens
            ? { kind: "repeat" as const, button: "primary" as const, times: 1 }
            : { kind: "cycle" as const, button: click.buttonOf(value) },
      };
    }),
    {
      does: "empty it",
      keys:
        play.erase === undefined ? ERASE_KEYS : [letterKey(play.erase), ...ERASE_KEYS],
      apply: setting(() => 0),
      // The button that opens squares empties none.
      pointer: {
        kind: "cycle" as const,
        button: opens === undefined ? ("primary" as const) : ("secondary" as const),
      },
    },
  ];
}

/** Where a board of buttons is pressed: its squares, its hexagon's cells, or
 * on an answer on the edges its edges and squares. */
type Geometry<C, D> = TargetGeometry<FillBoard<C>, FillUi, D, Point>;

/** What a board of buttons' verbs are built from. */
export interface VerbBase<C extends Clues<C>, D extends Tiled> {
  readonly module: FillModule<C>;
  readonly play: ButtonPlay;
  readonly origin: (tileSize: number, board: FillBoard<C>) => number;
  readonly geometry: Geometry<C, D>;
  readonly axes: { row: number; column: number } | null;
  /** On an answer on the edges, a target is an edge's half-grid point
   * (`edge-target.ts`), and a drag is the engine's sweep along the edges. */
  readonly onEdges: boolean;
  /** Where the player marks squares beside the edges, a square is a target
   * too. */
  readonly squares: ButtonPlay["squares"];
  readonly opens?: number;
}

/** What a board of buttons' input reads as it takes a press or a key. */
interface ButtonsCx<C extends Clues<C>, D extends Tiled> extends VerbBase<C, D> {
  /** A board whose rows are drawn sheared is pointed at and walked as one. */
  readonly sheared: boolean;
  readonly targetVerbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>;
  readonly claim: ClaimInput<C, D> | null;
  readonly aim: AimInput<C, D> | null;
  readonly probing: ReturnType<typeof probeInput<C, D>>;
  readonly tie: TieInput<C, D> | null;
  readonly marking: SquareDragInput<C, D> | null;
}

/**
 * The input `play` declares, on a board drawn `origin(tileSize, board)`
 * pixels in from the top and left of the canvas.
 */
export function fillInput<C extends Clues<C>, D extends Tiled>(
  module: FillModule<C>,
  buttons: FillPlay,
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number = () => 0,
): FillInput<C, D> {
  const cx = buttonsCx<C, D>(module, buttons, origin, gap);
  return {
    targetVerbs: cx.targetVerbs,
    pendingEdit: (b, ui) => pendingEdit(cx, b, ui),
    linkEdit: (b, c, q) => linkEdit(cx.play.primary, b, c, q),
    claim: cx.claim,
    aim: cx.aim,
    tie: cx.tie,
    previewed: (b, ui) => previewedOf(cx, b, ui),
    interpretMove: (b, ui, ds, p, raw) => interpreted(cx, b, ui, ds, p, raw),
  };
}

/** The context of a board of buttons' input. */
function buttonsCx<C extends Clues<C>, D extends Tiled>(
  module: FillModule<C>,
  buttons: FillPlay,
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number,
): ButtonsCx<C, D> {
  const play = buttonsOf(buttons);
  const axes = axesOf(play);
  if (axes !== null && play.straight !== true)
    throw new Error("play: a game whose values are lines drags straight");
  const onEdges = module.answerSort === "edge";
  // A mark naming a clue at a center is an arrow, which a drag aims.
  const aimed = onEdges ? aimedKind(module) : null;
  const mirrored = play.links?.mirrored === true;
  const squares = onEdges ? play.squares : undefined;
  const squared =
    squares === undefined ? null : squaresAndEdges<FillBoard<C>, D>(origin);
  const sheared = module.deal?.outline?.shape === "sheared";
  const base: VerbBase<C, D> = {
    module,
    play,
    origin,
    geometry: boardGeometry<C, D>(play, { onEdges, squared, sheared }, origin, gap),
    axes,
    onEdges,
    squares,
    opens: module.probed?.opens,
  };
  const targetVerbs = buttonTargetVerbs(base, aimed, mirrored);
  return {
    ...base,
    sheared,
    targetVerbs,
    claim:
      onEdges && play.claims !== undefined
        ? claimInput<C, D>(module, play, targetVerbs, origin)
        : null,
    aim:
      aimed === null
        ? null
        : aimInput<C, D>(
            module,
            aimRules(module, aimed, mirrored),
            mirrored,
            targetVerbs,
            origin,
          ),
    probing: probeInput<C, D>(module, origin, gap),
    tie: play.tie === undefined ? null : tieInput<C, D>(module, origin),
    marking:
      squared === null
        ? null
        : squareDrag<C, D>(module, play, targetVerbs, squared.secondaryAim, origin),
  };
}

/** Where a board of buttons is pressed: on the edges, its edges (and its
 * squares where they are marked); else its squares, or a sheared board's
 * hexagon. */
function boardGeometry<C extends Clues<C>, D extends Tiled>(
  play: ButtonPlay,
  shape: {
    readonly onEdges: boolean;
    readonly squared: ReturnType<typeof squaresAndEdges<FillBoard<C>, D>> | null;
    readonly sheared: boolean;
  },
  origin: (tileSize: number, board: FillBoard<C>) => number,
  gap: (tileSize: number) => number,
): Geometry<C, D> {
  if (shape.onEdges) return shape.squared ?? edgeGeometry<FillBoard<C>, D>(origin);
  return !shape.sheared
    ? squareGrid<FillBoard<C>, D>({
        size: (b) => b,
        border: origin,
        gap,
        ...(play.wrap === true ? { wrap: true } : {}),
      })
    : hexGrid<FillBoard<C>, D>({
        size: (b) => b,
        border: origin,
        shift: (y, ts, b) => hexShift(y, b.h, ts),
        onBoard: (b, x, y) => inHexagon(b.w, b.h, x, y),
      });
}

/** The verbs of a board of buttons: each button's, the keys', and its drag. */
function buttonTargetVerbs<C extends Clues<C>, D extends Tiled>(
  base: VerbBase<C, D>,
  aimed: ReturnType<typeof aimedKind>,
  mirrored: boolean,
): TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit> {
  const { play } = base;
  const click = clickOf(play);
  const keyOnly = valueVerbs<FillBoard<C>, Point, Edit>(
    play,
    click,
    (to) => setting(base, to),
    base.opens,
  );
  return {
    geometry: base.geometry,
    primary: clicking(base, click, "primary"),
    // One of a pair of alike pieces (Unruly's block and disc), of two lines
    // (Sticks'), or of two values the player may give either button, is
    // placed as the other is, and rules nothing out.
    secondary:
      paired(play.values[play.secondary].paint) ||
      base.axes !== null ||
      play.buttonOrder !== undefined
        ? clicking(base, click, "secondary")
        : rulingOut(clicking(base, click, "secondary")),
    keyOnly,
    ...dragVerbs(base, aimed, mirrored),
  };
}

/** What a drag on a board of buttons does: a claim, an aim, the sweep along
 * the edges, or the words of a drag over squares. */
function dragVerbs<C extends Clues<C>, D extends Tiled>(
  base: VerbBase<C, D>,
  aimed: ReturnType<typeof aimedKind>,
  mirrored: boolean,
): Pick<TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>, "drags" | "sweep"> {
  const { module, play, onEdges, squares, origin, geometry } = base;
  // A drag that claims a part is the board's own arm, beside the verbs'
  // clicks; it is no sweep.
  if (onEdges && play.claims !== undefined) return { drags: CLAIM_DRAG_SAYS };
  if (!onEdges)
    return {
      drags: [
        dragWords(play, geometry.noun, base.axes !== null),
        ...(play.check !== undefined ? [CHECK_SAYS] : []),
      ].join(" "),
    };
  return {
    sweep: {
      // Where squares are marked, the sweep draws lines, edge to edge; the
      // squares' drag is `square-drag.ts`'s.
      ...(squares === undefined
        ? {}
        : {
            buttons: ["primary"] as const,
            // From an edge beside a square holding a line, as the drag that
            // opens there, to edges.
            reaches: (b: FillBoard<C>, first: Point, next: Point) =>
              markedAt(squares, b, next) < 0 &&
              squaresOfEdge(first).some(({ x, y }) => {
                const c = y * b.w + x;
                return b.squares?.[c] === play.primary || holdsLine(module, b, c);
              }),
            says: SQUARE_DRAG_SAYS,
          }),
      // A sweep from an edge beside no value held alone takes none that is
      // beside one, which would empty it.
      holds: (b: FillBoard<C>, t: Point) => {
        const s = markedAt(squares, b, t);
        if (s >= 0) return `square ${b.squares?.[s]}`;
        const e = elementAt(base, b, t);
        return `${b.values[e]}${taken(base, b, e) ? "taken" : ""}`;
      },
      ...(play.sweepWith === undefined ? {} : { buttons: [play.sweepWith] }),
      ...(squares === undefined
        ? edgeReach<FillBoard<C>, D>(origin)
        : squareSweepReach(edgeReach<FillBoard<C>, D>(origin), geometry)),
    },
    ...(aimed === null ? {} : { drags: aimDragSays(aimed, mirrored) }),
  };
}

/** The edit releasing the live drag where it is now would make. */
function pendingEdit<C extends Clues<C>, D extends Tiled>(
  cx: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
): Edit | null {
  const { claim, aim, marking, opens, axes } = cx;
  if (claim !== null) return claim.pending(b, ui);
  if (aim !== null) return aim.pending(b, ui);
  if (marking !== null) return marking.pending(b, ui);
  const drag = ui.drag;
  if (drag === undefined || !drag.live || !ui.dragOk || ui.dragButton < 0) return null;
  const link = dragLink(cx.play, b, ui, drag);
  if (link !== null) return link;
  const { sx, sy, ex, ey } = drag;
  if (opens !== undefined && ui.dragButton === LEFT_BUTTON)
    return openEdit(cx.targetVerbs, b, ui, drag, opens);
  if (axes !== null && (sx !== ex || sy !== ey)) return alongEdit(b, drag, axes);
  return sweptEdit(cx, b, ui, drag);
}

/** A left drag where squares are opened: the square opened where the button
 * is let go. A drag from an empty square opens no square around an opened
 * one, nor does a drag from an opened one open an empty square. */
function openEdit<C, D>(
  targetVerbs: TargetVerbs<FillBoard<C>, FillUi, D, Point, Edit>,
  b: FillBoard<C>,
  ui: FillUi,
  drag: GridDrag,
  opens: number,
): Edit | null {
  const { sx, sy, ex, ey } = drag;
  const opened = (x: number, y: number) => b.values[y * b.w + x] === opens;
  if (opened(sx, sy) !== opened(ex, ey)) return null;
  const got = buttonVerb(targetVerbs, ui.dragButton)?.apply(b, { x: ex, y: ey }, ui);
  return got === undefined || got === UI_UPDATE ? null : got;
}

/** A press or drag of a button whose verb places values. */
function sweptEdit<C extends Clues<C>, D extends Tiled>(
  { targetVerbs, play }: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  drag: GridDrag,
): Edit | null {
  const { sx, sy } = drag;
  // The press is its button's verb where it began, and a drag gives every
  // cell it passes that held what the first held what the first became.
  const first = sy * b.w + sx;
  const made = buttonVerb(targetVerbs, ui.dragButton)?.apply(b, { x: sx, y: sy }, ui);
  if (made === undefined || made === null || made === UI_UPDATE) return null;
  const sweeps = play.sweepWith === undefined || ui.dragButton === RIGHT_BUTTON;
  const became = made.set?.[1];
  if (!sweeps || became === undefined) return made;
  const set = [first, became];
  for (const c of play.straight === true ? lineCells(b, drag) : ui.path)
    if (c !== first && !b.fixed[c] && b.values[c] === b.values[first])
      set.push(c, became);
  return { set };
}

/** The cells from a straight drag's start to its end, which share a row or a
 * column. */
function lineCells<C>(b: FillBoard<C>, { sx, sy, ex, ey }: GridDrag): number[] {
  const cells: number[] = [];
  for (let y = Math.min(sy, ey); y <= Math.max(sy, ey); y++)
    for (let x = Math.min(sx, ex); x <= Math.max(sx, ex); x++) cells.push(y * b.w + x);
  return cells;
}

/** A drag of either button where the values are lines: the line along the
 * drag's row or column through each cell it passes, or, where the cell it
 * began in already holds that line, each cell it passes emptied. */
function alongEdit<C>(
  b: FillBoard<C>,
  { sx, sy, ex, ey }: GridDrag,
  by: { row: number; column: number },
): Edit | null {
  const value = sy === ey ? by.row : by.column;
  const to = b.values[sy * b.w + sx] === value ? 0 : value;
  const set: number[] = [];
  for (let y = Math.min(sy, ey); y <= Math.max(sy, ey); y++)
    for (let x = Math.min(sx, ex); x <= Math.max(sx, ex); x++) {
      const c = y * b.w + x;
      if (!b.fixed[c] && b.values[c] !== to) set.push(c, to);
    }
  return set.length === 0 ? null : { set };
}

/** Every cell the pointer passed from `from` to `to`, sampled a few pixels
 * apart, added to a free drag's path. */
function follow<C, D>(
  geometry: Geometry<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  from: Point,
  to: Point,
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
  for (let i = 1; i <= steps; i++) {
    const q = {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    };
    const t = geometry.pointerTarget(b, ds, q, ui);
    if (t === null) continue;
    const c = t.y * b.w + t.x;
    if (!ui.path.includes(c)) ui.path.push(c);
  }
}

/** The drag: a press at `p` starts it, it keeps to one row or column where
 * `play` says it is straight and follows the pointer otherwise, and its
 * release makes the edit it previewed. */
function dragArm<C extends Clues<C>, D extends Tiled>(
  cx: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  drag: GridDrag,
  { p, button }: { readonly p: Point; readonly button: number },
): Arm {
  const { targetVerbs, play } = cx;
  const at = targetVerbs.geometry.pointerTarget(b, ds, p, ui);
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON) {
    if (at === null) return PASS;
    ui.dragButton = button;
    startDrag(drag, at.x, at.y);
    ui.path = [at.y * b.w + at.x];
    ui.last = p;
    ui.dragOk = true;
    ui.linkArmed = false;
    pressTarget(targetVerbs, ui, at);
    return UI_UPDATE;
  }
  if (!(isMouseDrag(button) || isMouseRelease(button)) || ui.dragButton < 0)
    return PASS;
  // The engine ends a drag the board changed under: the gesture goes on, but
  // commits nothing from an anchor the change made stale.
  if (!drag.live) {
    if (isMouseRelease(button)) ui.dragButton = -1;
    return UI_UPDATE;
  }
  if (play.straight !== true) {
    follow(cx.geometry, b, ui, ds, ui.last, p);
    ui.last = p;
  }
  if (at === null) ui.dragOk = false;
  else {
    const { sx, sy } = drag;
    // A straight drag's coordinate that moved less goes back to its start.
    if (play.straight !== true) moveDrag(drag, at.x, at.y);
    else if (Math.abs(at.x - sx) < Math.abs(at.y - sy)) moveDrag(drag, sx, at.y);
    else moveDrag(drag, at.x, sy);
    ui.dragOk = true;
  }
  if (isMouseDrag(button)) return UI_UPDATE;
  const edit = pendingEdit(cx, b, ui);
  ui.dragButton = -1;
  endDrag(drag);
  return edit ?? UI_UPDATE;
}

/** `L` arms a link at the cursor, and the next arrow draws it to the neighbor
 * that way, or parts the two, taking the cursor along. */
function linkKey<C>(
  play: ButtonPlay,
  b: FillBoard<C>,
  ui: FillUi,
  button: number,
): Arm {
  if (play.links === undefined) return PASS;
  const isL = KEY_L.includes(button);
  if (ui.linkArmed) {
    ui.linkArmed = false;
    const delta = cursorDelta(button);
    if (delta !== null) {
      const { x, y } = ui.cursor;
      const x2 = x + delta.dx;
      const y2 = y + delta.dy;
      const got =
        x2 >= 0 && x2 < b.w && y2 >= 0 && y2 < b.h
          ? joining(play, b, y * b.w + x, y2 * b.w + x2)
          : null;
      if (got !== null) {
        moveCursor(ui.cursor, button, b.w, b.h);
        return linkEdit(play.primary, b, got.c, got.q);
      }
      return UI_UPDATE;
    }
    if (isL) return UI_UPDATE;
  }
  if (!isL || !ui.cursor.visible) return PASS;
  const c = ui.cursor.y * b.w + ui.cursor.x;
  const clues = cluesOf(play, b) as ClueList;
  if (clueAt(clues, c) < 0 && !linkable(play.primary, b, c)) return null;
  ui.linkArmed = true;
  return UI_UPDATE;
}

/** Shift or Ctrl with an arrow paints the cells the cursor leaves and enters
 * with the secondary value: Shift the open ones, Ctrl the primary ones as
 * well; or, where the values are lines, by the way it moves. A bare arrow
 * only moves the cursor. */
function strokeKey<C extends Clues<C>, D extends Tiled>(
  { geometry, sheared, axes, play }: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  raw: number,
): Edit | UiUpdate | null {
  const c0 = ui.cursor.y * b.w + ui.cursor.x;
  const delta = cursorDelta(stripModifiers(raw));
  const moved = geometry.moveCursor(
    b,
    ui,
    sheared ? raw & ~(MOD_SHFT | MOD_CTRL) : stripModifiers(raw),
  );
  const c1 = ui.cursor.y * b.w + ui.cursor.x;
  const set: number[] = [];
  const line = axes === null ? null : strokeLine(axes, raw, delta);
  for (const c of c0 === c1 ? [c0] : [c0, c1]) {
    const v = b.values[c];
    if (b.fixed[c]) continue;
    if (line !== null) {
      if (v !== line) set.push(c, line);
    } else if (v === 0 || (raw & MOD_CTRL && v === play.primary))
      set.push(c, play.secondary);
  }
  if (set.length > 0) return { set };
  return moved ? UI_UPDATE : null;
}

/** A key that moves the cursor: an arrow, or on a hexagon a number pad
 * direction, which there is a move before it is a digit. */
function movesCursor(sheared: boolean, raw: number): boolean {
  return (
    isCursorMove(stripModifiers(raw)) ||
    (sheared && numpadDirection(raw & ~(MOD_SHFT | MOD_CTRL)) !== null)
  );
}

/** A button on an answer on the edges. */
function onEdge<C extends Clues<C>, D extends Tiled>(
  cx: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
): Edit | UiUpdate | null {
  const { play } = cx;
  if (play.picks !== undefined) {
    const border = cx.origin(ds.tileSize, b);
    const kind = play.picks as keyof C;
    const picked = pickArm(b, kind, ui, { ts: ds.tileSize, border }, p, raw);
    if (picked !== "pass") return picked;
  }
  const claimed = (cx.claim ?? cx.aim)?.interpret(b, ui, ds, p, raw) ?? "pass";
  if (claimed !== "pass") return claimed;
  const marked = cx.marking?.interpret(b, ui, ds, p, raw) ?? "pass";
  if (marked !== "pass") return marked;
  return interpretTargetVerbs(cx.targetVerbs, b, ui, ds, p, raw);
}

/** The board as the live drag would leave it, for the renderer. */
function previewedOf<C extends Clues<C>, D extends Tiled>(
  cx: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
): FillBoard<C> {
  const { opens } = cx;
  const edit = pendingEdit(cx, b, ui);
  if (edit === null) return b;
  if (edit.probe === undefined) return applyEdit(cx.module, b, edit);
  // A probe under way shows nothing of what it would find: a chord, the one a
  // drag on an opened square makes, shows only which squares.
  const { drag } = ui;
  if (drag === undefined || b.values[drag.ey * b.w + drag.ex] !== opens) return b;
  const values = b.values.slice();
  for (const c of edit.probe) values[c] = opens as number;
  return { ...b, values };
}

/** What a press or a key on board `b` makes. */
function interpreted<C extends Clues<C>, D extends Tiled>(
  cx: ButtonsCx<C, D>,
  b: FillBoard<C>,
  ui: FillUi,
  ds: D,
  p: Point,
  raw: number,
): Edit | UiUpdate | null {
  const { tie, play, geometry } = cx;
  // On the edges the verbs are all of it: a drag is their sweep, and an arrow
  // with Shift or Ctrl moves the cursor as a bare one does.
  if (cx.onEdges) {
    // A press on the board puts a lit set out, and repaints where it does
    // nothing else.
    const lit = putOutSpot(ui, raw);
    const got = onEdge(cx, b, ui, ds, p, raw);
    return lit ? (got ?? UI_UPDATE) : got;
  }
  // Notes mode's presses and Enter are the ties'.
  // `null` is its answer too, a press that marks nothing and draws no line.
  const tied = tie === null ? "pass" : tie.interpret(b, ui, ds, p, raw);
  if (tied !== "pass") return tied;
  const button = stripModifiers(raw);
  const probed = cx.probing?.(b, ui, ds, p, raw) ?? "pass";
  if (probed !== "pass") return probed;
  if (isMouseDown(button) || ui.dragButton >= 0) {
    ui.drag ??= newDrag();
    const got = dragArm(cx, b, ui, ds, ui.drag, { p, button });
    if (got !== PASS) return got;
  }
  // A press off the grid shows or hides the numbers the piece covers.
  if (
    play.covers !== undefined &&
    isMouseDown(button) &&
    geometry.pointerTarget(b, ds, p, ui) === null
  ) {
    ui.cursor.visible = false;
    ui.hiddenShown = !ui.hiddenShown;
    return UI_UPDATE;
  }
  const linked = linkKey(play, b, ui, button);
  if (linked !== PASS) return linked;
  if (movesCursor(cx.sheared, raw) && raw & (MOD_SHFT | MOD_CTRL))
    return strokeKey(cx, b, ui, raw);
  if (movesCursor(cx.sheared, raw) && !isCursorMove(button))
    return geometry.moveCursor(b, ui, raw) ? UI_UPDATE : null;
  return interpretTargetVerbs(cx.targetVerbs, b, ui, ds, p, raw);
}
