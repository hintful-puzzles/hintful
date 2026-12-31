/**
 * The input of a board probed by rows (`row-probe.ts`): the row being written,
 * which is the `Ui`'s until it is submitted, beside the squares' own notes.
 *
 * One cursor spans both, a column a square: outside notes it is on the row,
 * where a value typed is written, and in notes it is on the square below,
 * where the value is noted by the board's own typing. A tap on either sets the
 * mode to match, so the mode shows as where the cursor is drawn.
 */

import { fromCoord } from "../../board/geometry.ts";
import { type Game, UI_UPDATE, type UiUpdate } from "../../contract/game.ts";
import { need } from "../../contract/need.ts";
import type { Violation } from "../../contract/rules.ts";
import type { KeyLabel, Point } from "../../contract/types.ts";
import { parseLeadingInt } from "../../game-id/decimal.ts";
import { click, key, type PointerAction } from "../../input/hint-gesture.ts";
import { clearKey, letterKeyboard } from "../../input/key-labels.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  isCursorMove,
  isEraseKey,
  LEFT_BUTTON,
  moveCursor,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  stripModifiers,
} from "../../input/pointer.ts";
import { letterKey } from "../../input/target-verb.ts";
import { rulesOf } from "../answer.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { elementsOf } from "../domain.ts";
import type { FillParams } from "../game-id.ts";
import { boardGlyphs, glyphsOf } from "../glyphs.ts";
import type { FillMove } from "../notes.ts";
import { type FillUi, notesModeOf } from "../play.ts";
import type { RowRender } from "../render/rows.ts";
import type { FillDrawState } from "../render.ts";
import {
  filledEnough,
  mayHold,
  type RowProbe,
  rowLimit,
  rowOutcome,
  writtenRows,
} from "./row-probe.ts";
import { rowDictionary } from "./row-words.ts";
import { enterValue, restCursor, rowUi, rubOut } from "./working-row.ts";

/** The Submit key's code, which this frontend sends for no physical key. */
const SUBMIT_BUTTON = 13;

type Reads = (
  b: FillBoard,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  button: number,
) => FillMove | null | UiUpdate;

/** A word game's keyboard: Submit and Clear flank its last row, where such a
 * keyboard keeps Enter and Backspace. */
function wordKeys(): KeyLabel[] {
  const keys = letterKeyboard();
  const last = keys.findIndex((k) => k.row === 2);
  keys.splice(last, 0, { button: SUBMIT_BUTTON, label: "Submit", row: 2 });
  keys.push({ ...clearKey, row: 2 });
  return keys;
}

/** What a board probed by rows reads as it takes input. */
interface RowCx {
  readonly module: FillModule;
  readonly rows: RowProbe;
  readonly render: RowRender;
  /** The input of the board's squares, before anything here. */
  readonly reads: Reads;
  readonly rules: ReturnType<typeof rulesOf>;
  /** Whether the board keeps notes, on a grid under its rows. */
  readonly noted: boolean;
  /** Whether rows are scored by place, each square told by its mark: such a
   * row has no button past it and holds nothing over. */
  readonly placed: boolean;
  /** Whether the letters are the board's keyboard. */
  readonly keyboard: boolean;
}

/** The keys of a board of rows, over the typed board's own `keypad`. */
function keysOf(
  { placed, keyboard, render }: RowCx,
  keypad: (p: FillParams, b?: FillBoard) => KeyLabel[],
) {
  return {
    ...(placed ? { keyStatus: render.keyStatus } : {}),
    requestKeys: (p: FillParams, b?: FillBoard): KeyLabel[] =>
      keyboard
        ? wordKeys()
        : [...keypad(p, b), { button: SUBMIT_BUTTON, label: "Submit" }],
  };
}

export function rowPlay(
  module: FillModule,
  rows: RowProbe,
  render: RowRender,
  /** The input of the board's squares, before anything here. */
  reads: Reads,
) {
  const cx: RowCx = {
    module,
    rows,
    render,
    reads,
    rules: rulesOf(module),
    noted: module.play?.notes === true,
    placed: rows.places !== undefined,
    keyboard: module.play?.numbers?.keyboard === true,
  };
  const listsWords = module.play?.dictionary !== undefined;
  const changedState = (ui: FillUi, old: FillBoard | null, b: FillBoard) =>
    rowsChanged(cx, ui, old, b);
  const uiCodec = rowCodec(cx);
  const interpretMove: Reads = (b, ui, ds, p, raw) =>
    interpreted(cx, b, ui, ds, p, raw);

  /** The hooks of the game such a board changes, over the typed board's own
   * keypad and `changedState`. */
  const hooks = (
    keypad: (p: FillParams, b?: FillBoard) => KeyLabel[],
    changed: typeof changedState | null,
  ) => ({
    uiCodec,
    ...(listsWords
      ? {
          reference: rowDictionary(module, rows, (b, ui) => {
            const row = rowUi.of(ui);
            row.ready = readyOn(cx, b)(row.entries);
            row.refused = false;
            restCursor(ui);
          }),
        }
      : {}),
    input: keysOf(cx, keypad),
    changedState: (ui: FillUi, old: FillBoard | null, b: FillBoard): void => {
      changed?.(ui, old, b);
      changedState(ui, old, b);
    },
  });

  return {
    interpretMove,
    newUi,
    status: (b: FillBoard, ui: FillUi): string => rowStatus(cx, b, ui),
    hooks,
    gesture: (
      b: FillBoard,
      ui: FillUi,
      ds: FillDrawState,
      move: FillMove,
      below: (tapped: FillUi) => readonly PointerAction[],
    ): readonly PointerAction[] => rowGesture(cx, { b, ui, ds }, move, below),
  };
}

/** Whether `button` rubs a value out: an erase key, or the board's own letter
 * for it (`play.erase`). */
function erases({ module }: RowCx, button: number): boolean {
  const letter = module.play?.erase;
  return (
    isEraseKey(button) ||
    (letter !== undefined && letterKey(letter).codes.includes(button))
  );
}

/** The rules the row breaks, its statements about rows written aside: a row
 * need not fit what earlier ones scored. */
function broken(
  { rules }: RowCx,
  b: FillBoard,
  entries: readonly number[],
): Violation[] {
  return rules
    .violations(b, Int16Array.from(entries))
    .filter((v) => !v.rule.startsWith("clue."));
}

/** The status line's words for a row `entries` breaking `v`: its breach
 * label's, which name what broke it, or the rule's own with `{row}` the row,
 * which waits for every square to be written. */
function refusal(
  { module, rows }: RowCx,
  b: FillBoard,
  entries: readonly number[],
  v: Violation,
): string | null {
  const label = v.labels?.[0];
  const words = label === undefined ? (rows.refused?.[v.rule] ?? null) : null;
  if (
    label === undefined &&
    (words === null || (words.includes("{row}") && entries.includes(0)))
  )
    return null;
  const { draw } = boardGlyphs(module, spaceOf(module, b), b.dealt);
  if (label !== undefined)
    return label.says.map((p) => (typeof p === "number" ? draw(p) : p)).join("");
  return need(words, "its words").replace("{row}", () => entries.map(draw).join(""));
}

function readyOn(cx: RowCx, b: FillBoard) {
  return (entries: readonly number[]): boolean =>
    filledEnough(cx.rows, b, entries) && broken(cx, b, entries).length === 0;
}

function submit({ rows }: RowCx, b: FillBoard, ui: FillUi): FillMove | null {
  const { ready, entries, holds } = rowUi.of(ui);
  return ready && rowOutcome(rows, b) === "ongoing"
    ? {
        row: entries.slice(),
        kept: holds.flatMap((h, c) => (h ? [c] : [])),
      }
    : null;
}

/** Whether column `c` is the one the player already chose, in the mode a tap
 * on it would set: tapping it again puts the highlight away. */
function chosen(ui: FillUi, c: number, notes: boolean): boolean {
  return (
    ui.cursor.visible &&
    !ui.cursorFromKeyboard &&
    ui.cursor.x === c &&
    (ui.notes?.on ?? false) === notes
  );
}

/** Submit, from the key or Enter: a full row that may not go is refused where
 * the player is looking, framed until it is edited, while the status line says
 * why, since a key that seemed to do nothing would read as broken. */
function send(cx: RowCx, b: FillBoard, ui: FillUi): FillMove | null | UiUpdate {
  const move = submit(cx, b, ui);
  const row = rowUi.of(ui);
  if (move !== null || row.refused) return move;
  if (!filledEnough(cx.rows, b, row.entries)) return null;
  row.refused = true;
  return UI_UPDATE;
}

/** Out of notes, on a board that takes any: what is pressed is the row's. */
function leaveNotes({ notes }: FillUi): void {
  if (notes !== null) notes.on = false;
}

function hold(ui: FillUi, c: number): UiUpdate {
  const { holds } = rowUi.of(ui);
  holds[c] = !holds[c];
  return UI_UPDATE;
}

/** A press of either button on the row, the submit button or a square of the
 * grid: a square of the row frames it, the right button holds it, and one of
 * the grid's top row frames it for notes. */
function pressAt(
  cx: RowCx,
  b: FillBoard,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  raw: number,
): FillMove | null | UiUpdate {
  const { render } = cx;
  const button = stripModifiers(raw);
  const w = b.w;
  const press = render.rowPress(b, ds, p);
  if (press === null) return null;
  if ("submit" in press) return send(cx, b, ui);
  if ("grid" in press) {
    const origin = render.origin(ds.tileSize, b);
    const x = fromCoord(press.grid.x, ds.tileSize, origin);
    const y = fromCoord(press.grid.y, ds.tileSize, origin);
    if (y !== 0 || x < 0 || x >= w) return cx.reads(b, ui, ds, press.grid, raw);
    const away = chosen(ui, x, true);
    Object.assign(ui.cursor, { x, y: 0, visible: !away });
    ui.cursorFromKeyboard = false;
    notesModeOf(ui).on = true;
    return UI_UPDATE;
  }
  if (button === RIGHT_BUTTON && !cx.placed) {
    leaveNotes(ui);
    return hold(ui, press.slot);
  }
  const away = chosen(ui, press.slot, false);
  leaveNotes(ui);
  Object.assign(ui.cursor, { x: press.slot, y: 0, visible: !away });
  ui.cursorFromKeyboard = false;
  return UI_UPDATE;
}

/** Enter and the second select key: send the row, switch notes, or hold the
 * square framed. */
function selectKey(
  cx: RowCx,
  b: FillBoard,
  ui: FillUi,
  button: number,
): FillMove | null | UiUpdate {
  const w = b.w;
  const { notes } = ui;
  if (button === CURSOR_SELECT) {
    // With no notes to switch, Enter sends wherever the frame is: a player
    // types a word and presses Enter.
    if (notes === null) return send(cx, b, ui);
    // On the button Enter submits; on a square it switches notes.
    if (!ui.cursor.visible) return null;
    if (ui.cursor.x >= w) return send(cx, b, ui);
    notes.on = !notes.on;
    return UI_UPDATE;
  }
  // The second select key holds the square framed.
  if (cx.placed || ui.cursor.x >= w) return null;
  ui.cursor.visible = true;
  return hold(ui, ui.cursor.x);
}

/** A key that writes the row: Backspace, or a value typed into the square
 * framed or the first one empty. */
function typeKey(
  cx: RowCx,
  b: FillBoard,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  raw: number,
): FillMove | null | UiUpdate {
  const { module } = cx;
  const button = stripModifiers(raw);
  const w = b.w;
  const row = rowUi.of(ui);
  if (erases(cx, button)) {
    // A held value was carried over rather than typed, so Backspace walks
    // past it.
    if (!rubOut(ui, readyOn(cx, b), (c) => !row.holds[c])) return null;
    row.refused = false;
    return UI_UPDATE;
  }
  const v = glyphsOf(module, b.dealt as Readonly<Record<string, unknown>>).typed(
    button,
  );
  if (v === null) return cx.reads(b, ui, ds, p, raw);
  const sp = spaceOf(module, b);
  const c = ui.cursor.visible && ui.cursor.x < w ? ui.cursor.x : row.entries.indexOf(0);
  if (c >= 0 && !mayHold(module, b, sp, elementsOf(module, sp)[c], v)) return null;
  // A full row of tiles takes no more: a value typed past its end is
  // declined rather than written over the last.
  if (c >= 0 && enterValue(ui, v, readyOn(cx, b), cx.placed ? "close" : "stay")) {
    row.refused = false;
    return UI_UPDATE;
  }
  // A keyboard's letter is the board's even where the row has no room for
  // it: declined, it would reach the app's one-letter shortcuts, and an N
  // typed past the end of a word would deal a new game.
  return cx.keyboard ? UI_UPDATE : null;
}

function interpreted(
  cx: RowCx,
  b: FillBoard,
  ui: FillUi,
  ds: FillDrawState,
  p: Point,
  raw: number,
): FillMove | null | UiUpdate {
  const { noted, placed } = cx;
  const { notes } = ui;
  const button = stripModifiers(raw);
  if (rowOutcome(cx.rows, b) !== "ongoing") {
    // A finished board still takes the keys that only change how it looks.
    const looks = cx.reads(b, ui, ds, p, raw);
    return looks === UI_UPDATE && !isCursorMove(button) ? looks : null;
  }
  const w = b.w;
  // A row scored by place with no notes has one action a square.
  if (button === RIGHT_BUTTON && placed && !noted) return null;
  if (button === LEFT_BUTTON || button === RIGHT_BUTTON)
    return pressAt(cx, b, ui, ds, p, raw);
  if (button === PENCIL_MODE_BUTTON) {
    if (notes === null) return null;
    notes.on = !notes.on;
    // Notes go in a square, and the submit button is not one.
    if (notes.on && ui.cursor.x >= w) ui.cursor.x = w - 1;
    return UI_UPDATE;
  }
  if (isCursorMove(button)) {
    ui.cursorFromKeyboard = true;
    const max = w + (rowUi.of(ui).ready && !notes?.on && !placed ? 1 : 0);
    return moveCursor(ui.cursor, button, max, 1) ? UI_UPDATE : null;
  }
  if (button === SUBMIT_BUTTON) return send(cx, b, ui);
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
    return selectKey(cx, b, ui, button);
  if (notes?.on) return cx.reads(b, ui, ds, p, raw);
  return typeKey(cx, b, ui, ds, p, raw);
}

function newUi(b: FillBoard, ui: FillUi): FillUi {
  return rowUi.start(ui, {
    entries: new Array<number>(b.w).fill(0),
    holds: new Array<boolean>(b.w).fill(false),
    ready: false,
    refused: false,
  });
}

/** The row rebuilt from the values held over, whenever the rows written
 * change: a submit, or an undo or redo of one. Only then, so that noting a
 * value leaves the half-written row alone. */
function rowsChanged(cx: RowCx, ui: FillUi, old: FillBoard | null, b: FillBoard): void {
  const { rows } = cx;
  const written = writtenRows(rows, b);
  if (old !== null && writtenRows(rows, old).length === written.length) return;
  const over = rowOutcome(rows, b) !== "ongoing";
  const last = written.at(-1);
  const row = rowUi.of(ui);
  for (let c = 0; c < b.w; c++) {
    row.holds[c] = !over && b.kept.includes(c);
    row.entries[c] = row.holds[c] && last !== undefined ? last[c] : 0;
  }
  row.ready = readyOn(cx, b)(row.entries);
  row.refused = false;
  if (over) ui.cursor.visible = false;
  restCursor(ui);
}

/** The row and its holds, a value a square and `_` on a held one (`3_,0,2`):
 * neither is in the move log until the row is submitted. */
function rowCodec(
  cx: RowCx,
): NonNullable<Game<FillParams, FillBoard, FillMove, FillUi>["uiCodec"]> {
  const { module } = cx;
  return {
    encode(ui) {
      const { entries, holds } = rowUi.of(ui);
      return entries.map((v, c) => `${v}${holds[c] ? "_" : ""}`).join(",");
    },
    decode(ui, encoded, b) {
      const row = rowUi.of(ui);
      const sp = spaceOf(module, b);
      const fields = encoded.split(",");
      const cells = elementsOf(module, sp);
      for (let c = 0; c < b.w; c++) {
        const field = fields[c] ?? "";
        const { value } = parseLeadingInt(field, 0);
        // A save is not a trusted input.
        row.entries[c] = mayHold(module, b, sp, cells[c], value) ? value : 0;
        row.holds[c] = field.endsWith("_");
      }
      row.ready = readyOn(cx, b)(row.entries);
      restCursor(ui);
    },
  };
}

/** Where the row stands: how the board ended, or which row is being written
 * and why it cannot be submitted. */
function rowStatus(cx: RowCx, b: FillBoard, ui: FillUi): string {
  const { module, rows } = cx;
  const [one, many] = rows.called;
  const written = writtenRows(rows, b).length;
  const outcome = rowOutcome(rows, b);
  if (outcome === "solved")
    return `Solved in ${written} ${written === 1 ? one : many}.`;
  if (outcome === "lost") {
    // A board with a grid shows the answer there.
    if (cx.noted) return `Out of ${many}: the answer is revealed.`;
    const glyphs = boardGlyphs(module, spaceOf(module, b), b.dealt);
    const answer = Array.from(b.held ?? [], glyphs.draw).join("");
    return `Out of ${many}: the answer was ${answer}.`;
  }
  const where = `${one[0].toUpperCase()}${one.slice(1)} ${written + 1} of ${rowLimit(rows, b)}`;
  const { ready, entries } = rowUi.of(ui);
  if (ready) return `${where}: ready to submit.`;
  const why = broken(cx, b, entries)
    .map((v) => refusal(cx, b, entries, v))
    .find((words) => words !== null);
  return why === undefined ? where : `${where}: ${why}`;
}

/** The presses that make `move`: a row typed into its squares and submitted,
 * the squares to hold held; any other move by `below`, the grid's own gesture,
 * moved down past the rows. A tap on the grid turns notes on, so that gesture
 * is read with them on, and with no square chosen while the player is in the
 * row: each is then tapped before it is typed. */
function rowGesture(
  cx: RowCx,
  {
    b,
    ui,
    ds,
  }: { readonly b: FillBoard; readonly ui: FillUi; readonly ds: FillDrawState },
  move: FillMove,
  below: (tapped: FillUi) => readonly PointerAction[],
): readonly PointerAction[] {
  const { module, render } = cx;
  if (!("row" in move) || move.row === undefined) {
    const down = render.rowBand(b, ds);
    const moved = (p: Point): Point => ({ x: p.x, y: p.y + down });
    const notes = notesModeOf(ui);
    const tapped: FillUi = notes.on
      ? ui
      : {
          ...ui,
          notes: { ...notes, on: true },
          cursor: { ...ui.cursor, visible: false },
        };
    return below(tapped).map((a) => {
      if (a.kind === "key") return a;
      if (a.kind !== "click") throw new Error("row gesture: a drag on the grid");
      return { ...a, at: moved(a.at) };
    });
  }
  const { keyCode } = glyphsOf(module, b.dealt as Readonly<Record<string, unknown>>);
  const at = (c: number): Point => render.rowPoint(b, ds, c);
  const out: PointerAction[] = [];
  // Where each press leaves the row, since a tap on the square already
  // chosen would put the highlight away.
  const { entries, holds } = rowUi.of(ui);
  const played: FillUi = {
    ...ui,
    cursor: { ...ui.cursor },
    notes: ui.notes === null ? null : { ...ui.notes },
  };
  const row = rowUi.put(played, { ...rowUi.of(ui), entries: entries.slice() });
  for (let c = 0; c < b.w; c++) {
    if (holds[c] !== (move.kept?.includes(c) === true)) {
      out.push(click(at(c), "secondary"));
      leaveNotes(played);
    }
    if (row.entries[c] === move.row[c]) continue;
    if (!chosen(played, c, false)) {
      out.push(click(at(c)));
      leaveNotes(played);
      played.cursorFromKeyboard = false;
      Object.assign(played.cursor, { x: c, visible: true });
    }
    out.push(key(keyCode(move.row[c])));
    enterValue(played, move.row[c], readyOn(cx, b));
  }
  out.push(key(SUBMIT_BUTTON));
  return out;
}
