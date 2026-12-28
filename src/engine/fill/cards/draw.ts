/**
 * A board of cards (`play.cards`): each letter two stones, black and white, the
 * one it holds whole and the other faint, with what it rests on written
 * beneath; then the card being traced; then every card, numbered, each stone
 * that is right in a ring of its own and each that is wrong small and struck
 * through. A card with one stone left is not marked: finding it is the
 * player's. Nothing is told by color alone: a stone is filled or hollow, and a
 * proved letter is boxed and says so.
 *
 * A press changes stones across the whole board, so every frame is painted
 * whole.
 */

import { BLACK, BLUE_WASH, GRAY_BOLD, WHITE, YELLOW_WASH } from "../../color/colors.ts";
import {
  cellSurface,
  ERROR_WASH,
  GRID_DARK,
  INK,
  INSIDE_WASH,
} from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { CELL, stepMarks } from "../../contract/hint-words.ts";
import type { Color, Point, Rect } from "../../contract/types.ts";
import { drawThickRectOutline } from "../../render/draw.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { WIN_NONE, winSlot } from "../../render/win-wave.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { paramSpaceOf } from "../board.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillFrame, FillRender } from "../render.ts";
import {
  type Card,
  type CardsPlay,
  letterOf,
  mayKeep,
  type Stone,
  SUPPOSED,
} from "./cards.ts";
import { type CardsLayout, cardsLayout, stoneIn, stonesIn } from "./geometry.ts";
import { CARD, TRACED } from "./hint.ts";
import { layoutOf } from "./input.ts";
import { cardsOf, playOf, shownCards, usefulCard } from "./state.ts";
import { cardsUi } from "./ui.ts";

const PREFERRED_TILE_SIZE = 44;

const COL_CARD = FIRST_GAME_SLOT;
export const COL_BLACK = FIRST_GAME_SLOT + 1;
export const COL_WHITE = FIRST_GAME_SLOT + 2;
const COL_EDGE = FIRST_GAME_SLOT + 3;
export const COL_TEXT = FIRST_GAME_SLOT + 4;
const COL_PROVED = FIRST_GAME_SLOT + 5;
const COL_FAINT = FIRST_GAME_SLOT + 6;
const COL_GUESSED = FIRST_GAME_SLOT + 7;
const COL_MADE = FIRST_GAME_SLOT + 8;
const COL_BROKEN = FIRST_GAME_SLOT + 9;

function cardsPalette(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_CARD] = cellSurface(background);
  out[COL_BLACK] = BLACK;
  out[COL_WHITE] = WHITE;
  out[COL_EDGE] = GRID_DARK;
  out[COL_TEXT] = INK;
  out[COL_PROVED] = INSIDE_WASH;
  out[COL_FAINT] = GRAY_BOLD;
  out[COL_GUESSED] = YELLOW_WASH;
  out[COL_MADE] = BLUE_WASH;
  out[COL_BROKEN] = ERROR_WASH;
  return out;
}

const nameOf = (s: Stone): string => String.fromCharCode(65 + letterOf(s));

function text(
  dr: GameDrawing,
  at: Point,
  size: number,
  color: number,
  words: string,
): void {
  dr.drawText(
    at,
    { align: "center", baseline: "mathematical", fontType: "variable", size },
    color,
    words,
  );
}

/** Stone `s` with its letter, at `radius`. */
function paintStone(dr: GameDrawing, at: Point, radius: number, s: Stone): void {
  const white = (s & 1) === 1;
  dr.drawCircle(at, radius, white ? COL_WHITE : COL_BLACK, COL_EDGE);
  text(dr, at, radius * 1.25, white ? COL_BLACK : COL_WHITE, nameOf(s));
}

/** A stone that is not its letter's: small, and struck through beneath its
 * letter, which stays readable: tracing back asks for it. */
function paintWrong(dr: GameDrawing, at: Point, radius: number, s: Stone): void {
  const r = Math.round(radius * 0.72);
  const d = Math.round(radius * 0.95);
  const across = (color: number, thick: number) =>
    dr.drawLine(
      { x: at.x - d, y: at.y + d },
      { x: at.x + d, y: at.y - d },
      color,
      thick,
    );
  across(COL_FAINT, 3);
  paintStone(dr, at, r, s);
}

/** What letter `x` rests on, in words. */
function restsOn(p: CardsPlay, x: number): string {
  if (p.held[x] === 0) return "";
  if (p.level[x] === 0) return "proved";
  return p.why[x] === SUPPOSED ? `guess ${p.level[x]}` : `by card ${p.why[x] + 1}`;
}

function paintLetter(
  dr: GameDrawing,
  on: CardsLayout,
  p: CardsPlay,
  x: number,
  slot: number | null,
): void {
  const box = on.letter(x);
  const proved = p.held[x] !== 0 && p.level[x] === 0;
  dr.drawRect(
    box,
    slot ?? (proved ? COL_PROVED : p.held[x] === 0 ? COL_CARD : COL_GUESSED),
  );
  drawThickRectOutline(dr, box, proved ? 3 : 1, proved ? COL_TEXT : COL_EDGE);
  const radius = Math.round(box.h * 0.38);
  for (const s of [2 * x, 2 * x + 1]) {
    const at = stoneIn(on, s);
    if (p.held[x] === 0) paintStone(dr, at, Math.round(radius * 0.85), s);
    else if (p.held[x] === (s & 1) + 1) paintStone(dr, at, radius, s);
    else dr.drawCircle(at, Math.round(radius * 0.25), COL_FAINT, COL_FAINT);
  }
  const under = { x: box.x + box.w / 2, y: Math.round(box.y + box.h * 1.22) };
  const words = restsOn(p, x);
  if (words !== "") text(dr, under, Math.round(box.h * 0.32), COL_TEXT, words);
}

function paintStones(dr: GameDrawing, box: Rect, card: Card, p: CardsPlay): void {
  const { at, radius } = stonesIn(box, card);
  for (const [k, s] of card.entries()) {
    const held = p.held[letterOf(s)];
    if (held === 0) paintStone(dr, at[k], radius, s);
    else if (held === (s & 1) + 1) {
      dr.drawCircle(at[k], radius + 3, COL_CARD, COL_TEXT);
      paintStone(dr, at[k], radius, s);
    } else paintWrong(dr, at[k], radius, s);
  }
}

/** A card and its label. One with no more to say is filled as the board is. */
function paintCard(
  dr: GameDrawing,
  box: Rect,
  card: Card,
  p: CardsPlay,
  as: {
    readonly label: string;
    readonly fill: number;
    readonly edge: number;
    readonly rim: number;
  },
): void {
  dr.drawRect(box, as.fill);
  drawThickRectOutline(dr, box, as.rim, as.edge);
  const label = {
    x: Math.round(box.x + box.h * 0.3),
    y: Math.round(box.y + box.h / 2),
  };
  text(dr, label, Math.round(box.h * 0.34), COL_TEXT, as.label);
  paintStones(dr, box, card, p);
}

function redrawCards(
  module: FillModule,
  dr: GameDrawing,
  ts: number,
  { state: b, ui, flash, hint }: FillFrame,
): void {
  const on = layoutOf(module, b, ts);
  const p = playOf(b);
  const board = { x: 0, y: 0, ...on.size };
  dr.drawRect(board, COL_BACKGROUND);
  for (let x = 0; x < p.held.length; x++) {
    const lit = flash.win(x);
    paintLetter(dr, on, p, x, lit === WIN_NONE ? null : winSlot(lit));
  }
  if (p.work !== null)
    paintCard(dr, on.traced, p.work, p, {
      label: "",
      fill: mayKeep(p) ? COL_MADE : COL_BROKEN,
      edge: mayKeep(p) ? COL_TEXT : COL_ERROR,
      rim: 3,
    });
  if (p.work !== null) {
    const { x, y, w, h } = on.traced;
    const at = { x: Math.round(x + w * 0.8), y: Math.round(y + h / 2) };
    text(dr, at, Math.round(h * 0.34), COL_TEXT, mayKeep(p) ? "keep this" : "broken");
  }
  const cards = cardsOf(module, b);
  const { picked } = cardsUi.of(ui);
  const dealt = cards.length - p.made.length;
  for (const i of shownCards(module, b)) {
    const box = on.card(i);
    if (box === null) continue;
    paintCard(dr, box, cards[i], p, {
      label: String(i + 1),
      fill: !usefulCard(cards, p, i) ? COL_BACKGROUND : i < dealt ? COL_CARD : COL_MADE,
      edge: i === picked ? COL_CURSOR : COL_EDGE,
      rim: i === picked ? 4 : 1,
    });
  }
  paintMarks(dr, on, stepMarks(hint));
  paintCursor(dr, on, b, ui.cursor.visible ? ui.cursor.x : -1);
  dr.drawUpdate(board);
}

/** The step's rings and outlines, round letters and round cards. */
function paintMarks(
  dr: GameDrawing,
  on: CardsLayout,
  marks: ReturnType<typeof stepMarks>,
): void {
  const cardBox = ({ x }: Point) => (x === TRACED.x ? on.traced : on.card(x));
  const outlined = [
    ...marks.of("outline", CELL).map(({ x }) => on.letter(x)),
    ...marks.of("outline", CARD).map(cardBox),
  ];
  for (const box of outlined)
    if (box !== null) drawThickRectOutline(dr, box, 4, COL_HINT_OUTLINE);
  const ringed = [
    ...marks.of("ring", CELL).map(({ x }) => on.letter(x)),
    ...marks.of("ring", CARD).map(cardBox),
  ];
  for (const box of ringed) if (box !== null) dr.drawRing(box, NOTHING_TO_CLEAR, 4);
}

function paintCursor(dr: GameDrawing, on: CardsLayout, b: FillBoard, x: number): void {
  const traced = 2 * b.values.length;
  if (x < 0) return;
  if (x < traced) {
    const at = stoneIn(on, x);
    const r = Math.round(on.letter(0).h * 0.44);
    for (const d of [0, 1, 2]) dr.drawCircle(at, r + d, -1, COL_CURSOR);
    return;
  }
  const box = x === traced ? on.traced : on.card(x - traced - 1);
  if (box !== null) drawThickRectOutline(dr, box, 3, COL_CURSOR);
}

export function cardsRender(module: FillModule): FillRender {
  return {
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: () => 0,
    gap: () => 0,
    computeSize: (p, ts) =>
      cardsLayout(paramSpaceOf(module, p).cells.length, [], ts).size,
    colors: cardsPalette,
    newDrawState: (_, tileSize) => bareDrawState(tileSize, new TileCache(0)),
    ...NO_MARGINS,
    keySwatch: () => null,
    redraw: (dr, ds, frame) => redrawCards(module, dr, ds.tileSize, frame),
  };
}
