/**
 * **One answer per gesture, across the whole note-taking family.**
 *
 * The mechanic's own arms are unit-tested in `note-taking-cell.test.ts`. What
 * is asserted here is that every member *reaches* them the same way, which a
 * unit test structurally cannot see: Rome's and Map's pointer press starts a
 * drag, so their selection happens at the **release**, and a game whose press
 * threw the answer away could still pass a direct call to the arm it never
 * makes. So every case below drives the game's own `interpretMove` through a
 * real `Midend`, press and release, exactly as the frontend does.
 *
 * Two rules:
 *
 *  1. **A tap on the selected cell puts the highlight away** — or the game
 *     answers the re-press some other way, which it can only do by recording
 *     it. What is banned is the third outcome, a repeat tap that *changes
 *     nothing*: a press that hides the highlight to begin a possible drag has,
 *     by the release, thrown away the "is it already selected?" the arm asks,
 *     and the tap re-selects what is already selected for ever.
 *  2. **With sticky pencil mode on, a right tap never hides a showing
 *     highlight.** The sticky toggle is a *mode switch*: it deliberately leaves
 *     the highlight alone, and "alone" means "hidden" in a game whose press has
 *     already taken it down. A member whose right tap switches the mode nowhere
 *     selects with it as with the left (Magnets', whose plain press goes round
 *     a cycle and which selects in notes alone), and rule 1 holds it.
 *
 * **Neither rule carries a roster of exemptions.** Rule 1's escape is derived
 * from what the game does — Crossing flips `ui.dir` between across and down
 * when the re-pressed cell is a crossing, which is a crossword convention and a
 * decision about that puzzle — and a member is still required to put the
 * highlight away *somewhere*, so a game cannot buy its way out by answering
 * every re-press with a twitch. Rule 2 needs no escape: it is stated without
 * the qualifier "on a cell that can take no mark" because it
 * holds unqualified, every other path through the sticky branch ending with the
 * highlight shown. The carve-out is exercised deliberately rather than hoped
 * for — the sweep counts the taps that took it, per member, and a member that
 * reached zero of them fails instead of reporting health.
 */

import { describe, expect, it } from "vitest";
import "../generated/games.ts";
import type { Point } from "../engine/contract/types.ts";
import {
  LEFT_BUTTON,
  LEFT_RELEASE,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../engine/input/pointer.ts";
import { type AnyGame, builtGames, enrolledIn } from "../engine/testing/enrollment.ts";
import { fingerprint, probeBoard, probePoints } from "../engine/testing/input-probe.ts";

/** The fields that make a game a member — the same derivation
 * `note-taking-cell.test.ts` makes, for the same reason. */
const noteTaking = enrolledIn(
  (g) =>
    typeof g.ui["pencilMode"] === "boolean" &&
    typeof g.ui["cursorFromKeyboard"] === "boolean",
);

/** The highlight as the mechanic keeps it, plus everything else the `Ui` holds
 * — the second of which is only ever compared with itself, to tell "the game
 * answered this press" from "nothing happened". */
interface Selection {
  x: number;
  y: number;
  visible: boolean;
  pencilMode: boolean;
  sticky: boolean;
  /** A digest of the whole `Ui`. */
  all: string;
}

/** A member's probe board, read as the highlight the mechanic keeps. */
function member(game: AnyGame, id: string) {
  // The player's choice, not a `newUi` default: this is the mode rule 2 is
  // about, and `applyPrefs` re-applies it across every new board. A game
  // without the preference (Group) simply never gains the field, which is how
  // it stays out of rule 2 without anybody keeping a roster.
  const board = probeBoard(game, id, { preferences: { "sticky-pencil-mode": true } });
  const { m } = board;

  const selection = (): Selection => {
    const ui = board.ui() as Record<string, unknown>;
    const cursor = ui["cursor"] as { x: number; y: number; visible: boolean };
    return {
      ...cursor,
      pencilMode: ui["pencilMode"] === true,
      sticky: ui["pencilSticky"] === true,
      all: JSON.stringify(ui),
    };
  };
  const tap = (p: Point, button: number) => {
    m.processInput(p.x, p.y, button);
    m.processInput(p.x, p.y, button === RIGHT_BUTTON ? RIGHT_RELEASE : LEFT_RELEASE);
  };
  // A board whose plain press goes round a cycle (Magnets') selects in notes
  // alone: where no plain tap selects anywhere, each fresh board starts in
  // notes, switched on as its player does.
  const selectsPlain = probePoints(m.preferredSize()).some((p) => {
    board.reset();
    tap(p, LEFT_BUTTON);
    return selection().visible;
  });
  const reset = () => {
    board.reset();
    if (!selectsPlain) m.processInput(0, 0, PENCIL_MODE_BUTTON);
  };
  return { m, selection, tap, reset };
}

/** One member's answers to rule 1, over every point on its board where a first
 * tap selects. */
interface RepeatTaps {
  /** Points where the repeat tap put the highlight away — the rule. */
  away: number;
  /** Points where the game answered the re-press some other way and recorded
   * it, with the first such point for the failure message. */
  answered: string[];
  /** Points where the repeat tap changed nothing at all — the defect. */
  inert: string[];
}

function repeatTaps(game: AnyGame, id: string): RepeatTaps {
  const { m, selection, tap, reset } = member(game, id);
  const out: RepeatTaps = { away: 0, answered: [], inert: [] };
  for (const p of probePoints(m.preferredSize())) {
    reset();
    tap(p, LEFT_BUTTON);
    const first = selection();
    if (!first.visible) continue;
    tap(p, LEFT_BUTTON);
    const second = selection();
    const at = `(${p.x},${p.y})`;
    if (!second.visible) out.away++;
    else if (second.all !== first.all) out.answered.push(at);
    else out.inert.push(at);
  }
  return out;
}

/** What a sweep of sticky right taps found: where one hid the highlight,
 * how often one switched the mode, and how often it did so on a cell that
 * holds something. */
interface RightTaps {
  hides: string[];
  switches: number;
  carveOuts: number;
}

/** Right-tap every probe point of member `id` with the highlight held
 * elsewhere; `null` where the game has no sticky preference, so no sticky
 * rule. */
function stickyRightTaps(game: AnyGame, id: string): RightTaps | null {
  const { m, selection, tap, reset } = member(game, id);
  if (!selection().sticky) return null;
  const points = probePoints(m.preferredSize());
  /** The game's own first board element, off its keypad — what the prime
   * below puts into a cell to make it refuse a mark. */
  const element = game.input?.requestKeys?.(game.defaultParams())?.[0]?.button ?? null;

  // A place the highlight shows, to hold it while the right tap lands
  // somewhere else. Derived by trying, never tabulated: a table of each
  // game's selectable cells is a manifest, and one that rots quietly.
  const home =
    points.find((p) => {
      reset();
      tap(p, LEFT_BUTTON);
      return selection().visible;
    }) ?? null;
  expect(home, `${id}: no tap anywhere on the board selects`).not.toBeNull();
  if (home === null) return null;

  // Whether a right tap switched the mode anywhere: a board whose right
  // button selects in notes as the left does (Magnets') has no sticky
  // branch for the sweep to reach.
  const out: RightTaps = { hides: [], switches: 0, carveOuts: 0 };
  for (const q of points) {
    // Most members have no cell that refuses a mark until the player has
    // filled one — a fresh Keen or Rome is empty everywhere the pointer can
    // reach — so the carve-out is unreachable on an untouched board. The
    // prime fills the cell the way that game's own player would: select it
    // and press the first element off its keypad, which is the one "put
    // something here" gesture every member has and none of them share the
    // spelling of. It runs only while the plain pass has not reached the
    // branch.
    for (const prime of out.carveOuts === 0 ? [false, true] : [false]) {
      reset();
      let filled = false;
      if (prime) {
        if (element === null) continue;
        const empty = fingerprint(m);
        tap(q, LEFT_BUTTON);
        m.processInput(0, 0, element);
        filled = fingerprint(m) !== empty;
      }
      tap(home, LEFT_BUTTON);
      const before = selection();
      if (!before.visible) continue;

      tap(q, RIGHT_BUTTON);
      const after = selection();
      if (!after.visible) out.hides.push(`${id}: at (${q.x},${q.y})`);

      // The carve-out reached, proved from the two facts that define it and
      // from nothing about the highlight — which is the state under test, so
      // reading it here would make the sweep's power depend on the very
      // defect it is measuring. The cell holds something (so it refuses a
      // mark, in every member's vocabulary), and the mode switched (so the
      // sticky branch is the one that ran).
      if (after.pencilMode !== before.pencilMode) out.switches++;
      if (filled && after.pencilMode !== before.pencilMode) out.carveOuts++;
    }
  }
  return out;
}

describe("the select-or-drag gesture answers like every other press", () => {
  it("finds the members, derived from what their Ui carries", () => {
    // The vacuity guard: every assertion below iterates this list, so an empty
    // one would pass in perfect silence.
    expect(noteTaking.population).toBeGreaterThanOrEqual(50);
    expect(noteTaking.ids.length).toBeGreaterThanOrEqual(13);
  });

  it("a tap on the selected cell puts the highlight away", () => {
    const inert: string[] = [];
    const never: string[] = [];
    for (const { id, game } of builtGames()) {
      if (!noteTaking.ids.includes(id)) continue;
      const taps = repeatTaps(game, id);
      if (taps.inert.length > 0)
        inert.push(`${id}: ${taps.inert.length} inert, first at ${taps.inert[0]}`);
      // The power argument, and what stops a game buying its way out of the
      // rule by answering every re-press with a twitch: somewhere on the board
      // the repeat tap has to be the deselect.
      if (taps.away === 0)
        never.push(`${id}: ${taps.answered.length} answered otherwise, 0 deselects`);
    }
    expect(
      inert,
      "a repeat tap changed nothing — the press threw away whether the cell " +
        "was already selected, so the tap re-selected it",
    ).toEqual([]);
    expect(
      never,
      "no repeat tap anywhere on the board puts the highlight away",
    ).toEqual([]);
  });

  it("a sticky right tap never hides a showing highlight", () => {
    const hidden: string[] = [];
    const unreached: string[] = [];
    const checked: string[] = [];

    for (const { id, game } of builtGames()) {
      if (!noteTaking.ids.includes(id)) continue;
      const sweep = stickyRightTaps(game, id);
      if (sweep === null) continue;
      const { hides, switches, carveOuts } = sweep;
      // A right tap that switches nothing selects as the left does, and rule 1
      // holds it instead.
      if (switches > 0) hidden.push(...hides);
      if (carveOuts === 0 && switches > 0) unreached.push(id);
      checked.push(id);
    }

    // The instrument before the finding: a sweep that never reached the branch
    // rule 2 is about would pass over nothing and report health, so what the
    // sweep exercised is asserted before what it concluded.
    expect(
      unreached,
      "no sticky right tap reached the mode-switch carve-out, so the rule was " +
        "asserted over a sweep that never exercised it",
    ).toEqual([]);
    expect(checked.length).toBeGreaterThanOrEqual(12);
    expect(
      hidden,
      "a sticky right tap put the highlight away — the mode switch is not a " +
        "selection, so it must leave the highlight exactly where it was",
    ).toEqual([]);
  });
});
