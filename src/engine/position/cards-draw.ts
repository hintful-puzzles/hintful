/**
 * A planning game's drawing where its description draws `cards`: a list
 * board's numbers as cards in rows (`cards-layout.ts`), each its value, and
 * beneath it the line its carried layers write (how a number was made), an
 * empty place its outline alone, and the target, a size, in a box above. A
 * move that empties one place and changes another is drawn as the emptied
 * place's card sliding onto the other, read off the two positions. Under the
 * cards, a `pick`'s buttons, the picked card and the chosen button lit and
 * the cards no move of that button joins with the picked one dimmed. Each
 * element paints its whole box, the ground round what it draws included, so
 * no two share a pixel and a hint's ring, which sits in that ground, is the
 * element's own; one repaints only when what it shows changes.
 */

import {
  cellSurface,
  clueDoneColor,
  GIVEN_SURFACE,
  GOAL_WASH,
  highlightWash,
  INK,
  surfaceGrid,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { Frame, GameDrawing } from "../contract/game.ts";
import { CELL, stepMarks } from "../contract/hint-words.ts";
import type { Color, DrawTextOptions, Point, Rect, Size } from "../contract/types.ts";
import { drawRectCorners, glyphFont } from "../render/draw.ts";
import { drawMarkSides, MARK_ALL } from "../render/hint-mark.ts";
import { textBox } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { type Flash, sweepRanks, type WinTone, winSlot } from "../render/win-wave.ts";
import { type PositionState, sizeOf } from "./board.ts";
import {
  type CardsLayout,
  type CardsShape,
  cardsLayout,
  middleOf,
} from "./cards-layout.ts";
import type { PositionUi } from "./input.ts";
import { BUTTON, dimmedBy, PICK, type PickingMove } from "./pick-input.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import type { PositionDrawState } from "./render.ts";

/** One term of the line beneath a card: a carried layer's value, written as
 * its number, or as the glyph of its value where `glyphs` names them. */
export interface CardTerm {
  readonly layer: string;
  readonly glyphs: readonly string[] | null;
}

/** What a board of cards draws. */
export interface CardsDraw {
  readonly cards: {
    /** The layer of numbers, 0 an empty place. */
    readonly layer: string;
    /** The places in a row. */
    readonly row: number;
    /** The size shown in a box above the places, or `null` for none. */
    readonly target: string | null;
    /** The line beneath a card, where any of its terms is not 0. */
    readonly beneath: readonly CardTerm[];
  };
}

/** Seconds a merge's emptied card takes to slide onto the other. */
export const MERGE_SECONDS = 0.18;

export const shapeOf = (
  draw: CardsDraw,
  places: number,
  pick: PickingMove | null,
): CardsShape => ({
  places,
  row: draw.cards.row,
  target: draw.cards.target !== null,
  buttons: pick?.buttons.length ?? 0,
});

/** A pick's gesture, and the rules its dimming reads on a board. */
export interface Picking {
  readonly gesture: PickingMove;
  rulesOn(
    board: PositionState<Layers, unknown>["board"],
  ): Pick<PositionRules<Layers, { readonly move: string }, string>, "moves">;
}

const COL_EDGE = FIRST_GAME_SLOT;
/** A button below the cards, which a `pick` gesture draws. */
const COL_BUTTON = FIRST_GAME_SLOT + 1;
/** A number, dealt or made: one ground, so a made number does not read as
 * another kind of card; the line beneath it is what tells it. */
const COL_CARD = FIRST_GAME_SLOT + 2;
/** The card and the button a `pick` has chosen. */
const COL_PICKED = FIRST_GAME_SLOT + 3;
const COL_TEXT = FIRST_GAME_SLOT + 4;
/** A card no move joins with what a `pick` has chosen. */
const COL_DIM = FIRST_GAME_SLOT + 5;
/** The target's ground: what the player seeks. */
const COL_TARGET = FIRST_GAME_SLOT + 6;

export function cardsColors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_EDGE] = surfaceGrid(background);
  out[COL_BUTTON] = cellSurface(background);
  out[COL_CARD] = GIVEN_SURFACE;
  out[COL_PICKED] = highlightWash(background);
  out[COL_TEXT] = INK;
  out[COL_DIM] = clueDoneColor(background);
  out[COL_TARGET] = GOAL_WASH;
  return out;
}

/** A board of cards' draw state: its layout, each element's place on the win
 * flash's sweep, and what each element last showed. */
export interface CardsDrawState extends PositionDrawState {
  readonly layout: CardsLayout;
  readonly sweep: readonly number[];
  /** Per element, the places, the buttons and then the target, its key;
   * `""` before the first frame and after a merge's frames. */
  readonly shown: string[];
}

export const newCardsDrawState =
  (draw: CardsDraw, pick: PickingMove | null) =>
  ({ w, h }: Size, tileSize: number): CardsDrawState => {
    const layout = cardsLayout(shapeOf(draw, w * h, pick), tileSize);
    const rects = [
      ...layout.places,
      ...layout.buttons,
      ...(layout.target === null ? [] : [layout.target]),
    ];
    return {
      tileSize,
      tiles: new TileCache(0),
      layout,
      sweep: sweepRanks(rects.map(middleOf)),
      shown: new Array<string>(rects.length).fill(""),
    };
  };

/** The places a move from `was` to `now` emptied and changed: a merge where
 * it is one of each, its card sliding from `from` onto `into`. An undo's is
 * none, since it fills the place it empties. */
export function mergeOf(
  layer: string,
  was: Layers,
  now: Layers,
): { readonly from: number; readonly into: number } | null {
  const a = was[layer];
  const b = now[layer];
  const emptied: number[] = [];
  const changed: number[] = [];
  for (let c = 0; c < a.length; c++) {
    if (a[c] === b[c]) continue;
    if (a[c] !== 0 && b[c] === 0) emptied.push(c);
    else if (a[c] !== 0) changed.push(c);
    else return null;
  }
  return emptied.length === 1 && changed.length === 1
    ? { from: emptied[0], into: changed[0] }
    : null;
}

/** How long a move takes to show: a merge's slide, and nothing else. */
export const cardsMoveTime = (draw: CardsDraw, was: Layers, now: Layers): number =>
  mergeOf(draw.cards.layer, was, now) === null ? 0 : MERGE_SECONDS;

/** The line beneath place `c`'s card, or `null` where every term is 0. */
function beneathOf(draw: CardsDraw, position: Layers, c: number): string | null {
  const { beneath } = draw.cards;
  if (beneath.every(({ layer }) => position[layer][c] === 0)) return null;
  return beneath
    .map(({ layer, glyphs }) => {
      const v = position[layer][c];
      return glyphs === null ? String(v) : (glyphs[v] ?? String(v));
    })
    .join(" ");
}

/** What one element shows. */
interface Look {
  /** The number, or `null` for an empty place. */
  readonly value: number | null;
  readonly beneath: string | null;
  /** Whether a pick has it: the picked card, the chosen button. */
  readonly picked: boolean;
  /** Whether a pick dims it, its number grayed. */
  readonly dim: boolean;
  readonly cursor: boolean;
  readonly ring: boolean;
  readonly outline: boolean;
  readonly tone: WinTone;
}

const keyOf = (l: Look): string =>
  `${l.value ?? "-"}|${l.beneath ?? ""}|${+l.picked}${+l.dim}${+l.cursor}${+l.ring}${+l.outline}|${l.tone}`;

/** The share of a card's width its text may take, leaving the hint's ring
 * room to pass round it. */
const TEXT_SPAN = 0.7;

/** A font size at which `text` fits across `width`, no larger than `most`. */
const fitting = (text: string, width: number, most: number): number =>
  Math.max(6, Math.floor(Math.min(most, width / (0.62 * text.length))));

/** A line of text an element shows, as `drawText` takes it, so the ring
 * reads the same place the element draws from. */
interface Label {
  readonly origin: Point;
  readonly options: DrawTextOptions;
  readonly text: string;
}

function cardLabels(ts: number, look: Look, r: Rect): Label[] {
  if (look.value === null) return [];
  const cx = r.x + Math.floor(r.w / 2);
  const text = String(look.value);
  if (look.beneath === null)
    return [
      {
        origin: middleOf(r),
        options: glyphFont(fitting(text, r.w * TEXT_SPAN, ts * 0.5)),
        text,
      },
    ];
  return [
    {
      origin: { x: cx, y: r.y + Math.floor(r.h * 0.42) },
      options: glyphFont(fitting(text, r.w * TEXT_SPAN, ts * 0.45)),
      text,
    },
    {
      origin: { x: cx, y: r.y + Math.floor(r.h * 0.8) },
      options: glyphFont(fitting(look.beneath, r.w * TEXT_SPAN, ts * 0.2)),
      text: look.beneath,
    },
  ];
}

/** Place `c`'s card, drawn at `at` (its own place but mid-merge), the box
 * round its place cleared first where it is at home. */
function drawCard(
  dr: GameDrawing,
  ds: CardsDrawState,
  c: number,
  look: Look,
  at: Point = ds.layout.places[c],
): void {
  const ts = ds.tileSize;
  const { half } = ds.layout;
  const home = ds.layout.places[c];
  const r = { x: at.x, y: at.y, w: home.w, h: home.h };
  const box = {
    x: r.x - half,
    y: r.y - half,
    w: r.w + 2 * half,
    h: r.h + 2 * half,
  };
  if (at === home) dr.drawRect(box, COL_BACKGROUND);
  const shown = cardLabels(ts, look, r);
  const { tone } = look;
  if (look.value !== null) drawGround(dr, r, look, COL_CARD);
  // An empty place keeps its outline, so the board keeps its shape; a lit
  // one is outlined in the flash's color, wider than at rest.
  else
    drawMarkSides(
      dr,
      { box: r, outer: 0, inner: tone ? Math.max(2, ts >> 4) : 1 },
      MARK_ALL,
      tone ? winSlot(tone) : COL_EDGE,
    );
  drawLabels(dr, shown, look);
  drawRims(dr, ts, r, box, look, shown);
}

/** An element's edge and its ground, lit where a pick has it. */
function drawGround(dr: GameDrawing, r: Rect, look: Look, ground: number): void {
  dr.drawRect(r, COL_EDGE);
  dr.drawRect(
    { x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 },
    look.tone ? winSlot(look.tone) : look.picked ? COL_PICKED : ground,
  );
}

function drawLabels(dr: GameDrawing, shown: readonly Label[], look: Look): void {
  for (const { origin, options, text } of shown)
    dr.drawText(origin, options, look.dim ? COL_DIM : COL_TEXT, text);
}

/** An element's marks and cursor, round `r`, and its `box` shown. */
function drawRims(
  dr: GameDrawing,
  ts: number,
  r: Rect,
  box: Rect,
  look: Look,
  shown: readonly Label[],
): void {
  // The ring may reach into the gap round the element, which is the
  // element's own to repaint; the cursor sits on its rim.
  const band = Math.max(2, ts >> 4);
  if (look.outline)
    drawMarkSides(dr, { box: r, outer: 0, inner: band }, MARK_ALL, COL_HINT_OUTLINE);
  if (look.ring)
    dr.drawRing(
      r,
      {
        enclose: shown.map(({ origin, options, text }) =>
          textBox(origin, options, text),
        ),
        avoid: [],
      },
      band,
      { room: box },
    );
  if (look.cursor) {
    const mid = middleOf(r);
    drawRectCorners(
      dr,
      mid.x,
      mid.y,
      Math.floor(Math.min(r.w, r.h) / 2) - 3,
      COL_CURSOR,
      band,
    );
  }
  dr.drawUpdate(box);
}

/** Button `k`, showing `sign`. */
function drawButton(
  dr: GameDrawing,
  ds: CardsDrawState,
  k: number,
  sign: string,
  look: Look,
): void {
  const r = ds.layout.buttons[k];
  const { half } = ds.layout;
  const box = { x: r.x - half, y: r.y - half, w: r.w + 2 * half, h: r.h + 2 * half };
  dr.drawRect(box, COL_BACKGROUND);
  drawGround(dr, r, look, COL_BUTTON);
  const shown = [
    { origin: middleOf(r), options: glyphFont(Math.floor(r.h * 0.6)), text: sign },
  ];
  drawLabels(dr, shown, look);
  drawRims(dr, ds.tileSize, r, box, look, shown);
}

function drawTarget(dr: GameDrawing, ds: CardsDrawState, value: number, tone: WinTone) {
  const r = ds.layout.target;
  if (r === null) return;
  const { half } = ds.layout;
  const box = {
    x: r.x - half,
    y: r.y - half,
    w: r.w + 2 * half,
    h: r.h + 2 * half,
  };
  dr.drawRect(box, COL_BACKGROUND);
  dr.drawRect(r, tone ? winSlot(tone) : COL_TARGET);
  const text = String(value);
  dr.drawText(
    middleOf(r),
    glyphFont(fitting(text, r.w * 0.9, r.h * 0.7)),
    COL_TEXT,
    text,
  );
  dr.drawUpdate(box);
}

/** The target's own card, after the places and the buttons. */
function redrawTarget(
  dr: GameDrawing,
  ds: CardsDrawState,
  value: number,
  flash: Flash,
): void {
  const t = ds.layout.places.length + ds.layout.buttons.length;
  const tone = flash.win(ds.sweep[t]);
  const key = `${value}|${tone}`;
  if (key === ds.shown[t]) return;
  ds.shown[t] = key;
  drawTarget(dr, ds, value, tone);
}

/** Paint the board `draw` describes, with the buttons of `picking` where its
 * gesture is a pick. */
export function redrawCards<P extends Layers, B, M>(
  draw: CardsDraw,
  picking: Picking | null,
  dr: GameDrawing,
  ds: CardsDrawState,
  frame: Frame<PositionState<P, B>, PositionUi, M>,
): void {
  const { prev, state, ui, animTime, flash, hint } = frame;
  const { layer, target } = draw.cards;
  const moving =
    animTime > 0 && prev !== null
      ? mergeOf(layer, prev.position, state.position)
      : null;
  // Mid-merge the board is the one being left, less the card in flight.
  const board = moving !== null && prev !== null ? prev : state;
  const { position } = board;
  const { w } = state.board;
  // A step's marks are of the board it was asked on, and mid-merge that board
  // is being left, so they wait for the merge.
  const marks = stepMarks(moving === null ? (hint ?? frame.deadEnd) : undefined);
  const ringed = new Set(marks.of("ring", CELL).map((p) => p.y * w + p.x));
  const outlined = new Set(marks.of("outline", CELL).map((p) => p.y * w + p.x));
  const { cursor } = ui;
  const cursorAt = (y: number): number =>
    cursor?.visible === true && cursor.y === y ? cursor.x : -1;
  const values = position[layer];
  // Mid-merge the pick has been put down with the move.
  const pick = moving === null ? (PICK.peek(ui).pick ?? null) : null;
  const dimmed =
    picking === null
      ? new Set<number>()
      : dimmedBy(picking.gesture, picking.rulesOn(board.board), position, pick);

  ds.layout.places.forEach((_, c) => {
    const empty = values[c] === 0 || moving?.from === c;
    const look: Look = {
      value: empty ? null : values[c],
      beneath: empty ? null : beneathOf(draw, position, c),
      picked: !empty && pick?.at === c,
      dim: !empty && dimmed.has(c),
      cursor: c === cursorAt(0),
      ring: ringed.has(c),
      outline: outlined.has(c),
      tone: flash.win(ds.sweep[c]),
    };
    const key = keyOf(look);
    if (key === ds.shown[c] && moving === null) return;
    ds.shown[c] = key;
    drawCard(dr, ds, c, look);
  });
  const ringedButtons = new Set(marks.of("ring", BUTTON));
  const firstButton = ds.layout.places.length;
  picking?.gesture.buttons.forEach(({ move, sign }, k) => {
    const look: Look = {
      value: null,
      beneath: null,
      picked: pick?.button === k,
      dim: false,
      cursor: k === cursorAt(1),
      ring: ringedButtons.has(move),
      outline: false,
      tone: flash.win(ds.sweep[firstButton + k]),
    };
    const key = keyOf(look);
    if (key === ds.shown[firstButton + k]) return;
    ds.shown[firstButton + k] = key;
    drawButton(dr, ds, k, sign, look);
  });
  if (target !== null) redrawTarget(dr, ds, sizeOf(board.board.dealt, target), flash);

  if (moving !== null && prev !== null)
    drawMerging(dr, ds, draw, prev.position, moving, animTime);
}

/** The card a merge is taking into another, `animTime` into its flight from
 * the position it leaves. */
function drawMerging(
  dr: GameDrawing,
  ds: CardsDrawState,
  draw: CardsDraw,
  position: Layers,
  moving: { readonly from: number; readonly into: number },
  animTime: number,
): void {
  const a = ds.layout.places[moving.from];
  const b = ds.layout.places[moving.into];
  const t = Math.min(1, animTime / MERGE_SECONDS);
  const at = {
    x: Math.round(a.x + (b.x - a.x) * t),
    y: Math.round(a.y + (b.y - a.y) * t),
  };
  const look: Look = {
    value: position[draw.cards.layer][moving.from],
    beneath: beneathOf(draw, position, moving.from),
    picked: false,
    dim: false,
    cursor: false,
    ring: false,
    outline: false,
    tone: 0,
  };
  drawCard(dr, ds, moving.from, look, at);
  dr.drawUpdate(ds.layout.span);
  // The frames after the merge repaint every place from scratch.
  ds.shown.fill("", 0, ds.layout.places.length);
}

/** The text of a board of cards: `Target: 952`, where there is one, and the
 * places in their rows, an empty one `-` and a made one with its line
 * beneath in brackets. */
export function cardsText<P extends Layers, B>(
  draw: CardsDraw,
  { board, position }: Pick<PositionState<P, B>, "board" | "position">,
): string {
  const { layer, row, target } = draw.cards;
  const values = position[layer];
  const cell = (c: number): string => {
    if (values[c] === 0) return "-";
    const how = beneathOf(draw, position, c);
    return how === null ? String(values[c]) : `${values[c]} (${how})`;
  };
  const rows: string[] = [];
  for (let c = 0; c < values.length; c += row)
    rows.push(
      Array.from({ length: Math.min(row, values.length - c) }, (_, k) =>
        cell(c + k),
      ).join("  "),
    );
  const head = target === null ? "" : `Target: ${sizeOf(board.dealt, target)}\n`;
  return `${head}${rows.join("\n")}\n`;
}
