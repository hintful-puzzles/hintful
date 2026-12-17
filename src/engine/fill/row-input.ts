/**
 * The input of a board probed by rows (`row-probe.ts`): the row being written,
 * which is the `Ui`'s until it is submitted, beside the squares' own notes.
 *
 * One cursor spans both, a column a square: outside notes it is on the row,
 * where a value typed is written, and in notes it is on the square below,
 * where the value is noted by the board's own typing. A tap on either sets the
 * mode to match, so the mode shows as where the cursor is drawn.
 */

import { fromCoord } from "../board/geometry.ts";
import { type Game, UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Violation } from "../contract/rules.ts";
import type { KeyLabel, Point } from "../contract/types.ts";
import { parseLeadingInt } from "../game-id/decimal.ts";
import { click, key, type PointerAction } from "../input/hint-gesture.ts";
import { clearKey, letterKeyboard } from "../input/key-labels.ts";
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
} from "../input/pointer.ts";
import { letterKey } from "../input/target-verb.ts";
import { rulesOf } from "./answer.ts";
import { type Clues, type FillBoard, type FillModule, spaceOf } from "./board.ts";
import { elementsOf } from "./domain.ts";
import type { FillParams } from "./game-id.ts";
import { boardGlyphs, glyphsOf } from "./glyphs.ts";
import type { FillMove } from "./notes.ts";
import type { FillUi } from "./play.ts";
import type { RowRender } from "./render/rows.ts";
import type { FillDrawState } from "./render.ts";
import {
  filledEnough,
  mayHold,
  type RowProbe,
  rowLimit,
  rowOutcome,
  writtenRows,
} from "./row-probe.ts";
import { rowDictionary } from "./row-words.ts";
import { enterValue, restCursor, rubOut, type WorkingRow } from "./working-row.ts";

/** The Submit key's code, which this frontend sends for no physical key. */
const SUBMIT_BUTTON = 13;

type RowUi = FillUi & WorkingRow & { entries: number[]; holds: boolean[] };

type Reads<C> = (
  b: FillBoard<C>,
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
interface RowCx<C extends Clues<C> & object> {
  readonly module: FillModule<C>;
  readonly rows: RowProbe;
  readonly render: RowRender<C>;
  /** The input of the board's squares, before anything here. */
  readonly reads: Reads<C>;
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
function keysOf<C extends Clues<C> & object>(
  { placed, keyboard, render }: RowCx<C>,
  keypad: (p: FillParams, b?: FillBoard<C>) => KeyLabel[],
) {
  return {
    ...(placed ? { keyStatus: render.keyStatus } : {}),
    requestKeys: (p: FillParams, b?: FillBoard<C>): KeyLabel[] =>
      keyboard
        ? wordKeys()
        : [...keypad(p, b), { button: SUBMIT_BUTTON, label: "Submit" }],
  };
}

export function rowPlay<C extends Clues<C> & object>(
  module: FillModule<C>,
  rows: RowProbe,
  render: RowRender<C>,
  /** The input of the board's squares, before anything here. */
  reads: Reads<C>,
) {
  const cx: RowCx<C> = {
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
  const changedState = (fillUi: FillUi, old: FillBoard<C> | null, b: FillBoard<C>) =>
    rowsChanged(cx, fillUi, old, b);
  const uiCodec = rowCodec(cx);
  const interpretMove: Reads<C> = (b, fillUi, ds, p, raw) =>
    interpreted(cx, b, fillUi as RowUi, ds, p, raw);

  /** The hooks of the game such a board changes, over the typed board's own
   * keypad and `changedState`. */
  const hooks = (
    keypad: (p: FillParams, b?: FillBoard<C>) => KeyLabel[],
    changed: typeof changedState | null,
  ) => ({
    uiCodec,
    ...(listsWords
      ? {
          reference: rowDictionary(module, rows, (b, fillUi) => {
            const ui = fillUi as RowUi;
            ui.ready = readyOn(cx, b)(ui.entries);
            ui.refused = false;
            restCursor(ui);
          }),
        }
      : {}),
    input: keysOf(cx, keypad),
    changedState: (ui: FillUi, old: FillBoard<C> | null, b: FillBoard<C>): void => {
      changed?.(ui, old, b);
      changedState(ui, old, b);
    },
  });

  return {
    interpretMove,
    newUi,
    status: (b: FillBoard<C>, fillUi: FillUi): string => rowStatus(cx, b, fillUi),
    hooks,
    gesture: (
      b: FillBoard<C>,
      fillUi: FillUi,
      ds: FillDrawState,
      move: FillMove,
      below: (tapped: FillUi) => readonly PointerAction[],
    ): readonly PointerAction[] => rowGesture(cx, { b, fillUi, ds }, move, below),
  };
}

/** Whether `button` rubs a value out: an erase key, or the board's own letter
 * for it (`play.erase`). */
function erases<C extends Clues<C> & object>(
  { module }: RowCx<C>,
  button: number,
): boolean {
  const letter = module.play?.erase;
  return (
    isEraseKey(button) ||
    (letter !== undefined && letterKey(letter).codes.includes(button))
  );
}

/** The rules the row breaks, its statements about rows written aside: a row
 * need not fit what earlier ones scored. */
function broken<C extends Clues<C> & object>(
  { rules }: RowCx<C>,
  b: FillBoard<C>,
  entries: readonly number[],
): Violation[] {
  return rules
    .violations(b, Int16Array.from(entries))
    .filter((v) => !v.rule.startsWith("clue."));
}

/** The status line's words for a row `entries` breaking `v`: its breach
 * label's, which name what broke it, or the rule's own with `{row}` the row,
 * which waits for every square to be written. */
function refusal<C extends Clues<C> & object>(
  { module, rows }: RowCx<C>,
  b: FillBoard<C>,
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
  return (words as string).replace("{row}", () => entries.map(draw).join(""));
}

function readyOn<C extends Clues<C> & object>(cx: RowCx<C>, b: FillBoard<C>) {
  return (entries: readonly number[]): boolean =>
    filledEnough(cx.rows, b, entries) && broken(cx, b, entries).length === 0;
}

function submit<C extends Clues<C> & object>(
  { rows }: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
): FillMove | null {
  return ui.ready && rowOutcome(rows, b) === "ongoing"
    ? {
        row: ui.entries.slice(),
        kept: ui.holds.flatMap((h, c) => (h ? [c] : [])),
      }
    : null;
}

/** Whether column `c` is the one the player already chose, in the mode a tap
 * on it would set: tapping it again puts the highlight away. */
function chosen(ui: RowUi, c: number, notes: boolean): boolean {
  return (
    ui.cursor.visible &&
    !ui.cursorFromKeyboard &&
    ui.cursor.x === c &&
    (ui.pencilMode === true) === notes
  );
}

/** Submit, from the key or Enter: a full row that may not go is refused where
 * the player is looking, framed until it is edited, while the status line says
 * why, since a key that seemed to do nothing would read as broken. */
function send<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
): FillMove | null | UiUpdate {
  const move = submit(cx, b, ui);
  if (move !== null || ui.refused === true) return move;
  if (!filledEnough(cx.rows, b, ui.entries)) return null;
  ui.refused = true;
  return UI_UPDATE;
}

function hold(ui: RowUi, c: number): UiUpdate {
  ui.holds[c] = !ui.holds[c];
  return UI_UPDATE;
}

/** A press of either button on the row, the submit button or a square of the
 * grid: a square of the row frames it, the right button holds it, and one of
 * the grid's top row frames it for notes. */
function pressAt<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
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
    ui.pencilMode = true;
    return UI_UPDATE;
  }
  if (button === RIGHT_BUTTON && !cx.placed) {
    ui.pencilMode = false;
    return hold(ui, press.slot);
  }
  const away = chosen(ui, press.slot, false);
  ui.pencilMode = false;
  Object.assign(ui.cursor, { x: press.slot, y: 0, visible: !away });
  ui.cursorFromKeyboard = false;
  return UI_UPDATE;
}

/** Enter and the second select key: send the row, switch notes, or hold the
 * square framed. */
function selectKey<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
  button: number,
): FillMove | null | UiUpdate {
  const w = b.w;
  if (button === CURSOR_SELECT) {
    // With no notes to switch, Enter sends wherever the frame is: a player
    // types a word and presses Enter.
    if (!cx.noted) return send(cx, b, ui);
    // On the button Enter submits; on a square it switches notes.
    if (!ui.cursor.visible) return null;
    if (ui.cursor.x >= w) return send(cx, b, ui);
    ui.pencilMode = !ui.pencilMode;
    return UI_UPDATE;
  }
  // The second select key holds the square framed.
  if (cx.placed || ui.cursor.x >= w) return null;
  ui.cursor.visible = true;
  return hold(ui, ui.cursor.x);
}

/** A key that writes the row: Backspace, or a value typed into the square
 * framed or the first one empty. */
function typeKey<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
  ds: FillDrawState,
  p: Point,
  raw: number,
): FillMove | null | UiUpdate {
  const { module } = cx;
  const button = stripModifiers(raw);
  const w = b.w;
  if (erases(cx, button)) {
    // A held value was carried over rather than typed, so Backspace walks
    // past it.
    if (!rubOut(ui, readyOn(cx, b), (c) => !ui.holds[c])) return null;
    ui.refused = false;
    return UI_UPDATE;
  }
  const v = glyphsOf(module, b.dealt as Readonly<Record<string, unknown>>).typed(
    button,
  );
  if (v === null) return cx.reads(b, ui, ds, p, raw);
  const sp = spaceOf(module, b);
  const c = ui.cursor.visible && ui.cursor.x < w ? ui.cursor.x : ui.entries.indexOf(0);
  if (c >= 0 && !mayHold(module, b, sp, elementsOf(module, sp)[c], v)) return null;
  // A full row of tiles takes no more: a value typed past its end is
  // declined rather than written over the last.
  if (c >= 0 && enterValue(ui, v, readyOn(cx, b), cx.placed ? "close" : "stay")) {
    ui.refused = false;
    return UI_UPDATE;
  }
  // A keyboard's letter is the board's even where the row has no room for
  // it: declined, it would reach the app's one-letter shortcuts, and an N
  // typed past the end of a word would deal a new game.
  return cx.keyboard ? UI_UPDATE : null;
}

function interpreted<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  ui: RowUi,
  ds: FillDrawState,
  p: Point,
  raw: number,
): FillMove | null | UiUpdate {
  const { noted, placed } = cx;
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
    if (!noted) return null;
    ui.pencilMode = !ui.pencilMode;
    // Notes go in a square, and the submit button is not one.
    if (ui.pencilMode && ui.cursor.x >= w) ui.cursor.x = w - 1;
    return UI_UPDATE;
  }
  if (isCursorMove(button)) {
    ui.cursorFromKeyboard = true;
    const max = w + (ui.ready && !ui.pencilMode && !placed ? 1 : 0);
    return moveCursor(ui.cursor, button, max, 1) ? UI_UPDATE : null;
  }
  if (button === SUBMIT_BUTTON) return send(cx, b, ui);
  if (button === CURSOR_SELECT || button === CURSOR_SELECT2)
    return selectKey(cx, b, ui, button);
  if (ui.pencilMode) return cx.reads(b, ui, ds, p, raw);
  return typeKey(cx, b, ui, ds, p, raw);
}

function newUi<C>(b: FillBoard<C>, ui: FillUi): FillUi {
  return Object.assign(ui, {
    entries: new Array<number>(b.w).fill(0),
    holds: new Array<boolean>(b.w).fill(false),
    ready: false,
    refused: false,
  });
}

/** The row rebuilt from the values held over, whenever the rows written
 * change: a submit, or an undo or redo of one. Only then, so that noting a
 * value leaves the half-written row alone. */
function rowsChanged<C extends Clues<C> & object>(
  cx: RowCx<C>,
  fillUi: FillUi,
  old: FillBoard<C> | null,
  b: FillBoard<C>,
): void {
  const { rows } = cx;
  const written = writtenRows(rows, b);
  if (old !== null && writtenRows(rows, old).length === written.length) return;
  const ui = fillUi as RowUi;
  const over = rowOutcome(rows, b) !== "ongoing";
  const last = written.at(-1);
  for (let c = 0; c < b.w; c++) {
    ui.holds[c] = !over && b.kept.includes(c);
    ui.entries[c] = ui.holds[c] && last !== undefined ? last[c] : 0;
  }
  ui.ready = readyOn(cx, b)(ui.entries);
  ui.refused = false;
  if (over) ui.cursor.visible = false;
  restCursor(ui);
}

/** The row and its holds, a value a square and `_` on a held one (`3_,0,2`):
 * neither is in the move log until the row is submitted. */
function rowCodec<C extends Clues<C> & object>(
  cx: RowCx<C>,
): NonNullable<Game<FillParams, FillBoard<C>, FillMove, FillUi>["uiCodec"]> {
  const { module } = cx;
  return {
    encode: (ui) =>
      (ui as RowUi).entries
        .map((v, c) => `${v}${(ui as RowUi).holds[c] ? "_" : ""}`)
        .join(","),
    decode(fillUi, encoded, b) {
      const ui = fillUi as RowUi;
      const sp = spaceOf(module, b);
      const fields = encoded.split(",");
      const cells = elementsOf(module, sp);
      for (let c = 0; c < b.w; c++) {
        const field = fields[c] ?? "";
        const { value } = parseLeadingInt(field, 0);
        // A save is not a trusted input.
        ui.entries[c] = mayHold(module, b, sp, cells[c], value) ? value : 0;
        ui.holds[c] = field.endsWith("_");
      }
      ui.ready = readyOn(cx, b)(ui.entries);
      restCursor(ui);
    },
  };
}

/** Where the row stands: how the board ended, or which row is being written
 * and why it cannot be submitted. */
function rowStatus<C extends Clues<C> & object>(
  cx: RowCx<C>,
  b: FillBoard<C>,
  fillUi: FillUi,
): string {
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
  const ui = fillUi as RowUi;
  const where = `${one[0].toUpperCase()}${one.slice(1)} ${written + 1} of ${rowLimit(rows, b)}`;
  if (ui.ready) return `${where}: ready to submit.`;
  const why = broken(cx, b, ui.entries)
    .map((v) => refusal(cx, b, ui.entries, v))
    .find((words) => words !== null);
  return why === undefined ? where : `${where}: ${why}`;
}

/** The presses that make `move`: a row typed into its squares and submitted,
 * the squares to hold held; any other move by `below`, the grid's own gesture,
 * moved down past the rows. A tap on the grid turns notes on, so that gesture
 * is read with them on, and with no square chosen while the player is in the
 * row: each is then tapped before it is typed. */
function rowGesture<C extends Clues<C> & object>(
  cx: RowCx<C>,
  {
    b,
    fillUi,
    ds,
  }: { readonly b: FillBoard<C>; readonly fillUi: FillUi; readonly ds: FillDrawState },
  move: FillMove,
  below: (tapped: FillUi) => readonly PointerAction[],
): readonly PointerAction[] {
  const { module, render } = cx;
  if (!("row" in move) || move.row === undefined) {
    const down = render.rowBand(b, ds);
    const moved = (p: Point): Point => ({ x: p.x, y: p.y + down });
    const tapped: FillUi =
      fillUi.pencilMode === true
        ? fillUi
        : {
            ...fillUi,
            pencilMode: true,
            cursor: { ...fillUi.cursor, visible: false },
          };
    return below(tapped).map((a) => {
      if (a.kind === "key") return a;
      if (a.kind !== "click") throw new Error("row gesture: a drag on the grid");
      return { ...a, at: moved(a.at) };
    });
  }
  const ui = fillUi as RowUi;
  const { keyCode } = glyphsOf(module, b.dealt as Readonly<Record<string, unknown>>);
  const at = (c: number): Point => render.rowPoint(b, ds, c);
  const out: PointerAction[] = [];
  // Where each press leaves the row, since a tap on the square already
  // chosen would put the highlight away.
  const row: RowUi = {
    ...ui,
    cursor: { ...ui.cursor },
    entries: ui.entries.slice(),
  };
  for (let c = 0; c < b.w; c++) {
    if (ui.holds[c] !== (move.kept?.includes(c) === true)) {
      out.push(click(at(c), "secondary"));
      row.pencilMode = false;
    }
    if (row.entries[c] === move.row[c]) continue;
    if (!chosen(row, c, false)) {
      out.push(click(at(c)));
      row.pencilMode = false;
      row.cursorFromKeyboard = false;
      Object.assign(row.cursor, { x: c, visible: true });
    }
    out.push(key(keyCode(move.row[c])));
    enterValue(row, move.row[c], readyOn(cx, b));
  }
  out.push(key(SUBMIT_BUTTON));
  return out;
}
