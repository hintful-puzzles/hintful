/**
 * Where the text a cell holds is placed in it: a part's clue, its notes and a
 * typed value. A hint's ring goes round what a cell holds, so each place is
 * fitted to the ring's box (`ringTextBox`), and a clue is set as large as a
 * ring can still step round it.
 */

import type { DrawTextOptions, Point, Rect } from "../../contract/types.ts";
import { glyphFont } from "../../render/draw.ts";
import { type MarkBand, ringTextBox, ringThickness } from "../../render/hint-mark.ts";
import { surfaceOf } from "../../render/pieces/painter.ts";
import { ringInterior } from "../../render/pieces/stock.ts";
import { clearOfRises } from "../../render/raised.ts";
import { ringFits, textBox } from "../../render/ring.ts";
import { type NoteSlot, noteGrid } from "../note-taking-cell.ts";
import { type Layout, numberText } from "./geometry.ts";

/** The most notes a cell's ring is fitted round under a clue: the digits,
 * as no board of clues at parts is wider than nine. */
const NOTES_CHECKED = 9;

/** A part's clue's font: a quarter of the tile, from the left. */
const labelFont = (ts: number) =>
  ({
    align: "left",
    baseline: "alphabetic",
    fontType: "variable",
    size: Math.floor(ts / 4),
  }) as const;

export type CellLayout = ReturnType<typeof cellLayoutOf>;

/** The grid `count` features' slots make in a cell, as near square as holds
 * them, filled in reading order: so many across, and so many down. */
export function featureGrid(count: number): { across: number; down: number } {
  const across = Math.ceil(Math.sqrt(count));
  return { across, down: Math.ceil(count / across) };
}

/** A place read off the cell `at` of a board drawn at tile size `ts`, its
 * `walls` `null` where it has none. */
type InCell<Place, More extends readonly unknown[] = []> = (
  ts: number,
  at: readonly [number, number, number],
  walls: number | null,
  ...more: More
) => Place;

/** Layout `lay` with the places of a cell's text, on a board of clues at
 * parts where `labeled`, whose notes have a glyph with a tail where `tailed`;
 * `labelSizes` keeps each clue's size across frames. */
export function cellLayoutOf(
  lay: Layout,
  { labeled, tailed }: { readonly labeled: boolean; readonly tailed: boolean },
  labelSizes: Map<string, number>,
) {
  const { markBand } = lay;

  const labelText: InCell<ReturnType<typeof partClueText>, [text: string]> = (
    ts,
    at,
    walls,
    text,
  ) =>
    partClueText(markBand(ts, at, walls), labelSizes, { ts, walls, text }, (count) =>
      noteSlots(ts, at, walls, count),
    );

  /** On a board of clues at parts, the part of cell `(x, y)` a hint's ring
   * goes round below a clue's line, in every cell, so a clue neither shrinks
   * what a cell holds nor moves it off its neighbors' rows. */
  const belowClue: InCell<ReturnType<typeof belowClueLine>> = (ts, at, walls) =>
    belowClueLine(markBand(ts, at, walls), ts);

  /** The part of cell `(x, y)` its slots fill: inside a hint's band, below
   * a clue's line on a board of clues at parts. */
  const slotArea: InCell<Rect> = (ts, at, walls) =>
    labeled ? belowClue(ts, at, walls) : markBand(ts, at, walls).box;

  /** Where `count` notes go in cell `(x, y)`, in order: the box a hint's
   * ring goes round, so it encloses them all, below a clue's line on a board
   * of clues at parts. In a cell holding a ball (`ringed`, Salad's), inside
   * the ball's ring, as upstream salad.c fits them: smaller than the other
   * cells' notes, against `noteGrid`'s one size a board, since a ball is a
   * mark the player makes and the rule kept would shrink every note on the
   * board to its size. */
  const noteSlots: InCell<NoteSlot[], [count: number, ringed?: boolean]> = (
    ts,
    at,
    walls,
    count,
    ringed = false,
  ) => {
    const area = noteArea(markBand(ts, at, walls), lay.f, ringed, labeled ? ts : null);
    return noteGrid(area, count, tailed);
  };

  /** Where `count` notes drawn as pictures go in cell `(x, y)`, in reading
   * order: square slots filling the cell inside a hint's band, two by two
   * where there are four or fewer, as upstream undead.c draws them. A
   * picture is a piece, not text, so a hint's ring goes round the cell over
   * it, as it goes round any piece, and the box kept clear for text would
   * draw it at three fifths of upstream's size. A board drawn as pictures is
   * never raised, and has no ball. */
  const pictureSlots: InCell<Rect[], [count: number]> = (ts, at, walls, count) =>
    pictureGrid(slotArea(ts, at, walls), count);

  /** Where each of `count` features goes in cell `(x, y)`, in reading order:
   * square slots in a grid as near square as holds them, filling the cell
   * inside a hint's band, as upstream subsets.c's letters fill a cell's
   * block. A ring round one goes round its slot. */
  const featureSlots: InCell<Rect[], [count: number]> = (ts, at, walls, count) =>
    featureRects(slotArea(ts, at, walls), count);

  /** Where a note of a piece pointing `[dx, dy]` goes in cell `(x, y)`: a
   * square a quarter of the cell inside a hint's band, on that side of its
   * middle, as upstream rome.c draws its small arrows. */
  const pointedSlot: InCell<Rect, [dir: readonly [number, number]]> = (
    ts,
    at,
    walls,
    dir,
  ) => pointedRect(slotArea(ts, at, walls), dir);

  /** Where a typed value goes in cell `(x, y)`, its tile at `(tx, ty)`: the
   * middle of the square inside its walls; on a board of clues at parts, the
   * middle of the cell below a clue's line, at half a tile as upstream
   * keen.c's, so a clue never sits under the value. */
  const valueText: InCell<ReturnType<typeof valueAt>, [tx: number, ty: number]> = (
    ts,
    at,
    walls,
    tx,
    ty,
  ) => {
    const { box } = markBand(ts, at, walls);
    return valueAt(box, labeled ? belowClue(ts, at, walls) : null, ts, [tx, ty]);
  };

  return {
    ...lay,
    labelText,
    noteSlots,
    pictureSlots,
    featureSlots,
    pointedSlot,
    valueText,
  };
}

/** Where a part's clue `text` is written in a cell whose hint band is `band`:
 * the top left of the box a hint's ring goes round (upstream keen.c's), as
 * large as the ring steps round it over the notes `notesOf` places. */
function partClueText(
  band: MarkBand,
  labelSizes: Map<string, number>,
  { ts, walls, text }: { ts: number; walls: number | null; text: string },
  notesOf: (count: number) => NoteSlot[],
) {
  const area = ringTextBox(band);
  const place = (size: number) => {
    const options = { ...labelFont(ts), size };
    const ink = textBox({ x: 0, y: 0 }, options, text);
    return { origin: { x: area.x - ink.x, y: area.y - ink.y }, options };
  };
  // Every glyph a clue says inks one width, so its length decides its size.
  const key = `${ts}:${walls}:${text.length}`;
  let size = labelSizes.get(key);
  if (size === undefined) {
    size = labelFont(ts).size;
    while (size > 1 && !ringStepsRound(band, place(size), text, notesOf)) size--;
    labelSizes.set(key, size);
  }
  return place(size);
}

/** The part of a cell below its clue's line, its hint band `band`. */
function belowClueLine(band: MarkBand, ts: number): Rect {
  const area = ringTextBox(band);
  // A clue's digits and signs ink one height whatever they say.
  const line = textBox({ x: 0, y: 0 }, labelFont(ts), "0");
  const top = area.y + line.h + Math.max(1, Math.floor(ts / 32));
  return { ...area, y: top, h: area.y + area.h - top };
}

/** Whether a hint's ring on a cell, centered on it, steps round its clue set
 * at `t`: on the empty cell, and round every count of notes below the clue,
 * which `notesOf` places. A clue of four characters at a small tile, and of
 * five at any, is set smaller until one does. */
function ringStepsRound(
  band: MarkBand,
  t: { origin: Point; options: DrawTextOptions },
  text: string,
  notesOf: (count: number) => NoteSlot[],
): boolean {
  const avoid = [textBox(t.origin, t.options, text)];
  const thickness = ringThickness(band);
  const room = { ...band.box };
  for (let count = 0; count <= NOTES_CHECKED; count++) {
    const enclose = notesOf(count).map(({ origin, options }) =>
      textBox(origin, options, "8"),
    );
    if (ringFits(band.box, { enclose, avoid }, thickness, room, true) === null)
      return false;
  }
  return true;
}

/** The part of a cell its notes fill, its hint band `band`: on a board of
 * clues at parts, of tile size `clued`, below a clue's line; and inside the
 * ball's ring where the cell holds one (`ringed`). */
function noteArea(
  band: MarkBand,
  { threeD, top }: Layout["f"],
  ringed: boolean,
  clued: number | null,
): Rect {
  if (clued !== null) return belowClueLine(band, clued);
  // In 3D, clear of where the tallest value next door reaches in.
  if (threeD) return ringTextBox(band, { within: clearOfRises(band.box, top) });
  if (ringed) return ringTextBox(band, { within: ringInterior(surfaceOf(band.box)) });
  return ringTextBox(band);
}

/** `count` pictures in reading order in `area`: square slots filling it, two
 * by two where there are four or fewer, as upstream undead.c draws them. */
function pictureGrid(area: Rect, count: number): Rect[] {
  const across = Math.max(2, Math.ceil(Math.sqrt(count)));
  const side = Math.floor(Math.min(area.w, area.h) / across);
  const left = area.x + Math.floor((area.w - side * across) / 2);
  const top = area.y + Math.floor((area.h - side * across) / 2);
  return Array.from({ length: count }, (_, j) => ({
    x: left + side * (j % across),
    y: top + side * Math.floor(j / across),
    w: side,
    h: side,
  }));
}

/** `count` features in reading order in `area`: square slots in a grid as
 * near square as holds them ({@link featureGrid}). */
function featureRects(area: Rect, count: number): Rect[] {
  const { across, down } = featureGrid(count);
  const side = Math.floor(Math.min(area.w / across, area.h / down));
  const left = area.x + Math.floor((area.w - side * across) / 2);
  const top = area.y + Math.floor((area.h - side * down) / 2);
  return Array.from({ length: count }, (_, j) => ({
    x: left + side * (j % across),
    y: top + side * Math.floor(j / across),
    w: side,
    h: side,
  }));
}

/** A square a quarter of `area` on side `[dx, dy]` of its middle. */
function pointedRect(area: Rect, [dx, dy]: readonly [number, number]): Rect {
  const side = Math.floor(Math.min(area.w, area.h) / 4);
  const x = area.x + Math.floor(area.w / 2) + dx * Math.floor(area.w / 4);
  const y = area.y + Math.floor(area.h / 2) + dy * Math.floor(area.h / 4);
  return {
    x: x - Math.floor(side / 2),
    y: y - Math.floor(side / 2),
    w: side,
    h: side,
  };
}

/** Where a typed value goes in a cell inside `box`, its tile at `[tx, ty]`:
 * the middle of the square inside its walls; below a clue's line, in `below`,
 * at half a tile as upstream keen.c's, so a clue never sits under it. */
function valueAt(
  box: Rect,
  below: Rect | null,
  ts: number,
  [tx, ty]: readonly [number, number],
): { origin: Point; options: DrawTextOptions } {
  // A wall takes a strip off the side it stands on, so the tile's middle sits
  // off the middle of a square on a part's edge.
  const x = Math.floor(box.x + box.w / 2);
  if (below === null) {
    const { options } = numberText(ts, tx, ty);
    return { origin: { x, y: Math.floor(box.y + box.h / 2) }, options };
  }
  return {
    origin: { x, y: Math.floor(below.y + below.h / 2) },
    options: glyphFont(Math.floor(ts / 2)),
  };
}
