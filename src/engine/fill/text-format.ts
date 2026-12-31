/**
 * A fill game's board printed as text: a box-drawn grid of each cell's glyph,
 * or of each edge's on an answer on the edges, with the clues round it.
 */

import { boxedGridText } from "../board/grid-text.ts";
import { entryOf } from "../contract/entry-of.ts";
import {
  EDGE_VALUE_PAINTERS,
  type EdgeValuePainter,
} from "../render/pieces/edge-value.ts";
import type { ValuePainterName } from "../render/pieces/index.ts";
import { clueAt, listAt, perPlace } from "../solve/describe-runtime.ts";
import type { AnswerReading } from "./answer.ts";
import type { FillBoard } from "./board.ts";
import { listOf, listsOf, partitionOrNull } from "./clues.ts";
import { discClueAt, signedText } from "./discs.ts";
import { BALL_GLYPH } from "./glyphs.ts";
import { type FillPlay, isLineValue } from "./play.ts";
import { probedText } from "./probe/probe.ts";
import { slotClueAt } from "./slots.ts";
import { marginClueAt } from "./value-margin.ts";

/** The name of the edge painter value `v` is drawn by: its `paint`, or the
 * arrow its way round where the board's lines run one way. */
export function edgePaintOf(
  play: FillPlay,
  v: number,
  paint: ValuePainterName,
): ValuePainterName {
  if (play.trace?.back === undefined || !isLineValue(play, v)) return paint;
  return v === play.primary ? "arrow" : "arrowBack";
}

/** Each value an edge may hold, its text, by its edge painter. */
export function edgeTextOf(play: FillPlay): Readonly<Record<number, EdgeValuePainter>> {
  return Object.fromEntries(
    Object.entries(play.values ?? {}).map(([v, { paint }]) => {
      const name = edgePaintOf(play, Number(v), paint);
      const painter = entryOf<EdgeValuePainter>(EDGE_VALUE_PAINTERS, name);
      if (painter === null) throw new Error(`play: no edge painter ${name}`);
      return [Number(v), painter];
    }),
  );
}

/**
 * A box-drawn grid of each cell's glyph, `.` where it is open, with each
 * line clue in a box past the line's end: a row's on the right and a
 * column's below, and the box at their corner left open. A clue at a part
 * is printed after the row of the part's first cell, left to right, since a
 * clue such as `720×` is wider than a cell.
 */
export function textFormat(reading: AnswerReading, board: FillBoard): string {
  const grid = withBeneath(
    reading,
    board,
    withValueMargins(
      reading,
      board,
      withSlotClues(
        reading,
        board,
        withDiscClues(
          reading,
          board,
          withPartClues(reading, board, gridFormat(reading, board)),
        ),
      ),
    ),
  );
  const kinds = reading.lineLists ?? [];
  if (kinds.length === 0) return grid;
  const { w, h, dealt } = board;
  const listOfLine = (k: number): number[] => {
    for (const kind of kinds) {
      const l = listAt(listsOf(dealt, kind), k);
      if (l !== null) return Array.from(l);
    }
    return [];
  };
  // Each column's numbers bottom-aligned over its cell, a cell's text being
  // three characters after a one-character wall.
  const columns = Array.from({ length: w }, (_, x) => listOfLine(h + x));
  const tall = Math.max(0, ...columns.map((l) => l.length));
  const above = Array.from({ length: tall }, (_, r) =>
    columns
      .map((l) => {
        const i = r - (tall - l.length);
        return i >= 0 ? String(l[i]).padStart(3).padEnd(4) : "    ";
      })
      .join("")
      .trimEnd(),
  );
  // The grid's lines alternate a wall and a row of cells.
  const lines = grid.split("\n").map((line, i) => {
    const row = i % 2 === 1 && (i - 1) / 2 < h ? listOfLine((i - 1) / 2) : [];
    return row.length === 0 ? line : `${line} ${row.join(" ")}`;
  });
  return [...above.map((l) => ` ${l}`), ...lines].join("\n");
}

/** `grid` with what it draws beneath it: the row of counts, each record its
 * value's glyph, a colon and its count (upstream undead.c's `G: 4 V: 2
 * Z: 3`), or the list. */
function withBeneath(reading: AnswerReading, board: FillBoard, grid: string): string {
  const records = reading.records?.(board) ?? [];
  const glyphs = reading.glyphs(board);
  const glyph = (v: number): string => (glyphs[v] ?? String(v)).trim();
  const listed = (reading.list?.(board) ?? []).map((r) =>
    Array.from(r, glyph).join(""),
  );
  if (records.length === 0 && listed.length === 0) return grid;
  const lines =
    records.length > 0
      ? [records.map((r) => `${glyph(r.value)}: ${r.count}`).join(" ")]
      : listLines(listed);
  return `${grid.replace(/\n$/, "")}\n\n${lines.join("\n")}\n`;
}

/** The list's records, `texts`, a line for each length, upstream
 * crossing.c's `3: 123,456,`: a list is held sorted by length. */
function listLines(texts: readonly string[]): string[] {
  const lines: string[] = [];
  let length = -1;
  for (const t of texts) {
    if (t.length !== length) lines.push(`${t.length}: `);
    length = t.length;
    lines[lines.length - 1] += `${t},`;
  }
  return lines;
}

/** `grid` with the clues one a value at its lines before them, as the board
 * draws them: a column's a line a value above it, each over the middle of
 * its cell, and a row's a column a value before it. Each value heads its
 * row of the columns' clues at the end of the line, and the last line,
 * which the corner shares, heads each column of the rows' clues (upstream
 * abcd.c's `game_text_format`). A hidden clue's place is blank. */
function withValueMargins(
  reading: AnswerReading,
  board: FillBoard,
  grid: string,
): string {
  const margins = reading.valueMargins;
  if (margins === undefined) return grid;
  const { w, h } = board;
  const { start, end } = margins.sides(board);
  const n = start.length;
  const clue = (line: number, v: number): string => {
    const at = marginClueAt(margins.kinds, board, perPlace(line, v));
    return at === null ? "" : String(at.v);
  };
  const glyphs = reading.glyphs(board);
  const heading = (v: number): string => (glyphs[v] ?? String(v)).trim();
  // A column of the rows' clues is as wide as its widest text and a space.
  let width = 2;
  for (let line = 0; line < w + h; line++)
    for (const v of [...start, ...end])
      width = Math.max(width, clue(line, v).length + 1, heading(v).length + 1);
  // A cell's text is three characters after a one-character wall.
  const columns = (v: number): string =>
    Array.from({ length: w }, (_, x) => {
      const t = clue(h + x, v);
      return ` ${t.length === 1 ? ` ${t} ` : t.padEnd(3)}`;
    }).join("");
  const above = start.map((v, i) => {
    const heads =
      i === n - 1
        ? start.map((u) => heading(u).padEnd(width)).join("")
        : `${" ".repeat((n - 1) * width)}${heading(v).padEnd(width)}`;
    return `${heads}${columns(v)}`.trimEnd();
  });
  // The values past the end head their rows of the columns' clues after
  // them, the first line, which the corner shares, heading each column of
  // the rows' clues too.
  const below = end.map((v, j) =>
    `${" ".repeat(n * width)}${columns(v)}  ${j === 0 ? end.map(heading).join(" ") : heading(v)}`.trimEnd(),
  );
  // The grid's lines alternate a wall and a row of cells.
  const lines = grid
    .trimEnd()
    .split("\n")
    .map((line, i) => {
      const row = (i - 1) / 2;
      if (i % 2 === 0 || row >= h) return `${" ".repeat(n * width)}${line}`;
      const after = end.map((v) => ` ${clue(row, v)}`).join("");
      return `${start.map((v) => clue(row, v).padEnd(width)).join("")}${line}${after}`.trimEnd();
    });
  return `${[...above, ...lines, ...below].join("\n")}\n`;
}

/** `grid` in a rim of the clues at its slots: each column's above and below
 * the middle of its cell, and each row's before and after it, a clue's
 * place blank where it has none. */
function withSlotClues(reading: AnswerReading, board: FillBoard, grid: string): string {
  const off = reading.off?.(board) ?? new Set();
  const kinds = (reading.slotClues ?? []).filter((k) => !off.has(String(k)));
  if (kinds.length === 0) return grid;
  const { w, h } = board;
  const glyphs = reading.glyphs(board);
  const clue = (s: number): string => {
    const at = slotClueAt(kinds, board, s);
    if (at === null) return " ";
    if (reading.probed?.kind === at.kind)
      return probedText(reading.probed, board, s) ?? " ";
    return reading.glyphClues?.includes(at.kind) === true
      ? (glyphs[at.v] ?? String(at.v)).trim()
      : String(at.v);
  };
  // A cell's text is three characters after a one-character wall, so a
  // column's middle is two past its wall, behind the rows' two-character
  // margin.
  const across = (first: number): string =>
    `  ${Array.from({ length: w }, (_, x) => `  ${clue(first + x)} `).join("")}`.trimEnd();
  // The grid's lines alternate a wall and a row of cells.
  const lines = grid
    .trimEnd()
    .split("\n")
    .map((line, i) =>
      i % 2 === 1 && (i - 1) / 2 < h
        ? `${clue(2 * w + (i - 1) / 2)} ${line} ${clue(2 * w + h + (i - 1) / 2)}`.trimEnd()
        : `  ${line}`,
    );
  return `${[across(0), ...lines, across(w)].join("\n")}\n`;
}

/** `grid` with the clues on its discs. At corners, each wall line inside it
 * is followed by the clues at the corners on that line, left to right, `.`
 * at one without a clue: a clue such as `12+` is wider than the `+` it stands
 * for. At points, a number of one character takes its point's place on the
 * wall line. */
function withDiscClues(reading: AnswerReading, board: FillBoard, grid: string): string {
  const { discClues } = reading;
  if (discClues === undefined) return grid;
  const { w, h } = board;
  const text = (k: number): string | null => {
    const at = discClueAt(discClues.kinds, board, k);
    if (at === null) return null;
    const [least, most] = discClues.range(at.kind, board);
    return signedText(discClues.signs[at.kind] ?? null, at.v, least, most);
  };
  // The grid's lines alternate a wall and a row of cells; points and corners
  // lie on the walls, a cell's width apart.
  return grid
    .split("\n")
    .map((line, i) => {
      const y = i / 2;
      if (i % 2 === 1 || y > h) return line;
      if (discClues.place === "points") {
        const chars = [...line.padEnd(4 * w + 1)];
        for (let x = 0; x <= w; x++) {
          const t = text(y * (w + 1) + x);
          if (t !== null) chars[4 * x] = t;
        }
        return chars.join("").trimEnd();
      }
      if (y === 0 || y === h) return line;
      const row = Array.from(
        { length: w - 1 },
        (_, x) => text((y - 1) * (w - 1) + x) ?? ".",
      );
      return `${line} ${row.join(" ")}`;
    })
    .join("\n");
}

/** `grid` with each row's part clues after it: those whose part's first
 * cell is in the row, in the order of those cells. */
function withPartClues(reading: AnswerReading, board: FillBoard, grid: string): string {
  const { partClues, partition } = reading;
  if (partClues === undefined || partition === undefined) return grid;
  const { w, dealt } = board;
  // A board a variation's partition is not dealt on (Solo's cages, Killer's
  // alone) has no part clue.
  const dealtParts = partitionOrNull(dealt, partition);
  if (dealtParts === null) return grid;
  const { cells } = dealtParts;
  const byFirst = new Map<number, string>();
  for (const kind of partClues.kinds) {
    const list = listOf(dealt, kind);
    list.at.forEach((r, k) => {
      byFirst.set(
        cells[r][0],
        signedText(partClues.signs[kind] ?? null, list.v[k], 0, Infinity),
      );
    });
  }
  // The grid's lines alternate a wall and a row of cells.
  return grid
    .split("\n")
    .map((line, i) => {
      if (i % 2 === 0) return line;
      const y = (i - 1) / 2;
      const row = [...byFirst]
        .filter(([c]) => Math.floor(c / w) === y)
        .sort(([a], [b]) => a - b)
        .map(([, text]) => text);
      return row.length === 0 ? line : `${line} ${row.join(" ")}`;
    })
    .join("\n");
}

/** A cell of a board whose answer is on the edges holds no value: only its
 * number, where it has one, after the letter of its frame, or what an extra's
 * mark on it prints. */
function edgeCellText(
  reading: AnswerReading,
  board: FillBoard,
  x: number,
  y: number,
): string {
  const { frames } = reading;
  const { w, dealt } = board;
  const marked = reading.marked?.(board, y * w + x) ?? null;
  if (marked !== null) return marked;
  const f = frames === undefined ? -1 : listOf(dealt, frames.kind).valueAt[y * w + x];
  const framed = f < 0 || frames === undefined ? "" : frames.said[f][0].toUpperCase();
  for (const kind of reading.numbers ?? []) {
    if (kind === frames?.kind) continue;
    const n = listOf(dealt, kind).valueAt[y * w + x];
    if (n >= 0) return `${framed}${reading.numberText?.(kind, n) ?? n}`;
  }
  return framed;
}

/** A wall's text above a cell, stretched to the cell's width: a run of one
 * character repeated, any other centered. */
function stretched(cellWidth: number, t: string): string {
  if (t.length >= cellWidth) return t;
  if (/^(.)\1*$/.test(t)) return t[0].repeat(cellWidth);
  const left = Math.floor((cellWidth - t.length) / 2);
  return `${" ".repeat(left)}${t}`.padEnd(cellWidth);
}

/** The clue at each center, by its point on the half grid: a square's middle,
 * an edge or a corner, `2x` and `2y` at a corner. */
function centerDots(
  { centerClues }: AnswerReading,
  { w, dealt }: FillBoard,
): (hx: number, hy: number) => string | null {
  const dots = new Map<number, string>();
  for (const kind of centerClues?.kinds ?? []) {
    const list = listOf(dealt, kind);
    const least = centerClues?.least[kind] ?? 0;
    list.at.forEach((p, k) => {
      const [hx, hy] = [(p % (2 * w - 1)) + 1, Math.floor(p / (2 * w - 1)) + 1];
      dots.set(hy * (2 * w + 1) + hx, list.v[k] === least ? "o" : "O");
    });
  }
  return (hx, hy) => dots.get(hy * (2 * w + 1) + hx) ?? null;
}

/** Cell `c` of a board whose answer is in its cells: its number, or the glyph
 * of what it holds. */
function cellText(
  reading: AnswerReading,
  { values, dealt }: FillBoard,
  glyphs: ReturnType<AnswerReading["glyphs"]>,
  c: number,
): string {
  // A number on a cell the player fills sits inside the glyph of what the
  // cell holds, where the glyph leaves its middle blank (Singles' `[3]`).
  for (const kind of reading.numbers ?? []) {
    const n = listOf(dealt, kind).valueAt[c];
    if (n < 0) continue;
    const g = glyphs[values[c]];
    return g?.[1] === " " && n < 10 ? `${g[0]}${n}${g[2]}` : ` ${n} `;
  }
  const v = values[c];
  if (v === 0 && reading.ball !== undefined)
    if (listOf(dealt, reading.ball).valueAt[c] >= 0) return ` ${BALL_GLYPH} `;
  return v === 0 ? " . " : (glyphs[v] ?? " ? ");
}

/** The text between cells `(x, y)` and `(x2, y2)` of a board whose answer is
 * on the edges, stretched by `across` where it stands above a cell; `null` on
 * any other board and off the grid. */
function edgeTexter(
  { edges }: AnswerReading,
  board: FillBoard,
  inside: (x: number, y: number) => boolean,
  across: (t: string) => string,
) {
  const sp = edges?.space(board) ?? null;
  return (
    x: number,
    y: number,
    x2: number,
    y2: number,
    way: "beside" | "above",
  ): string | null => {
    if (edges === undefined || sp === null || !inside(x, y) || !inside(x2, y2))
      return null;
    const e = sp.edgeOf(y * board.w + x, y2 * board.w + x2);
    // A wall stands in place of the value the board holds under it.
    if (edges.walled?.(board, e) === true) return way === "beside" ? "#" : across("#");
    const v = board.values[e];
    if (v !== 0)
      return way === "beside" ? edges.text[v][way] : across(edges.text[v][way]);
    return way === "beside" ? " " : across("   ");
  };
}

/** Which squares are on the grid, and which two beside each other have a wall
 * between them. */
function wallsOf(reading: AnswerReading, board: FillBoard) {
  const { w, h } = board;
  // A walled partition's walls alone, where there is one: each cell's part,
  // `-1` off the grid, and a line only between two that differ.
  const parts = reading.walls?.(board) ?? null;
  const part = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? -1 : (parts?.[y * w + x] ?? 0);
  // Between two cells of a gapped board, its gap's clue in place of a wall.
  const { gap } = reading;
  const inside = (x: number, y: number): boolean => part(x, y) >= 0;
  const walled = (x: number, y: number, x2: number, y2: number): boolean =>
    gap !== undefined
      ? !inside(x, y) || !inside(x2, y2)
      : parts === null || part(x, y) !== part(x2, y2);
  return { inside, walled };
}

/** {@link textFormat}'s grid: each cell and each line clue. */
function gridFormat(reading: AnswerReading, board: FillBoard): string {
  const { w, h, dealt } = board;
  const glyphs = reading.glyphs(board);
  const margin = reading.lineClues.length > 0 ? 1 : 0;
  const clue = (line: number): string => {
    for (const kind of reading.lineClues) {
      const v = clueAt(listOf(dealt, kind), line);
      if (v >= 0) return v >= 100 ? `${v}` : v >= 10 ? `${v} ` : ` ${v} `;
    }
    return "   ";
  };
  const { gap } = reading;
  const { inside, walled } = wallsOf(reading, board);
  // Between two cells of a board whose answer is on the edges, the edge's
  // value, blank where it is open.
  const { edges } = reading;
  const edgeCell = (x: number, y: number): string => edgeCellText(reading, board, x, y);
  // Every column as wide as the widest number, so a row of two-digit
  // numbers lines up with one of single digits.
  let cellWidth = 3;
  if (edges !== undefined)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        cellWidth = Math.max(cellWidth, edgeCell(x, y).length + 2);
  const across = (t: string): string => stretched(cellWidth, t);
  const edgeText = edgeTexter(reading, board, inside, across);
  const between = (x: number, y: number, x2: number, y2: number): string | null =>
    gap !== undefined && inside(x, y) && inside(x2, y2)
      ? gap(board, y * w + x, y2 * w + x2)
      : null;
  const dotAt = centerDots(reading, board);
  return boxedGridText(w + margin, h + margin, {
    corner: (x, y) =>
      margin && x === w + 1 && y === h + 1
        ? ""
        : (dotAt(2 * x, 2 * y) ??
          (walled(x - 1, y - 1, x, y - 1) ||
          walled(x - 1, y, x, y) ||
          walled(x - 1, y - 1, x - 1, y) ||
          walled(x, y - 1, x, y)
            ? "+"
            : " ")),
    top: (x, y) => {
      if (margin && y === h + 1 && x === w) return "   ";
      const dot = dotAt(2 * x + 1, 2 * y);
      if (dot !== null) return across(` ${dot} `);
      const g = between(x, y - 1, x, y);
      if (g !== null) return ` ${g} `;
      const e = edgeText(x, y - 1, x, y, "above");
      if (e !== null) return e;
      return across(walled(x, y - 1, x, y) ? "---" : "   ");
    },
    left: (x, y) => {
      if (margin && x === w + 1 && y === h) return " ";
      return (
        dotAt(2 * x, 2 * y + 1) ??
        between(x - 1, y, x, y) ??
        edgeText(x - 1, y, x, y, "beside") ??
        (walled(x - 1, y, x, y) ? "|" : " ")
      );
    },
    cell: (x, y) => {
      if (x === w && y === h) return "   ";
      // A row's line is its index; a column's comes after the rows.
      if (x === w) return clue(y);
      if (y === h) return clue(h + x);
      const dot = dotAt(2 * x + 1, 2 * y + 1);
      if (edges !== undefined)
        return ` ${(dot ?? edgeCell(x, y)).padStart(cellWidth - 2)} `;
      return cellText(reading, board, glyphs, y * w + x);
    },
  });
}
