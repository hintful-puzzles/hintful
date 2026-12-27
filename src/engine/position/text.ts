/** A planning game's plain-text board, from what its description draws. */

import { boxedGridText, gridText } from "../board/grid-text.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import { cardsText } from "./cards-draw.ts";
import { cellsText } from "./cells-draw.ts";
import type { RopesDraw } from "./hooked-ropes/draw.ts";
import { taskOf } from "./hooked-ropes/layers.ts";
import type { PositionDraw } from "./look.ts";
import { moversText } from "./movers-draw.ts";
import { pathLetter } from "./paths.ts";
import type { PiecesDraw } from "./pieces.ts";
import { membersOf } from "./render.ts";
import type { TubesDraw } from "./tubes-draw.ts";

/** How many characters a cell that shows its diagram takes each way, the rule
 * on its top or left among them. */
const PITCH = 4;

/** Which way a tile's top faces, a quarter turn to the left at a time. */
const ARROWS = "^<v>";

/** The boards that lie on no rows, which have no text format. */
const UNLINED = ["network", "tiling", "points", "sticks"] as const;

const unlined = (
  draw: PositionDraw,
): draw is {
  [K in (typeof UNLINED)[number]]: Extract<PositionDraw, Record<K, unknown>>;
}[(typeof UNLINED)[number]] => UNLINED.some((kind) => kind in draw);

/** Each tile's number, in columns, the hole blank, and where tiles are
 * `turned`, an arrow after each the way its top faces (upstream twiddle.c's,
 * where there are four ways), else its letter; nothing for a network, a
 * tiling, points or sticks, which lie on no rows.
 * Pieces are {@link piecesText}, a path's cells are the letters its desc
 * has, a colored square is its value, and cards are {@link cardsText}. Of a pair, the glyph of each cell's value; or, with a `diagram`, each cell three characters square
 * between rules, its glyph at each member within a step. */
export function positionText<P extends Layers, B>(
  draw: PositionDraw,
  { board, position }: PositionState<P, B>,
  turned: { readonly layer: string; readonly letters: string } | null = null,
  lost = false,
): string | null {
  const { w, h } = board;
  if (unlined(draw)) return null;
  if ("cards" in draw) return cardsText(draw, { board, position });
  if ("tiles" in draw) {
    const { layer, hole } = draw.tiles;
    const text = Array.from(position[layer], (v) => (v === hole ? "" : String(v)));
    const wide = Math.max(...text.map((t) => t.length));
    const faces =
      turned === null ? null : turned.letters.length === 4 ? ARROWS : turned.letters;
    const faced = (c: number): string =>
      faces === null || turned === null ? "" : faces[position[turned.layer][c]];
    return gridText(w, h, (x, y) => text[y * w + x].padStart(wide) + faced(y * w + x), {
      across: " ",
      finalNewline: false,
    });
  }
  if ("pieces" in draw) return piecesText(draw, w, h, position);
  if ("discs" in draw && draw.discs.numbered === true)
    return numbersText(position[draw.discs.layer], draw.discs.hole, w, h);
  if ("colors" in draw || "discs" in draw) {
    const values = position["colors" in draw ? draw.colors.layer : draw.discs.layer];
    return gridText(w, h, (x, y) => String(values[y * w + x]));
  }
  if ("cells" in draw) return cellsText(draw, w, h, position, lost);
  if ("movers" in draw) return moversText(draw, w, h, position);
  if ("ropes" in draw) return ropesText(draw, w, h, position);
  if ("tubes" in draw) return tubesText(draw, w, h, position);
  if ("paths" in draw) {
    const { paths } = draw;
    return gridText(w, h, (x, y) => {
      const c = y * w + x;
      return position[paths.paths][c] === 0 ? "." : pathLetter(paths, position, c);
    });
  }
  const { pair, diagram } = draw;
  const glyph = (c: number): string => pair.glyphs[position[pair.layer][c] ? 1 : 0];
  if (diagram === undefined) return gridText(w, h, (x, y) => glyph(y * w + x));
  return gridText(w * PITCH + 1, h * PITCH + 1, (tx, ty) => {
    const inX = tx % PITCH;
    const inY = ty % PITCH;
    if (inX === 0) return inY === 0 ? "+" : "|";
    if (inY === 0) return "-";
    const x = (tx - inX) / PITCH;
    const y = (ty - inY) / PITCH;
    return marked(board, diagram, x, y, inX - 2, inY - 2) ? glyph(y * w + x) : " ";
  });
}

/** Numbers in columns, a dot where a square is empty. */
function numbersText(
  values: ArrayLike<number>,
  hole: number,
  w: number,
  h: number,
): string {
  const text = Array.from(values, (v) => (v === hole ? "." : String(v)));
  const wide = Math.max(...text.map((t) => t.length));
  return gridText(w, h, (x, y) => text[y * w + x].padStart(wide), { across: " " });
}

/** A peg as its rope's letter, from `a`, and an empty hole a dot; where ropes
 * have sockets, a socket's rope after it as a capital; and where ends are fixed,
 * a star after one. A space splits holes of more than one character. */
function ropesText(
  { ropes }: RopesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const pegs = position[ropes.pegs];
  const { homes } = taskOf(ropes, position);
  const fixed = ropes.fixed === undefined ? [] : [...position[ropes.fixed]];
  const holds = fixed.some((v) => v === 1);
  const hole = (c: number): string => {
    const v = pegs[c];
    const peg = v === 0 ? "." : String.fromCharCode(97 + ((v - 1) >> 1));
    const home = homes?.[c] ?? -1;
    const socket = home < 0 ? " " : String.fromCharCode(65 + home);
    return `${peg}${homes === null ? "" : socket}${holds ? (fixed[c] === 1 ? "*" : " ") : ""}`;
  };
  const across = homes === null && !holds ? "" : " ";
  return gridText(w, h, (x, y) => hole(y * w + x), { across });
}

/** A ball as its color's letter, from `a`, and an empty slot a dot, the
 * mouths, or where strings are tied, on top. */
function tubesText(
  { tubes }: TubesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const values = position[tubes.layer];
  return gridText(
    w,
    h,
    (x, y) => {
      const v = values[y * w + x];
      return v === 0 ? "." : String.fromCharCode(96 + v);
    },
    { finalNewline: false },
  );
}

/** Each cell filled as what stands on it, `*` the main piece, `%` another,
 * `#` a wall, with a rule wherever two pieces, or a piece, the wall and the
 * floor, meet (upstream slide.c's `board_text_format`). */
function piecesText(
  { pieces: { layer, main, wall } }: PiecesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const FLOOR = 0;
  const WALL = -1;
  const OUTSIDE = -2;
  /** The piece at `(x, y)`, or which of the others is there. */
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return OUTSIDE;
    const c = y * w + x;
    if (position[layer][c] !== 0) return position[layer][c];
    return wall !== undefined && position[wall][c] === 1 ? WALL : FLOOR;
  };
  const fill = (v: number): string =>
    v === FLOOR ? " " : v === WALL ? "#" : v === main ? "*" : "%";
  return boxedGridText(w, h, {
    cell: (x, y) => fill(at(x, y)),
    left: (x, y) => (at(x - 1, y) === at(x, y) ? fill(at(x, y)) : "|"),
    top: (x, y) => (at(x, y - 1) === at(x, y) ? fill(at(x, y)) : "-"),
    corner: (x, y) => {
      const [nw, sw] = [at(x - 1, y - 1), at(x - 1, y)];
      const [ne, se] = [at(x, y - 1), at(x, y)];
      if (nw === sw && ne === se) return nw === ne ? fill(nw) : "|";
      return nw === ne && sw === se ? "-" : "+";
    },
  });
}

/** Whether the cell `(dx, dy)` from `(x, y)` is on the board and in its set. */
function marked<B>(
  board: PositionBoard<B>,
  diagram: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
): boolean {
  const { w, h } = board;
  if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) return false;
  return membersOf(board, diagram, y * w + x).includes((y + dy) * w + x + dx);
}
