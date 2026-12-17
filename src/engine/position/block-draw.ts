/**
 * A board of tiles whose moves turn a square block of them: each tile of the
 * block turns with it about its middle, its bevel's edges taking the light as
 * they come to face it (upstream twiddle.c's `draw_tile`). A tile that turns
 * shows which way it faces. The cursor's block and the one under the mouse
 * are outlined, every block's pivot has a dot, and the hint's ring is on the
 * pivot of the block it turns, with an arrow the way it turns.
 */

import { mkhighlight } from "../color/color-mkhighlight.ts";
import { gentleHighlight, gentleLowlight } from "../color/palette.ts";
import { COL_CURSOR, FIRST_GAME_SLOT } from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { type MarkKind, stepMarks } from "../contract/hint-words.ts";
import type { Color, PaletteScheme, Point, Rect } from "../contract/types.ts";
import {
  drawRaisedTile,
  drawRecessedBorder,
  glyphFont,
  raisedBevelWidth,
} from "../render/draw.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { drawMarkSides, outlineSides } from "../render/hint-mark.ts";
import { outlineTileFace } from "../render/numbered-tile.ts";
import { drawPivotRing, pivotDot } from "../render/pivot-ring.ts";
import { textBox } from "../render/ring.ts";
import { sweepStep, type WinTone, winSlot } from "../render/win-wave.ts";
import {
  type Layers,
  moveEffect,
  type PositionRules,
} from "../solve/position-runtime.ts";
import type { BlockGesture } from "./block-input.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { MOVING, SLIDE_TIME } from "./line-draw.ts";
import { border, type PositionDrawState } from "./render.ts";
import {
  COL_HIGHLIGHT,
  COL_LOWLIGHT,
  COL_TEXT,
  COL_TILE,
  COL_WELL,
  type TilesDraw,
  tilesColors,
} from "./tiles.ts";

/** A bevel's edge turned halfway from the light, and halfway to it. */
const COL_GENTLE_HIGHLIGHT = FIRST_GAME_SLOT + 6;
const COL_GENTLE_LOWLIGHT = FIRST_GAME_SLOT + 7;

export const blockScheme: Partial<PaletteScheme> = {
  darkSwaps: [
    [COL_HIGHLIGHT, COL_LOWLIGHT],
    [COL_GENTLE_HIGHLIGHT, COL_GENTLE_LOWLIGHT],
  ],
};

export function blockColors(defaultBackground: Color): Color[] {
  const out = tilesColors(defaultBackground);
  const { background } = mkhighlight(defaultBackground);
  out[COL_GENTLE_HIGHLIGHT] = gentleHighlight(background);
  out[COL_GENTLE_LOWLIGHT] = gentleLowlight(background);
  return out;
}

/** What drawing a board whose blocks turn asks of its rules. */
export interface TurningBlocks {
  readonly gesture: BlockGesture;
  rulesOf(
    s: PositionState<Layers, unknown>,
  ): PositionRules<Layers, { readonly move: string }>;
  /** How the tiles are turned on `board`, or `null` where they are not. */
  turnedOf(
    board: PositionBoard<unknown>,
  ): { readonly layer: string; readonly letters: string } | null;
}

/** A tile by the cell it stands on: what a mark names on a board whose blocks
 * turn, where the marks stand still while the tiles turn under them, and a
 * ring is a block's, named by its first cell. */
export const blockKind = ({ tiles }: TilesDraw): MarkKind<number> => ({
  name: tiles.sort,
  key: String,
});

/** How many cells wide a block is on `board`. */
export const sideOf = (
  { gesture }: TurningBlocks,
  { dealt }: PositionBoard<unknown>,
): number => (dealt as Readonly<Record<string, number>>)[gesture.side];

/** How long a block of `n` tiles a side takes to turn: a larger one goes
 * further, and the time grows as upstream's does. */
export const turnTime = (n: number): number => SLIDE_TIME * Math.sqrt(n - 1);

/** Which way each of the gesture's moves turns a block, a board at a time: 1
 * a quarter anticlockwise, -1 clockwise. */
const sensesOn = new WeakMap<
  TurningBlocks,
  WeakMap<PositionBoard<unknown>, Map<string, number>>
>();

/** Which way the move `move` turns a block of `s`'s board: 1 a quarter
 * anticlockwise and -1 clockwise, read off where it takes the first block's
 * corner tile. */
function senseOf(
  blocks: TurningBlocks,
  draw: TilesDraw,
  s: PositionState<Layers, unknown>,
  move: string,
): number {
  const boards = sensesOn.get(blocks) ?? new WeakMap();
  sensesOn.set(blocks, boards);
  const senses = boards.get(s.board) ?? new Map<string, number>();
  boards.set(s.board, senses);
  const known = senses.get(move);
  if (known !== undefined) return known;
  const { w, h } = s.board;
  const n = sideOf(blocks, s.board);
  const m = { move, [blocks.gesture.block]: 0 };
  const layers = Object.keys(s.position);
  const { src } = moveEffect(blocks.rulesOf(s), layers, w * h, m, draw.tiles.layer);
  // The tile that comes to the corner came from the next corner round.
  const sense = src[0] === n - 1 ? 1 : src[0] === (n - 1) * w ? -1 : 0;
  if (sense === 0) throw new Error(`position: ${move} turns no block a quarter`);
  senses.set(move, sense);
  return sense;
}

/** The block mid-turn. */
interface Rotation {
  /** The block's pixels, which each of its tiles is clipped to. */
  readonly block: Rect;
  readonly first: Point;
  readonly middle: Point;
  readonly cos: number;
  readonly sin: number;
  /** The inks of a tile's left, right, top and bottom edges. */
  readonly edges: readonly [number, number, number, number];
}

/** The ink of a bevel's edge that faces `angle` radians, in 32 steps round,
 * so the edges of a turning tile take the light smoothly: lit facing up and
 * left, shaded facing down and right, gentle between. */
function edgeInk(angle: number): number {
  const step = Math.floor((angle + 2 * Math.PI) / (Math.PI / 16)) & 31;
  if (step >= 7 && step <= 16) return COL_HIGHLIGHT;
  if (step >= 4 && step <= 19) return COL_GENTLE_HIGHLIGHT;
  if (step >= 1 && step <= 22) return COL_GENTLE_LOWLIGHT;
  return COL_LOWLIGHT;
}

/** `p` turned about the rotation's middle, to the nearest pixel; itself where
 * nothing turns. */
function turned(p: Point, rot: Rotation | null): Point {
  if (rot === null) return p;
  const x = p.x - rot.middle.x;
  const y = p.y - rot.middle.y;
  return {
    x: Math.round(rot.cos * x + rot.sin * y + rot.middle.x),
    y: Math.round(-rot.sin * x + rot.cos * y + rot.middle.y),
  };
}

const sameLayers = (a: Layers, b: Layers): boolean =>
  Object.keys(a).every((k) => a[k].every((v, c) => v === b[k][c]));

/** The block the move being shown turns, partway, or `null` where it turns
 * none. Undo turns it back. */
function rotationOf<P extends Layers, B, M>(
  blocks: TurningBlocks,
  draw: TilesDraw,
  { prev, state, dir, animTime }: Frame<PositionState<P, B>, PositionUi, M>,
  ts: number,
): Rotation | null {
  if (prev === null) return null;
  const [earlier, later] = dir < 0 ? [state, prev] : [prev, state];
  const moved = later.block;
  if (moved === null) return null;
  const { gesture } = blocks;
  const move = moved.back ? gesture.back.move : gesture.move;
  // A line of moves records its last, which may not be all that changed.
  const m = { move, [gesture.block]: moved.at };
  if (!sameLayers(blocks.rulesOf(earlier).play(earlier.position, m), later.position))
    return null;
  const n = sideOf(blocks, state.board);
  const { w } = state.board;
  const b = border(ts);
  const first = { x: b + (moved.at % w) * ts, y: b + Math.floor(moved.at / w) * ts };
  const span = n * ts;
  const r = senseOf(blocks, draw, earlier, move) * (dir < 0 ? -1 : 1);
  const left = 1 - Math.min(1, animTime / turnTime(n));
  const angle = -(Math.PI / 2) * r * left;
  return {
    block: { ...first, w: span, h: span },
    first,
    middle: { x: first.x + span / 2, y: first.y + span / 2 },
    cos: Math.cos(angle),
    sin: Math.sin(angle),
    edges: [
      edgeInk(Math.PI + angle),
      edgeInk(angle),
      edgeInk(Math.PI / 2 + angle),
      edgeInk(-Math.PI / 2 + angle),
    ],
  };
}

/** The hint's marks on a cell. */
const RINGED = 1;
const OUTLINED = 2;
const STRIPED = 4;

const numberFont = (ts: number) => glyphFont(ts / 3);

/** One tile, as `paintBlocks` paints it. */
interface Tile {
  readonly at: Point;
  readonly value: number;
  /** How far it is turned, of `ways`, where tiles turn. */
  readonly turn: number | null;
  readonly ways: number;
  readonly face: number;
  /** The sides of it that are a block's outline. */
  readonly sides: number;
  readonly marks: number;
}

/** Paint a tile, turned partway with its block where `rot` is not `null`. */
function drawTile(
  dr: GameDrawing,
  ts: number,
  { at, value, turn, ways, face, sides, marks }: Tile,
  rot: Rotation | null,
): void {
  const hw = raisedBevelWidth(ts);
  const box = { ...at, w: ts, h: ts };
  const corner = (dx: number, dy: number) =>
    turned({ x: at.x + dx, y: at.y + dy }, rot);
  const center = corner(ts / 2, ts / 2);
  if (rot === null) drawRaisedTile(dr, box, ts, face, COL_HIGHLIGHT, COL_LOWLIGHT);
  else {
    dr.clip(rot.block);
    const [c00, c10, c11, c01] = [
      corner(0, 0),
      corner(ts - 1, 0),
      corner(ts - 1, ts - 1),
      corner(0, ts - 1),
    ];
    const [left, right, top, bottom] = rot.edges;
    // Each edge is a triangle from its two corners to the middle.
    dr.drawPolygon([c11, c10, center], right, right);
    dr.drawPolygon([c11, c01, center], bottom, bottom);
    dr.drawPolygon([c00, c01, center], left, left);
    dr.drawPolygon([c00, c10, center], top, top);
    const far = ts - 1 - hw;
    const inside = [corner(hw, hw), corner(hw, far), corner(far, far), corner(far, hw)];
    dr.drawPolygon(inside, face, face);
  }
  if (turn !== null) {
    // A triangle whose long side is the tile's top, turned as the tile is.
    const a = (turn * 2 * Math.PI) / ways;
    const across = { x: Math.cos(a), y: -Math.sin(a) };
    const down = { x: Math.sin(a), y: Math.cos(a) };
    const along = ts / 2 - hw - 2;
    const toward = ts / 3 - hw;
    const point = (u: number, v: number) =>
      turned(
        {
          x: at.x + ts / 2 + u * across.x + v * down.x,
          y: at.y + ts / 2 + u * across.y + v * down.y,
        },
        rot,
      );
    const triangle = [point(-along, toward), point(along, toward), point(0, -along)];
    dr.drawPolygon(triangle, COL_GENTLE_LOWLIGHT, COL_GENTLE_LOWLIGHT);
  }
  const faceBox = { x: at.x + hw, y: at.y + hw, w: ts - 2 * hw, h: ts - 2 * hw };
  // Under the number, so it stays legible; on the cell, which stands still.
  if (marks & STRIPED) dr.drawHatch(faceBox, hatchPeriod(ts));
  dr.drawText(center, numberFont(ts), COL_TEXT, String(value));
  drawMarkSides(dr, { box, outer: 0, inner: hw }, sides, COL_CURSOR);
  if (marks & OUTLINED) outlineTileFace(dr, ts, at);
  if (rot !== null) dr.unclip();
  dr.drawUpdate(box);
}

/** The ring round the pivot of the block the hint turns, at `ringed`: it
 * encloses an odd block's middle number and keeps off the others. */
function drawTurnRing(
  dr: GameDrawing,
  {
    ts,
    n,
    w,
    h,
    values,
  }: { ts: number; n: number; w: number; h: number; values: ArrayLike<number> },
  ringed: Point,
  clockwise: boolean,
): void {
  const b = border(ts);
  const cornerOf = (x: number, y: number): Point => ({ x: b + x * ts, y: b + y * ts });
  const half = Math.floor(n / 2);
  const ringLo = half - 1;
  const ringHi = n % 2 === 1 ? half + 1 : half;
  const first = cornerOf(ringed.x + ringLo, ringed.y + ringLo);
  const span = (ringHi - ringLo + 1) * ts;
  const room = { ...first, w: span, h: span };
  const numberAt = (x: number, y: number): Rect =>
    textBox(
      { x: b + x * ts + ts / 2, y: b + y * ts + ts / 2 },
      numberFont(ts),
      String(values[y * w + x]),
    );
  const odd = n % 2 === 1;
  const middle = { x: ringed.x + half, y: ringed.y + half };
  const enclose = odd ? [numberAt(middle.x, middle.y)] : [];
  const avoid: Rect[] = [];
  for (let y = ringed.y + ringLo; y <= ringed.y + ringHi; y++)
    for (let x = ringed.x + ringLo; x <= ringed.x + ringHi; x++)
      if (!(odd && x === middle.x && y === middle.y)) avoid.push(numberAt(x, y));
  // The dots of the blocks beside it, drawn over the ring, stay off its
  // stroke too; its own is within the arrow.
  for (let y = ringed.y - 1; y <= ringed.y + 1; y++)
    for (let x = ringed.x - 1; x <= ringed.x + 1; x++)
      if (x >= 0 && y >= 0 && x <= w - n && y <= h - n)
        if (x !== ringed.x || y !== ringed.y)
          avoid.push(pivotDot(cornerOf(x, y), n, ts));
  const center = { x: first.x + span / 2, y: first.y + span / 2 };
  drawPivotRing(dr, center, ts, { enclose, avoid }, room, clockwise);
}

/** Paint the board of tiles `draw` describes, whose blocks `blocks` turn. */
export function redrawBlocks<P extends Layers, B, M>(
  draw: TilesDraw,
  blocks: TurningBlocks,
  dr: GameDrawing,
  ds: PositionDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { state, ui, flash, hint } = frame;
  const { w, h } = state.board;
  const ts = ds.tileSize;
  const hw = raisedBevelWidth(ts);
  const b = border(ts);
  const n = sideOf(blocks, state.board);
  const cornerOf = (x: number, y: number): Point => ({ x: b + x * ts, y: b + y * ts });
  if (ds.tiles.firstFrame()) {
    const edge = { left: b - hw, top: b - hw };
    const far = { right: b + w * ts + hw - 1, bottom: b + h * ts + hw - 1 };
    drawRecessedBorder(dr, { ...edge, ...far }, ts, COL_HIGHLIGHT, COL_LOWLIGHT);
  }

  const kind = blockKind(draw);
  const marks = stepMarks(hint ?? frame.deadEnd);
  const ring = marks.of("ring", kind)[0];
  const ringed = ring === undefined ? null : { x: ring % w, y: Math.floor(ring / w) };
  const outlined = new Set(marks.of("outline", kind));
  const striped = new Set(marks.of("stripes", kind));
  // The ring lies on the tiles round the pivot: the four at an even block's
  // middle corner, and an odd block's middle tile with the eight round it.
  const half = Math.floor(n / 2);
  const ringLo = half - 1;
  const ringHi = n % 2 === 1 ? half + 1 : half;
  const underRing = (x: number, y: number): boolean =>
    ringed !== null &&
    x >= ringed.x + ringLo &&
    x <= ringed.x + ringHi &&
    y >= ringed.y + ringLo &&
    y <= ringed.y + ringHi;

  const sidesAt = outlinedSides(ui, n);
  const rot = rotationOf(blocks, draw, frame, ts);
  if (rot !== null) dr.drawRect(rot.block, COL_WELL);
  const inTurn = (x: number, y: number): boolean =>
    rot !== null &&
    x * ts + b >= rot.first.x &&
    x * ts + b < rot.first.x + rot.block.w &&
    y * ts + b >= rot.first.y &&
    y * ts + b < rot.first.y + rot.block.h;

  const values = state.position[draw.tiles.layer];
  const turnedBy = blocks.turnedOf(state.board);
  const turns = turnedBy === null ? null : state.position[turnedBy.layer];
  const ways = turnedBy?.letters.length ?? 1;
  let ringRepainted = false;
  for (let c = 0; c < w * h; c++) {
    const x = c % w;
    const y = Math.floor(c / w);
    const turning = inTurn(x, y);
    const tone: WinTone = flash.win(sweepStep(x, y));
    const sides = sidesAt(x, y);
    const marked =
      (underRing(x, y) ? RINGED : 0) |
      (outlined.has(c) ? OUTLINED : 0) |
      (striped.has(c) ? STRIPED : 0);
    const turn = turns === null ? null : turns[c];
    const changed = ds.tiles.changed(
      c,
      turning ? MOVING : values[c] * ways + (turn ?? 0),
      tone | (marked << 2) | (sides << 5),
    );
    if (!changed && !turning) continue;
    const at = cornerOf(x, y);
    const face = tone ? winSlot(tone) : COL_TILE;
    const tile = { at, value: values[c], turn, ways, face, sides, marks: marked };
    drawTile(dr, ts, tile, turning ? rot : null);
    if (underRing(x, y)) ringRepainted = true;
  }

  // The ring, drawn again whenever a tile under it is, as each keys on it.
  const made = hint?.move;
  const move =
    typeof made === "object" && made !== null && "move" in made ? made.move : null;
  if (ringed !== null && ringRepainted && typeof move === "string")
    drawTurnRing(
      dr,
      { ts, n, w, h, values },
      ringed,
      senseOf(blocks, draw, state, move) < 0,
    );

  drawPivotDots(dr, { ts, n, w, h });
}

/** A dot at every block's pivot, so each square shows which blocks hold it:
 * over the tiles every frame, as a dot at a grid corner spans four, and a
 * pivot stands still while its block turns. */
function drawPivotDots(
  dr: GameDrawing,
  { ts, n, w, h }: { ts: number; n: number; w: number; h: number },
): void {
  const b = border(ts);
  for (let y = 0; y <= h - n; y++)
    for (let x = 0; x <= w - n; x++) {
      const dot = pivotDot({ x: b + x * ts, y: b + y * ts }, n, ts);
      const r = dot.w / 2;
      dr.drawCircle({ x: dot.x + r, y: dot.y + r }, r, COL_CURSOR, COL_CURSOR);
      dr.drawUpdate({ ...dot, w: dot.w + 1, h: dot.h + 1 });
    }
}

/** The sides of the outlines a square draws, of the cursor's block and of the
 * one a press would take, both `n` squares across. */
function outlinedSides(ui: PositionUi, n: number): (x: number, y: number) => number {
  const shown = [
    ...(ui.cursor?.visible === true ? [ui.cursor] : []),
    ...(ui.hovered ? [ui.hovered] : []),
  ];
  return (x, y) => {
    let sides = 0;
    for (const at of shown) {
      const inBlock = (cx: number, cy: number): boolean =>
        cx >= at.x && cx < at.x + n && cy >= at.y && cy < at.y + n;
      if (inBlock(x, y)) sides |= outlineSides(x, y, inBlock);
    }
    return sides;
  };
}
