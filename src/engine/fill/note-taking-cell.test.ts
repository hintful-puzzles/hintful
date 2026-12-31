/**
 * The note-taking cell's contract, and the collection's membership in it.
 *
 * Two halves, and the split is deliberate:
 *
 *  - **The arms**, unit-tested against a bare `Ui`. Every note-taking game's
 *    pointer press resolves here, so this is where "what does a right press do
 *    to the highlight" is *stated* rather than inferred from each game's copy.
 *  - **The population**, derived from the registry by the *shape* of each
 *    game's `newUi()` — a game is a note-taking game iff it carries the three
 *    fields, which is a fact about the game rather than a roster somebody has
 *    to extend. `cursor-vocabulary.test.ts` does the same thing for the cursor
 *    and for the same reason: a guard blind to a game cannot fire on it.
 *
 * ON THE STANDARDIZATIONS this module makes, because a test that merely records
 * behavior is worth much less than one that says why. Each is asserted by a
 * case below that names it:
 *
 *  1. **A press moves the highlight to the pressed cell even when the cell
 *     cannot take what the press offers**, and the cell decides only whether
 *     it is *shown*. It is observable: the next arrow key resumes from wherever
 *     the hidden highlight sits.
 *  2. **A right press that puts the highlight away leaves pencil mode alone.**
 *  3. **The highlight is shown only where the mode it is in could write**, so a
 *     sticky-mode left press onto a filled cell does not light a highlight no
 *     keystroke could act on.
 *
 * None is a decision about a puzzle, which is the test docs/doctrine.md sets for
 * whether a difference is real. The sticky arm is the one place the highlight
 * is deliberately left alone, and {@link pressNoteTakingCell} says why there.
 */

import { describe, expect, it } from "vitest";
import "../../generated/games.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Rect } from "../contract/types.ts";
import {
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_RELEASE,
  newCursor,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { ringContentBox, ringFits, textBox } from "../render/ring.ts";
import {
  builtGames,
  gamesNotUsing,
  noteTakingCellGames,
  SCANNED_SOURCE_FILES,
} from "../testing/enrollment.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import {
  type CellEntry,
  type CellHighlight,
  drawCellBackground,
  HIGHLIGHT_ENTRY,
  HIGHLIGHT_NONE,
  HIGHLIGHT_NOTES,
  HIGHLIGHT_WIN,
  HIGHLIGHT_WIN_LEAD,
  highlightFill,
  type NotesMode,
  type NoteTakingUi,
  type NoteTyping,
  newNotesMode,
  noOpEntryResult,
  noteGrid,
  pressNoteTakingCell,
  releaseHighlightAfterEntry,
  toggleNoteTakingMode,
} from "./note-taking-cell.ts";

const OPEN: CellEntry = { canEnter: true, canMark: true };
const GIVEN: CellEntry = { canEnter: false, canMark: false };
const FILLED: CellEntry = { canEnter: true, canMark: false };

/** The preferences with every one off but those `on`. */
const typing = (...on: (keyof NoteTyping)[]): NoteTyping => ({
  sticky: on.includes("sticky"),
  keepHighlight: on.includes("keepHighlight"),
  autoPencil: on.includes("autoPencil"),
});

const notes = (on: boolean, how: NoteTyping | null = null): NotesMode => ({
  ...newNotesMode(how),
  on,
});

function ui(over: Partial<NoteTakingUi> = {}) {
  return {
    cursor: newCursor(),
    cursorFromKeyboard: true,
    notes: notes(false),
    ...over,
  };
}

describe("the left press selects, re-selects for ink, and deselects", () => {
  it("selects an enterable cell and hands provenance back to the pointer", () => {
    const u = ui();
    expect(pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN)).toBe("moved");
    expect(u.cursor).toMatchObject({ x: 2, y: 3, visible: true });
    expect(u.cursorFromKeyboard).toBe(false);
  });

  it("a second press on the highlighted cell puts the highlight away", () => {
    const u = ui({ cursor: newCursor(2, 3, true) });
    pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN);
    expect(u.cursor.visible).toBe(false);
  });

  it("without sticky, pressing a pencil-selected cell re-selects it for ink", () => {
    // Not a deselect: the left button's other job is dropping back to real
    // entry, and there is nothing else to press to get there.
    const u = ui({ cursor: newCursor(2, 3, true), notes: notes(true) });
    pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN);
    expect(u.notes?.on).toBe(false);
    expect(u.cursor.visible).toBe(true);
  });

  it("with sticky, the same press deselects and keeps the mode", () => {
    const u = ui({
      cursor: newCursor(2, 3, true),
      notes: notes(true, typing("sticky")),
    });
    pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN);
    expect(u.cursor.visible).toBe(false);
    expect(u.notes?.on).toBe(true);
  });

  it("moves the highlight onto a given and hides it there", () => {
    // Standardization 1. The player pointed at (5, 1); the next arrow press
    // resumes from there rather than from wherever the highlight used to be.
    const u = ui({ cursor: newCursor(0, 0, true) });
    pressNoteTakingCell(u, LEFT_BUTTON, 5, 1, GIVEN);
    expect(u.cursor).toMatchObject({ x: 5, y: 1, visible: false });
  });
});

describe("the right press is a pencil select, or the sticky mode toggle", () => {
  it("selects a markable cell for pencil marks", () => {
    const u = ui();
    expect(pressNoteTakingCell(u, RIGHT_BUTTON, 4, 4, OPEN)).toBe("moved");
    expect(u.cursor).toMatchObject({ x: 4, y: 4, visible: true });
    expect(u.notes?.on).toBe(true);
    expect(u.cursorFromKeyboard).toBe(false);
  });

  it("deselects a repeat press, and leaves pencil mode alone doing it", () => {
    // Standardization 2.
    const u = ui({ cursor: newCursor(4, 4, true), notes: notes(true) });
    pressNoteTakingCell(u, RIGHT_BUTTON, 4, 4, OPEN);
    expect(u.cursor.visible).toBe(false);
    expect(u.notes?.on).toBe(true);
  });

  it("moves onto a filled cell and hides, since it can take no mark", () => {
    const u = ui({ cursor: newCursor(0, 0, true) });
    pressNoteTakingCell(u, RIGHT_BUTTON, 6, 2, FILLED);
    expect(u.cursor).toMatchObject({ x: 6, y: 2, visible: false });
  });

  it("sticky: toggles the mode and follows onto a markable cell", () => {
    const u = ui({ notes: notes(false, typing("sticky")) });
    pressNoteTakingCell(u, RIGHT_BUTTON, 1, 1, OPEN);
    expect(u.notes?.on).toBe(true);
    expect(u.cursor).toMatchObject({ x: 1, y: 1, visible: true });
    pressNoteTakingCell(u, RIGHT_BUTTON, 1, 1, OPEN);
    expect(u.notes?.on).toBe(false);
  });

  it("sticky: a press on a filled cell toggles the mode and moves nothing", () => {
    // The one arm that deliberately leaves the highlight alone: the sticky
    // button is a mode switch, and making it double as a selection key is the
    // confusion sticky mode exists to remove.
    const u = ui({
      cursor: newCursor(3, 3, true),
      notes: notes(false, typing("sticky")),
    });
    pressNoteTakingCell(u, RIGHT_BUTTON, 6, 2, FILLED);
    expect(u.notes?.on).toBe(true);
    expect(u.cursor).toMatchObject({ x: 3, y: 3, visible: true });
  });

  it("a mode with no typing behaves as non-sticky", () => {
    const u = ui();
    pressNoteTakingCell(u, RIGHT_BUTTON, 2, 2, OPEN);
    expect(u.notes?.on).toBe(true);
    expect(u.cursor).toMatchObject({ x: 2, y: 2, visible: true });
  });
});

describe("a button the mechanic does not own is left alone", () => {
  it("returns null — falsy, so the common caller cannot misfire — and touches nothing", () => {
    const u = ui({ cursor: newCursor(1, 2, true) });
    expect(pressNoteTakingCell(u, LEFT_RELEASE, 9, 9, OPEN)).toBeNull();
    expect(u).toEqual(ui({ cursor: newCursor(1, 2, true) }));
  });
});

describe("a board that takes no notes", () => {
  const noNotes = () => ui({ cursor: newCursor(1, 2, true), notes: null });

  it("leaves the right press and both mode keys to the game", () => {
    const u = noNotes();
    expect(pressNoteTakingCell(u, RIGHT_BUTTON, 2, 2, OPEN)).toBeNull();
    for (const button of [CURSOR_SELECT, PENCIL_MODE_BUTTON])
      expect(toggleNoteTakingMode(u, button)).toBeNull();
    expect(u).toEqual(noNotes());
  });

  it("still selects, and puts a mouse highlight away after an entry", () => {
    const u = noNotes();
    expect(pressNoteTakingCell(u, LEFT_BUTTON, 4, 4, OPEN)).toBe("moved");
    expect(u.cursor).toMatchObject({ x: 4, y: 4, visible: true });
    releaseHighlightAfterEntry(u);
    expect(u.cursor.visible).toBe(false);
  });
});

describe("the highlight is shown only where the current mode could write", () => {
  it("hides on a filled cell when a sticky left press lands in pencil mode", () => {
    // Standardization 3: no highlight on a cell no keystroke could mark.
    const u = ui({ notes: notes(true, typing("sticky")) });
    expect(pressNoteTakingCell(u, LEFT_BUTTON, 4, 0, FILLED)).toBe("moved");
    expect(u.cursor).toMatchObject({ x: 4, y: 0, visible: false });
  });

  it("shows on that same cell when the mode is ink", () => {
    const u = ui({ notes: notes(false, typing("sticky")) });
    pressNoteTakingCell(u, LEFT_BUTTON, 4, 0, FILLED);
    expect(u.cursor).toMatchObject({ x: 4, y: 0, visible: true });
  });

  it("reports whether the highlight landed on the pressed cell", () => {
    // The distinction Crossing and Group layer on: "moved" is the only outcome
    // after which the highlight is on the cell the player pressed.
    const u = ui({ cursor: newCursor(2, 3, true) });
    expect(pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN)).toBe("unmoved");
    expect(pressNoteTakingCell(u, LEFT_BUTTON, 2, 3, OPEN)).toBe("moved");
  });
});

describe("what a symbol entry does to the highlight", () => {
  it("a no-op keystroke still puts a mouse-driven highlight away", () => {
    // Not simply `null`: there is a frame to repaint even though the board did
    // not move.
    const u = ui({ cursor: newCursor(1, 1, true), cursorFromKeyboard: false });
    expect(noOpEntryResult(u)).toBe(UI_UPDATE);
    expect(u.cursor.visible).toBe(false);
  });

  it("a no-op keystroke leaves a keyboard-driven highlight alone", () => {
    const u = ui({ cursor: newCursor(1, 1, true), cursorFromKeyboard: true });
    expect(noOpEntryResult(u)).toBeNull();
    expect(u.cursor.visible).toBe(true);
  });

  it("a real entry keeps the highlight when the keyboard is driving", () => {
    const u = ui({ cursor: newCursor(1, 1, true), cursorFromKeyboard: true });
    releaseHighlightAfterEntry(u);
    expect(u.cursor.visible).toBe(true);
  });

  it("a mouse-driven ink entry puts the highlight away", () => {
    const u = ui({ cursor: newCursor(1, 1, true), cursorFromKeyboard: false });
    releaseHighlightAfterEntry(u);
    expect(u.cursor.visible).toBe(false);
  });

  it("a mode with no typing keeps the highlight", () => {
    const u = ui({
      cursor: newCursor(1, 1, true),
      cursorFromKeyboard: false,
      notes: notes(true),
    });
    releaseHighlightAfterEntry(u);
    expect(u.cursor.visible).toBe(true);
  });

  it("and a player who turns it off loses the highlight", () => {
    // The preference still does what it says.
    const u = ui({
      cursor: newCursor(1, 1, true),
      cursorFromKeyboard: false,
      notes: notes(true, typing()),
    });
    releaseHighlightAfterEntry(u);
    expect(u.cursor.visible).toBe(false);
  });

  it("never clears pencil mode", () => {
    // The sticky-pencil label promises the mode "stays on until right-clicked
    // again", so no entry may turn it off.
    const u = ui({
      cursor: newCursor(1, 1, true),
      cursorFromKeyboard: false,
      notes: notes(true, typing()),
    });
    releaseHighlightAfterEntry(u);
    expect(u.notes?.on).toBe(true);
  });
});

describe("the picture", () => {
  const WASH = 1;
  const BG = 0;
  const FLASH = 2;
  const LEAD = 3;
  const paint = (rect: Rect, highlight: CellHighlight) => {
    const rec = new RecordingDrawing([
      [1, 1, 1],
      [0.5, 0.5, 0.5],
      [1, 1, 0],
      [1, 1, 1],
    ]);
    drawCellBackground(rec, rect, highlight, WASH, BG, { flash: FLASH, lead: LEAD });
    return rec.ops;
  };

  it("washes the whole rect for entry, and paints the background otherwise", () => {
    const rect = { x: 10, y: 20, w: 30, h: 30 };
    expect(paint(rect, HIGHLIGHT_ENTRY)).toEqual([
      expect.objectContaining({ op: "rect", ...rect, color: WASH }),
    ]);
    expect(paint(rect, HIGHLIGHT_NONE)).toEqual([
      expect.objectContaining({ op: "rect", ...rect, color: BG }),
    ]);
  });

  it("puts the notes triangle over the background, legs half the rect", () => {
    // Half of *this* rect, not of a tile: Solo's cell reaches into the gutter
    // it shares with its block, and its triangle grows with it.
    const ops = paint({ x: 10, y: 20, w: 31, h: 40 }, HIGHLIGHT_NOTES);
    expect(ops).toEqual([
      expect.objectContaining({ op: "rect", color: BG }),
      expect.objectContaining({
        op: "polygon",
        points: [
          [10, 20],
          [25, 20],
          [10, 40],
        ],
        fill: WASH,
        outline: WASH,
      }),
    ]);
  });

  it("fills for entry and for the win, for the game that paints more than the rect", () => {
    expect(highlightFill(HIGHLIGHT_ENTRY, WASH, BG, FLASH, LEAD)).toBe(WASH);
    expect(highlightFill(HIGHLIGHT_NOTES, WASH, BG, FLASH, LEAD)).toBe(BG);
    expect(highlightFill(HIGHLIGHT_NONE, WASH, BG, FLASH, LEAD)).toBe(BG);
    expect(highlightFill(HIGHLIGHT_WIN, WASH, BG, FLASH, LEAD)).toBe(FLASH);
    expect(highlightFill(HIGHLIGHT_WIN_LEAD, WASH, BG, FLASH, LEAD)).toBe(LEAD);
  });

  it("paints a cell under the win flash in the flash color, and no triangle", () => {
    const ops = paint({ x: 0, y: 0, w: 10, h: 10 }, HIGHLIGHT_WIN);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ op: "rect", color: FLASH });
  });
});

describe("the grid of a cell's notes", () => {
  /** Whether a ring goes round the first `count` letters noted in a cell of
   * side `side`, laid out for glyphs `tailed` or not. */
  const ringed = (side: number, count: number, tailed: boolean): boolean => {
    const cell = { x: 0, y: 0, w: side, h: side };
    const thickness = Math.max(2, Math.floor(side / 20));
    const enclose = noteGrid(ringContentBox(cell, thickness), count, tailed).map(
      ({ origin, options }, j) => textBox(origin, options, "abcdefghijkl"[j]),
    );
    return ringFits(cell, { enclose, avoid: [] }, thickness, cell, true) !== null;
  };
  const sides = Array.from({ length: 80 }, (_, i) => 20 + i);

  it("leaves a hint's ring room for a letter's tail in the last row", () => {
    for (let count = 1; count <= 12; count++)
      expect(sides.filter((side) => !ringed(side, count, true))).toEqual([]);
    // Laid out for digits, the g of eight letters is cut.
    expect(sides.filter((side) => !ringed(side, 8, false)).length).toBeGreaterThan(10);
  });
});

describe("the enrolled population is derived, not listed", () => {
  /** A game is in the mechanic iff its `Ui` carries the fields — a fact about
   * the game, read off what `newUi` actually returns. */
  const noteTaking = noteTakingCellGames();

  it("looked at the whole registry (vacuity guard)", () => {
    // A floor, not an equality: a fifty-eighth game is not this guard's
    // business, and a sweep that found nothing is.
    expect(noteTaking.population).toBeGreaterThanOrEqual(50);
    expect(SCANNED_SOURCE_FILES).toBeGreaterThan(100);
  });

  it("is the note-taking games, by the shape of their Ui", () => {
    // The membership *is* asserted, unlike the population: a game acquiring
    // the fields should be a decision somebody makes, and a member losing them
    // should fail here rather than silently leave the guards below. Map and
    // Rome are members through their tap: each press is the start of a drag,
    // and only a release that commits nothing selects.
    expect(noteTaking.ids).toEqual([
      "abcd",
      "adjacent",
      "crossing",
      "group",
      "guess",
      "kakuro",
      "keen",
      "magnets",
      "map",
      "mathrax",
      "rome",
      "salad",
      "seismic",
      "solo",
      "towers",
      "undead",
      "unequal",
    ]);
  });

  // One answer across the family — keep the highlight through a mouse-driven
  // pencil mark — and the preference everywhere, so the answer is still the
  // player's.
  it("every member offers keep-highlight, defaulted on", () => {
    const members = builtGames().filter((g) => noteTaking.ids.includes(g.id));
    const off = members.filter(
      (g) => (g.ui as unknown as NoteTakingUi).notes?.typing?.keepHighlight !== true,
    );
    const unoffered = members.filter(
      (g) => !g.game.prefs?.some((p) => p.kw === "pencil-keep-highlight"),
    );
    expect(
      off.map((g) => g.id),
      "keep-highlight is not on by default",
    ).toEqual([]);
    expect(
      unoffered.map((g) => g.id),
      "no pencil-keep-highlight preference, so a player cannot turn it off — " +
        "use pencilKeepHighlightPref()",
    ).toEqual([]);
  });

  // The reverse direction, and the one a behavioral test structurally cannot
  // see: a new game could carry the three fields and hand-roll the press arm
  // beside them, which is how copies of it multiply. What
  // is being asserted is that no such code exists, so it has to be a source
  // scan — the same reasoning as `emittable-keys.test.ts`'s.
  //
  // **Two spellings, because there are two gestures**: a game whose press is
  // the selection calls `pressNoteTakingCell`, and a game whose press might
  // become a drag resolves at the release through `tapNoteTakingCell`. Keying
  // on the first alone would convict Rome and Map, which is `docs/method.md`
  // § "A scan that keys on a name" aimed at this file.
  it("every enrolled game routes its pointer press through a shared arm", () => {
    const missing = gamesNotUsing(
      noteTaking.ids,
      ["pressNoteTakingCell", "tapNoteTakingCell"].map((name) => ({
        module: "src/engine/fill/note-taking-cell.ts",
        name,
      })),
      "call",
    );
    expect(
      missing,
      "carry the note-taking Ui but call neither pressNoteTakingCell nor " +
        "tapNoteTakingCell — either route the press through one of them, or " +
        "drop the fields if the game is not really doing this mechanic.",
    ).toEqual([]);
  });
});
