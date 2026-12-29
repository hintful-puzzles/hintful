/**
 * A board of cards (`play.cards`): each letter its two stones to choose from,
 * then the one it holds with what it rests on written beneath; then a band that
 * says what to do next, or the clue being worked out; then every clue,
 * numbered, "or" between its stones, each that holds in a ring and each that
 * cannot small and struck through. A clue with one stone left is not marked:
 * finding it is the player's. Nothing is told by color alone.
 *
 * A press changes stones across the whole board, so every frame is painted
 * whole.
 */

import {
  BLACK,
  BLUE,
  BLUE_WASH,
  GRAY_BOLD,
  WHITE,
  YELLOW_WASH,
} from "../../color/colors.ts";
import { cellSurface, GRID_DARK, INK, INSIDE_WASH } from "../../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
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
  cardNumber,
  letterOf,
  mayKeep,
  type Stone,
  SUPPOSED,
  stoneOf,
  usefulCard,
} from "./cards.ts";
import {
  addButton,
  barButtons,
  type CardsLayout,
  cardsLayout,
  middle,
  stoneIn,
  stonesIn,
} from "./geometry.ts";
import { CARD, STONE, TRACED } from "./hint.ts";
import { layoutOf, promptedBy } from "./input.ts";
import { letterName } from "./names.ts";
import { barWords, type Prompted, promptWords, wrapped } from "./prompt.ts";
import { cardsOf, dealtCards, playOf, shownCards } from "./state.ts";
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
const COL_BADGE = FIRST_GAME_SLOT + 9;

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
  out[COL_BADGE] = BLUE;
  return out;
}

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
  text(dr, at, radius * 1.25, white ? COL_BLACK : COL_WHITE, letterName(letterOf(s)));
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
function restsOn(p: CardsPlay, x: number, numberOf: (i: number) => number): string {
  if (p.held[x] === 0) return "";
  if (p.level[x] === 0) return "proved";
  if (p.why[x] !== SUPPOSED) return `by clue ${numberOf(p.why[x])}`;
  return p.guesses.length === 1 ? "your try" : `try ${p.level[x]}`;
}

function paintLetter(
  dr: GameDrawing,
  on: CardsLayout,
  p: CardsPlay,
  x: number,
  numberOf: (i: number) => number,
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
  if (p.held[x] === 0) {
    for (const s of [2 * x, 2 * x + 1])
      paintStone(dr, stoneIn(on, s), Math.round(radius * 0.85), s);
    text(dr, middle(box), Math.round(box.h * 0.32), COL_FAINT, "?");
  } else paintStone(dr, middle(box), radius, stoneOf(x, p.held[x]));
  const under = { x: box.x + box.w / 2, y: Math.round(box.y + box.h * 1.22) };
  const words = restsOn(p, x, numberOf);
  if (words !== "") text(dr, under, Math.round(box.h * 0.32), COL_TEXT, words);
}

function paintStones(dr: GameDrawing, box: Rect, card: Card, p: CardsPlay): void {
  const { at, ors, radius } = stonesIn(box, card);
  for (const o of ors) text(dr, o, Math.round(box.h * 0.3), COL_FAINT, "or");
  for (const [k, s] of card.entries()) {
    const held = p.held[letterOf(s)];
    if (held === 0) paintStone(dr, at[k], radius, s);
    else if (held === (s & 1) + 1) {
      dr.drawCircle(at[k], radius + 2, COL_CARD, COL_TEXT);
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
    /** Whether the player made it: its number is then on a badge. */
    readonly made: boolean;
    readonly fill: number;
    readonly edge: number;
    readonly rim: number;
  },
): void {
  dr.drawRect(box, as.fill);
  drawThickRectOutline(dr, box, as.rim, as.edge);
  const label = {
    x: Math.round(box.x + box.h * 0.36),
    y: Math.round(box.y + box.h / 2),
  };
  if (as.made) {
    const half = Math.round(box.h * 0.3);
    const badge = { x: label.x - half, y: label.y - half, w: 2 * half, h: 2 * half };
    dr.drawRect(badge, COL_BADGE);
  }
  text(dr, label, Math.round(box.h * 0.34), as.made ? COL_WHITE : COL_TEXT, as.label);
  paintStones(dr, box, card, p);
}

/** What to do next, in the band while no clue is being worked out. */
function paintPrompt(dr: GameDrawing, band: Rect, ts: number, words: string): void {
  const lines = wrapped(words, 46);
  const at = middle(band);
  const line = Math.round(ts * 0.44);
  for (const [k, words] of lines.entries())
    text(
      dr,
      { x: at.x, y: Math.round(at.y + (k - (lines.length - 1) / 2) * line) },
      Math.round(ts * 0.36),
      COL_TEXT,
      words,
    );
}

/** The clue being worked out: what it is, its stones, and what a press does.
 * One ready to be added is shown as a clue is, none of it struck: it is what
 * the player has learned. */
function paintBar(dr: GameDrawing, band: Rect, ts: number, on: Prompted): void {
  const { play: p } = on;
  const ready = mayKeep(p);
  dr.drawRect(band, COL_MADE);
  drawThickRectOutline(dr, band, ready ? 3 : 2, COL_TEXT);
  const { over, press } = barWords(on);
  const size = Math.round(ts * 0.38);
  paintPrompt(dr, { ...band, h: Math.round(band.h * 0.58) }, ts, over);
  const row = {
    x: band.x,
    y: Math.round(band.y + band.h * 0.58),
    w: Math.round(band.w * 0.55),
    h: Math.round(band.h * 0.38),
  };
  const open = { ...p, held: p.held.map(() => 0) };
  paintStones(dr, row, p.work ?? [], ready ? open : p);
  const { next, skip } = barButtons(band);
  const buttons: [Rect, string][] = ready
    ? [[addButton(band), press]]
    : [
        [next, press],
        [skip, "Skip"],
      ];
  for (const [box, words] of buttons) {
    dr.drawRect(box, COL_CARD);
    drawThickRectOutline(dr, box, 2, COL_TEXT);
    text(dr, middle(box), size, COL_TEXT, words);
  }
}

/** How card `i` is drawn: `picked` is the first of two to combine, and the card
 * that broke and the one combined last are those the band speaks of. Neither is
 * marked as an error: a card that breaks is what the player was after. */
function cardLook(
  cards: readonly Card[],
  p: CardsPlay,
  i: number,
  number: number,
  picked: number,
) {
  const made = i >= cards.length - p.made.length;
  const spoken = i === p.broke || i === p.swapped?.card;
  const told = made ? COL_MADE : COL_CARD;
  return {
    label: String(number),
    made,
    fill: i === picked ? COL_GUESSED : usefulCard(cards, p, i) ? told : COL_BACKGROUND,
    edge: spoken ? COL_TEXT : COL_EDGE,
    rim: i === picked || spoken ? 3 : 1,
  };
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
  const numberOf = (i: number) => cardNumber(dealtCards(module, b), p, i);
  for (let x = 0; x < p.held.length; x++) {
    const lit = flash.win(x);
    paintLetter(dr, on, p, x, numberOf, lit === WIN_NONE ? null : winSlot(lit));
  }
  const heading = (at: Point, words: string) =>
    text(dr, at, Math.round(ts * 0.36), COL_TEXT, words);
  heading(on.lettersHeading, "Prove each letter's color");
  heading(on.cardsHeading, "Clues: at least one on each must hold");
  const prompted = promptedBy(module, b, ui);
  if (p.work === null) paintPrompt(dr, on.traced, ts, promptWords(prompted));
  else paintBar(dr, on.traced, ts, prompted);
  const cards = cardsOf(module, b);
  for (const i of shownCards(module, b)) {
    const box = on.card(i);
    if (box !== null)
      paintCard(
        dr,
        box,
        cards[i],
        p,
        cardLook(cards, p, i, numberOf(i), cardsUi.of(ui).picked),
      );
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
  const cardBox = ({ x }: Point) =>
    x === TRACED.x ? addButton(on.traced) : on.card(x);
  const outlined = [
    ...marks.of("outline", CELL).map(({ x }) => on.letter(x)),
    ...marks.of("outline", CARD).map(cardBox),
  ];
  for (const box of outlined)
    if (box !== null) drawThickRectOutline(dr, box, 4, COL_HINT_OUTLINE);
  for (const { x } of marks.of("ring", STONE)) {
    const at = stoneIn(on, x);
    const r = Math.round(on.letter(0).h * 0.42);
    const box = { x: at.x - r, y: at.y - r, w: 2 * r, h: 2 * r };
    dr.drawRing(box, NOTHING_TO_CLEAR, 4);
  }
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
