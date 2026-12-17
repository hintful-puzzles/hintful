/**
 * A probed clue kind at cells, on the `digging` fixture: stakes found by
 * digging squares, laid out at the first square dug.
 */

import { describe, expect, it } from "vitest";
import * as digging from "../../generated/engine/testing/fixtures/digging/digging.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import {
  CURSOR_DOWN,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { dig as digOf } from "./dig.ts";
import { fillGame } from "./game.ts";
import { probedList } from "./probe.ts";
import { COL_CELL } from "./render/palette.ts";
import { marksOf } from "./solving.ts";

const game = fillGame("digging", digging);
const P = { w: 4, h: 4, diff: 0, sizes: { stakes: 1 } };
const probed = digging.probed;

/** The layout part of a desc of a field with stakes on `cells`, no square of
 * it dug. */
const desc = (...cells: readonly number[]) => {
  const bits = new Uint8Array(2);
  for (const c of cells) bits[c >> 3] |= 0x80 >> (c & 7);
  obfuscateBitmap(bits, 16, false);
  return `m${bin2hex(bits)}`;
};
// One stake, in the bottom right corner.
const fresh = () => game.newState(P, desc(15));
const dig = (cell: number, board = fresh()) =>
  game.executeMove(board, { probe: [cell] });
const open = (board: ReturnType<typeof fresh>) =>
  Array.from(board.values.keys()).filter((c) => board.values[c] === 2);
const ds = { tileSize: 32 } as Parameters<typeof game.interpretMove>[2];
const ALL_BUT_CORNER = Array.from({ length: 15 }, (_, c) => c);

describe("a probed clue kind at cells", () => {
  it("is dealt no clue, and opens a square with its count", () => {
    expect(probedList(probed, fresh()).at).toHaveLength(0);
    const board = dig(11);
    expect(open(board)).toEqual([11]);
    expect(probedList(probed, board).valueAt[11]).toBe(1);
    expect(board.fixed[11]).toBe(1);
  });

  it("floods from a clue of none, and is won with every safe square open", () => {
    const board = dig(0);
    expect(open(board)).toEqual(ALL_BUT_CORNER);
    expect(game.status(board)).toBe("solved");
    // The squares left are marked for the player.
    expect(board.values[15]).toBe(1);
  });

  it("floods round a flagged square, leaving it and the board unsolved", () => {
    const board = dig(0, game.executeMove(fresh(), { set: [5, 1] }));
    expect(board.values[5]).toBe(1);
    expect(board.fixed[5]).toBe(0);
    expect(game.status(board)).toBe("ongoing");
  });

  it("is not won by flags alone", () => {
    const staked = game.executeMove(fresh(), { set: [15, 1] });
    expect(game.status(staked)).toBe("ongoing");
  });

  it("dies on a square whose answer is not opened, revealing nothing", () => {
    const board = dig(15);
    expect(board.dead).toEqual([15]);
    expect(open(board)).toEqual([]);
    expect(game.status(board)).toBe("ongoing");
    expect(game.deal.timerHolds?.(board)).toBe(true);
  });

  it("asks for no flag to be taken off a dead board, which takes no move", () => {
    const staked = game.executeMove(dig(11), { set: [14, 1] });
    expect(game.mistakes?.find?.(staked)).toHaveLength(1);
    expect(game.mistakes?.find?.(dig(15, staked))).toEqual([]);
    const plan = game.hint?.plan(dig(15, staked));
    expect(plan).toMatchObject({ ok: false });
  });

  it("counts each death, and takes no move while dead", () => {
    const board = fresh();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    const press = (button: number, b = board) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, button);
    press(CURSOR_DOWN);
    const made = press(CURSOR_SELECT);
    expect(made).toEqual({ probe: [15] });
    expect(ui.deaths).toBe(1);
    const dead = dig(15);
    expect(press(CURSOR_SELECT2, dead)).toBeNull();
    expect(game.statusbarText?.(dead, ui)).toBe("Stakes: 0 / 1 · DEAD! · Deaths: 1");
  });

  it("opens with the primary button and stakes with the secondary", () => {
    const board = fresh();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 0, y: 0, visible: true });
    const key = (button: number, b = board) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, button);
    expect(key(CURSOR_SELECT)).toEqual({ probe: [0] });
    expect(key(CURSOR_SELECT2)).toEqual({ set: [0, 1] });
    // Neither opens a staked square.
    expect(key(CURSOR_SELECT, game.executeMove(board, { set: [0, 1] }))).toBeNull();
  });

  it("opens the square the button is let go on, showing nothing before", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const size = game.computeSize(P, 32);
    const at = (c: number) => ({
      x: ((c % 4) + 0.5) * (size.w / 4),
      y: (Math.floor(c / 4) + 0.5) * (size.h / 4),
    });
    const send = (c: number, button: number) =>
      game.interpretMove(board, ui, ds, at(c), button);
    send(15, LEFT_BUTTON);
    expect(ui.deaths).toBe(0);
    send(11, LEFT_DRAG);
    expect(send(11, LEFT_RELEASE)).toEqual({ probe: [11] });
    expect(ui.deaths).toBe(0);
  });

  // Square 11 counts the one stake, in 15; the chord's move, and the board it
  // leaves, with `marked` staked.
  const chorded = (marked: number) => {
    const board = game.executeMove(dig(11), { set: [marked, 1] });
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    const made = game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT);
    return { board, ui, made };
  };

  it("opens the rest round a number whose stakes are all marked", () => {
    const { board, made } = chorded(15);
    expect(made).toEqual({ probe: [6, 7, 10, 14] });
    expect(game.status(game.executeMove(board, { probe: [6, 7, 10, 14] }))).toBe(
      "solved",
    );
  });

  it("dies on a chord past a wrong stake, opening nothing", () => {
    const { board, ui, made } = chorded(14);
    expect(made).toEqual({ probe: [6, 7, 10, 15] });
    expect(ui.deaths).toBe(1);
    const dead = game.executeMove(board, { probe: [6, 7, 10, 15] });
    expect(dead.dead).toEqual([15]);
    expect(open(dead)).toEqual([11]);
  });

  it("chords only a number with all its stakes marked", () => {
    const board = dig(11);
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    expect(game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT)).toBeNull();
  });

  it("shows which squares a chord would open while the button is held", () => {
    const board = game.executeMove(dig(11), { set: [15, 1] });
    const id = `w4h4n1:${desc(15)}`;
    const size = game.computeSize(P, 32);
    const at = (c: number) => ({
      x: ((c % 4) + 0.5) * (size.w / 4),
      y: (Math.floor(c / 4) + 0.5) * (size.h / 4),
    });
    const held = (from: number) =>
      renderScenario({
        game,
        id,
        moves: [{ probe: [11] }, { set: [15, 1] }],
        presses: [LEFT_BUTTON],
        at: at(from),
      }).recording.ops;
    const still = renderScenario({
      game,
      id,
      moves: [{ probe: [11] }, { set: [15, 1] }],
    }).recording.ops;
    // Pressing an empty square shows nothing; the number shows the chord.
    expect(held(0)).toEqual(still);
    expect(held(11)).not.toEqual(still);
    const ui = game.newUi(board);
    const send = (c: number, button: number) =>
      game.interpretMove(board, ui, ds, at(c), button);
    // A drag from an empty square chords nothing.
    send(0, LEFT_BUTTON);
    send(11, LEFT_DRAG);
    expect(send(11, LEFT_RELEASE)).not.toHaveProperty("probe");
  });

  /** The frame after `moves`, and the colors of the fills covering each
   * square's middle, the last on top. */
  const drawn = (...moves: Parameters<typeof game.executeMove>[1][]) => {
    const { recording, palette, size } = renderScenario({
      game,
      id: `w4h4n1:${desc(15)}`,
      moves,
      settle: true,
    });
    const rgb = (c: number) => palette[c];
    const surface = (cell: number) => {
      const x = ((cell % 4) + 0.5) * (size.w / 4);
      const y = (Math.floor(cell / 4) + 0.5) * (size.h / 4);
      const under = recording.ops.flatMap((o) =>
        o.op === "rect" && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h
          ? [rgb(o.color)]
          : [],
      );
      return under.at(-1);
    };
    const texts = recording.ops.flatMap((o) =>
      o.op === "text" ? [{ text: o.text, color: rgb(o.color) }] : [],
    );
    return { ops: recording.ops, surface, texts, rgb };
  };

  it("lifts a covered square off an opened one, which shows its count", () => {
    const { surface, texts, rgb } = drawn({ probe: [11] });
    expect(surface(11)).not.toEqual(surface(0));
    // The opened square shows the board's ground, which the covered one is
    // lifted off.
    expect(surface(11)).toEqual(rgb(COL_CELL));
    expect(texts.map((t) => t.text)).toEqual(["1"]);
    // A square opened with no stake round it says nothing.
    const flooded = drawn({ probe: [0] });
    expect(flooded.texts.map((t) => t.text)).toEqual(["1", "1", "1"]);
    expect(flooded.surface(0)).toEqual(surface(11));
  });

  it("draws a number in its value's ink, washed where too many flags surround it", () => {
    const one = drawn({ probe: [11] });
    const over = drawn({ probe: [11] }, { set: [15, 1] }, { set: [14, 1] });
    expect(over.texts.find((t) => t.text === "1")?.color).toEqual(one.texts[0].color);
    expect(over.surface(11)).not.toEqual(one.surface(11));
  });

  it("outlines the square died on when a hint is asked for", () => {
    const { midend, palette, recording } = renderScenario({
      game,
      id: `w4h4n1:${desc(15)}`,
      moves: [{ probe: [15] }],
      settle: true,
    });
    expect(midend.hint()).toContain("You dug into a stake.");
    const asked = new RecordingDrawing(palette);
    midend.forceRedraw(asked);
    expect(asked.ops).not.toEqual(recording.ops);
  });

  it("shows what was set off on the square died on", () => {
    const dead = drawn({ probe: [15] });
    const alive = drawn({ probe: [11] });
    expect(dead.surface(0)).toEqual(alive.surface(0));
    const rects = (f: typeof dead) => f.ops.filter((o) => o.op === "rect").length;
    expect(rects(dead)).toBeGreaterThan(rects(drawn()));
  });

  it("blinks the move that dies, and no other", () => {
    const ui = game.newUi(fresh());
    const flash = (cell: number, dir: number) =>
      game.flashLength?.(fresh(), dig(cell), dir, ui);
    expect(flash(15, 1)).toBeGreaterThan(0);
    expect(flash(15, -1)).toBe(0);
    expect(flash(11, 1)).toBe(0);
  });

  it("counts the squares left to open once they are few", () => {
    const board = game.executeMove(game.executeMove(fresh(), { set: [5, 1] }), {
      set: [6, 1],
    });
    const said = (b: typeof board) => game.statusbarText?.(b, game.newUi(b));
    expect(said(board)).toBe("Stakes: 2 / 1");
    expect(said(dig(0, board))).toBe("Stakes: 2 / 1 · 2 safe squares remain");
    expect(said(dig(11))).toBe("Stakes: 0 / 1");
  });

  it("is solved by opening what is safe", () => {
    const solved = game.solve(fresh(), dig(15));
    if (!solved.ok) throw new Error(solved.error);
    const board = game.executeMove(dig(15), solved.move);
    expect(game.status(board)).toBe("solved");
    expect(board.dead).toBeNull();
    expect(() => game.executeMove(fresh(), { set: [0, 2] })).toThrow("by a probe");
  });
});

describe("an answer dealt at the first probe", () => {
  const THREE = { ...P, sizes: { stakes: 3 } };
  const dealt = () => game.newDesc(THREE, randomNew("digging")).desc;
  const undug = () => game.newState(THREE, dealt());
  /** The move the primary key makes on `board` with the cursor on cell `c`. */
  const keyed = (board: ReturnType<typeof undug>, c: number) => {
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: c % 4, y: Math.floor(c / 4), visible: true });
    const made = game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT);
    if (made === null || typeof made !== "object" || !("deal" in made))
      throw new Error("no square was dug");
    return made;
  };
  const stakesOf = (board: ReturnType<typeof undug>) =>
    Array.from(board.values.keys()).filter((c) => board.held?.[c] === 1);
  const around = (c: number) =>
    [c, ...[0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((x) => y * 4 + x))].filter(
      (d) =>
        Math.abs((d % 4) - (c % 4)) <= 1 &&
        Math.abs(Math.floor(d / 4) - Math.floor(c / 4)) <= 1,
    );

  it("is dealt no answer, and writes what it is dealt from", () => {
    expect(dealt()).toMatch(/^r3,u,[0-9a-f]+$/);
    const board = undug();
    expect(board.held).toBeNull();
    expect(game.status(board)).toBe("ongoing");
    expect(game.deal.supersededDesc?.(board)).toBeNull();
    expect(game.solve(board, board).ok).toBe(false);
    const flagged = game.executeMove(board, { set: [0, 1] });
    expect(game.mistakes?.find?.(flagged)).toEqual([]);
    expect(game.statusbarText?.(flagged, game.newUi(flagged))).toBe("Stakes: 1 / 3");
  });

  it("deals round whichever square is dug first, which floods", () => {
    for (let c = 0; c < 16; c++) {
      const move = keyed(undug(), c);
      const board = game.executeMove(undug(), move);
      expect(board.dead).toBeNull();
      expect(probedList(probed, board).valueAt[c]).toBe(0);
      expect(stakesOf(board)).toHaveLength(3);
      expect(stakesOf(board).filter((p) => around(c).includes(p))).toEqual([]);
      expect(keyed(undug(), c)).toEqual(move);
    }
  });

  // The fixture's techniques, written over again: the squares a player
  // opens from `board` by them.
  const dugOut = (board: ReturnType<typeof undug>, side: number) => {
    const near = (c: number) =>
      Array.from(board.values.keys()).filter(
        (d) =>
          d !== c &&
          Math.abs((d % side) - (c % side)) <= 1 &&
          Math.abs(Math.floor(d / side) - Math.floor(c / side)) <= 1,
      );
    let now = board;
    const staked = new Set<number>();
    const unknownRound = (c: number) =>
      near(c).filter((d) => !now.fixed[d] && !staked.has(d));
    const needed = (c: number) =>
      probedList(probed, now).valueAt[c] - near(c).filter((d) => staked.has(d)).length;
    /** Two numbers that differ by all the first's own squares. */
    const beyond = (a: number) => {
      for (const b of now.values.keys()) {
        if (b === a || !now.fixed[a] || !now.fixed[b]) continue;
        const [A, B] = [unknownRound(a), unknownRound(b)];
        const own = A.filter((d) => !B.includes(d));
        const other = B.filter((d) => !A.includes(d));
        if (own.length + other.length === 0) continue;
        if (Math.abs((a % side) - (b % side)) > 2) continue;
        if (Math.abs(Math.floor(a / side) - Math.floor(b / side)) > 2) continue;
        if (needed(a) - needed(b) !== own.length) continue;
        for (const d of own) staked.add(d);
        if (other.length > 0) now = game.executeMove(now, { probe: other });
        return true;
      }
      return false;
    };
    for (let again = true; again; ) {
      again = false;
      for (const c of now.values.keys()) {
        if (!now.fixed[c]) continue;
        const clue = probedList(probed, now).valueAt[c];
        const closed = near(c).filter((d) => !now.fixed[d]);
        const unknown = closed.filter((d) => !staked.has(d));
        if (unknown.length === 0) continue;
        if (closed.length === clue) {
          for (const d of unknown) staked.add(d);
          again = true;
        } else if (closed.length - unknown.length === clue) {
          now = game.executeMove(now, { probe: unknown });
          again = true;
        }
      }
      for (const c of now.values.keys()) again = beyond(c) || again;
    }
    return now;
  };

  it("deals only boards its techniques dig out from the first square", () => {
    const params = { w: 6, h: 6, diff: 0, sizes: { stakes: 9 } };
    for (let seed = 0; seed < 4; seed++) {
      const fresh = game.newState(
        params,
        game.newDesc(params, randomNew(`mend ${seed}`)).desc,
      );
      for (let c = 0; c < 36; c++) {
        const ui = game.newUi(fresh);
        Object.assign(ui.cursor, { x: c % 6, y: Math.floor(c / 6), visible: true });
        const move = game.interpretMove(
          fresh,
          ui,
          ds,
          { x: 0, y: 0 },
          CURSOR_SELECT,
        ) as Parameters<typeof game.executeMove>[1];
        const board = game.executeMove(fresh, move);
        expect(board.held?.filter((v) => v === 1)).toHaveLength(9);
        expect(game.status(dugOut(board, 6)), `seed ${seed} square ${c}`).toBe(
          "solved",
        );
      }
    }
  });

  it("deals the same board however the squares were flagged before", () => {
    for (let c = 0; c < 16; c++) {
      // Every other square flagged, which no answer of three stakes is.
      let flagged = undug();
      for (let p = 0; p < 16; p++)
        if (p !== c) flagged = game.executeMove(flagged, { set: [p, 1] });
      expect(keyed(flagged, c)).toEqual(keyed(undug(), c));
    }
  });

  it("counts no death on the first dig", () => {
    const board = undug();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 0, y: 0, visible: true });
    game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT);
    expect(ui.deaths).toBe(0);
  });

  it("is named after by the layout and the square dug, which opens the same board", () => {
    const board = game.executeMove(undug(), keyed(undug(), 5));
    const named = game.deal.supersededDesc?.(board);
    expect(named).toMatch(/^1,1,m[0-9a-f]{4}$/);
    const loaded = game.newState(THREE, named as string);
    expect(loaded.held).toEqual(board.held);
    expect(loaded.values).toEqual(board.values);
    expect(loaded.fixed).toEqual(board.fixed);
    expect(game.deal.supersededDesc?.(loaded)).toBe(named);
  });

  it("replays the answer the move carries, whatever the deal would draw", () => {
    const board = game.executeMove(undug(), { probe: [0], deal: [15, 14, 13] });
    expect(stakesOf(board)).toEqual([13, 14, 15]);
  });

  it("refuses a move that dealt no such answer", () => {
    const refused = (move: Parameters<typeof game.executeMove>[1]) => () =>
      game.executeMove(undug(), move);
    expect(refused({ probe: [0] })).toThrow("not dealt yet");
    expect(refused({ probe: [0], deal: [1, 14, 15] })).toThrow("that way");
    expect(refused({ probe: [0], deal: [14, 15] })).toThrow("that way");
    expect(refused({ probe: [0], deal: [15, 15, 14] })).toThrow("no cell 15");
    expect(() => game.executeMove(fresh(), { probe: [0], deal: [15] })).toThrow(
      "dealt already",
    );
  });

  it("reads a layout's own count, and one left unmasked", () => {
    const board = game.newState(THREE, "0,0,u0007");
    expect(stakesOf(board)).toEqual([13, 14, 15]);
    expect(game.statusbarText?.(board, game.newUi(board))).toBe(
      "Stakes: 0 / 3 · 1 safe square remains",
    );
    expect(game.newState(THREE, desc(15)).undealt).toBeNull();
  });

  it("refuses a desc that no board is", () => {
    const load = (d: string) => () => game.newState(THREE, d);
    // A stake beside the square the desc says was dug first.
    expect(load("2,2,u0001")).toThrow();
    expect(load("0,0,u000")).toThrow();
    expect(load(dealt().replace("r3", "r8"))).toThrow();
    expect(load(`${dealt()}0`)).toThrow();
    expect(load(dealt().replace("r3", "r7"))).not.toThrow();
  });
});

describe("the params of a board that is dug", () => {
  const SEVEN = { w: 4, h: 4, diff: 0, sizes: { stakes: 7 } };

  it("leaves the count out of a brief ID, whose desc says it", () => {
    expect(game.encodeParams(SEVEN, false)).toBe("w4h4");
    expect(game.encodeParams(SEVEN, true)).toBe("w4h4n7");
    expect(game.decodeParams("w4h4n7")).toEqual(game.decodeParams("w4h4n7X3Y12"));
  });

  it("reads a share of the squares typed for the count", () => {
    const item = game.paramConfig?.find((i) => i.kw === "stakes");
    if (item?.type !== "string") throw new Error("no field");
    const p = { ...SEVEN };
    item.set(p, "40%");
    expect(p.sizes).toEqual({ stakes: 6 });
  });

  it("keeps nine squares clear of the count", () => {
    expect(game.validateParams?.(SEVEN, true)).toBeNull();
    expect(game.validateParams?.({ ...SEVEN, sizes: { stakes: 8 } }, true)).toBe(
      "There must be at least 9 more squares than stakes.",
    );
  });
});

describe("the hint of a board that is dug", () => {
  const BIG = { w: 6, h: 6, diff: 0, sizes: { stakes: 9 } };
  const hint = () => {
    if (game.hint === undefined) throw new Error("no hint");
    const { plan, keepTrack, refreshStep } = game.hint;
    if (refreshStep === undefined) throw new Error("no refresh");
    return { plan, keepTrack, refreshStep };
  };
  /** The squares a step rings. */
  const ringed = (step: ReturnType<typeof planned>[number]) => {
    const marks = step.highlights;
    if (marks === undefined || !("targets" in marks)) throw new Error("no ring");
    return marks.targets.flatMap((t) => ("y" in t ? [t] : []));
  };
  const planned = (board: ReturnType<typeof fresh>) => {
    const plan = hint().plan(board);
    if (!plan.ok) throw new Error("no hint");
    return plan.steps;
  };

  it("opens the middle square of a board with no answer yet", () => {
    const board = game.newState(BIG, game.newDesc(BIG, randomNew("first")).desc);
    const [step] = planned(board);
    expect(step.explanation).toContain("dig this square to begin");
    expect(ringed(step)).toEqual([{ x: 3, y: 3, value: 2 }]);
    const after = game.executeMove(board, step.move);
    expect(game.status(after)).toBe("ongoing");
    expect(hint().keepTrack(step.move, step, board)).toBe("completed");
    expect(hint().refreshStep(step, after)).toBeNull();
  });

  it("digs out every board it deals, following itself", () => {
    let both = 0;
    for (let seed = 0; seed < 6; seed++) {
      let board = game.newState(BIG, game.newDesc(BIG, randomNew(`dig ${seed}`)).desc);
      for (let plans = 0; game.status(board) !== "solved"; plans++) {
        expect(plans).toBeLessThan(40);
        const steps = planned(board);
        for (const step of steps) {
          if (game.status(board) === "solved") break;
          // No step asks for a square an earlier one's flood opened.
          const now = hint().refreshStep(step, board);
          if (now === null || now === undefined) throw new Error("nothing to do");
          if (now.continuesPrevious) both++;
          expect(hint().keepTrack(now.move, { ...now }, board)).toBe("completed");
          board = game.executeMove(board, now.move);
          expect(board.dead).toBeNull();
        }
      }
    }
    // Some firing marked and opened, a step each.
    expect(both).toBeGreaterThan(0);
  });

  /** A dealt board with its first square open. */
  const begun = (seed: string) => {
    const board = game.newState(BIG, game.newDesc(BIG, randomNew(seed)).desc);
    return game.executeMove(board, planned(board)[0].move);
  };
  const asked = (board: ReturnType<typeof fresh>, key: "set" | "probe") =>
    planned(board).flatMap((s) =>
      key in s.move ? ringed(s).map((t) => t.y * 6 + t.x) : [],
    );

  it("takes no mark for a premise, and asks for none twice", () => {
    const board = begun("marks");
    let marked = board;
    for (const c of board.values.keys())
      if (board.held?.[c] === 1) marked = game.executeMove(marked, { set: [c, 1] });
    expect(asked(board, "set").length).toBeGreaterThan(0);
    // Every stake marked: the numbers prove what they did, and no mark is asked.
    expect(asked(marked, "set")).toEqual([]);
    expect(asked(marked, "probe")[0]).toBe(asked(board, "probe")[0]);
  });

  it("follows a probe step square by square", () => {
    let found = false;
    for (let seed = 0; seed < 10 && !found; seed++) {
      let board = begun(`follow ${seed}`);
      const steps = planned(board);
      const k = steps.findIndex(
        (s) => "probe" in s.move && (s.move.probe?.length ?? 0) > 1,
      );
      if (k < 0) continue;
      for (const s of steps.slice(0, k)) board = game.executeMove(board, s.move);
      const step = hint().refreshStep(steps[k], board);
      if (step === null || step === undefined || !("probe" in step.move)) continue;
      const squares = step.move.probe ?? [];
      const after = game.executeMove(board, { probe: [squares[0]] });
      if (squares.every((c) => after.values[c] === 2)) continue;
      found = true;
      const followed = { ...step };
      expect(hint().keepTrack({ probe: [squares[0]] }, followed, board)).toBe(
        "onTrack",
      );
      expect(followed.move).not.toEqual(step.move);
      expect(hint().keepTrack({ set: [squares[1], 1] }, followed, after)).toBe("off");
    }
    expect(found).toBe(true);
  });

  it("names each number by what it shows, the plan's own openings included", () => {
    let later = 0;
    let apart = 0;
    for (let seed = 0; seed < 20; seed++) {
      const board = begun(`name ${seed}`);
      let now = board;
      for (const step of planned(board)) {
        // A number the board had not opened when the plan was made.
        const named = step.words?.refs.filter((r) => r.role === "outline") ?? [];
        for (const e of named.flatMap((r) => r.elements as { x: number; y: number }[]))
          if (board.values[e.y * 6 + e.x] !== 2) later++;
        if (/\b(upper|lower|left|right) \d/.test(step.explanation)) apart++;
        expect(step.explanation).not.toMatch(/the (outlined )?-1/);
        now = game.executeMove(now, step.move);
      }
    }
    expect(later).toBeGreaterThan(0);
    expect(apart).toBeGreaterThan(0);
  });

  it("tells the ladder every square a flood opened", () => {
    const dug = digOf(digging, fresh());
    const { marks } = marksOf(digging, dug.board);
    marks.place(0, 2);
    expect(dug.open(marks)).toBe(true);
    for (const c of ALL_BUT_CORNER) expect(marks.value(c)).toBe(2);
    expect(dug.done()).toBe(true);
  });

  it("refuses on a dead board, pointing at the square", () => {
    const plan = hint().plan(dig(15));
    if (plan.ok) throw new Error("hinted a dead board");
    expect(String(plan.error)).toContain("You dug into a stake. Undo.");
  });

  it("refuses a game ID its techniques cannot dig out", () => {
    // Stakes on squares 2 and 8, square 0 opened first.
    const p = { w: 4, h: 4, diff: 0, sizes: { stakes: 2 } };
    const stuck = game.newState(p, "0,0,m08a9");
    expect(game.deal.finishesByDeduction?.(stuck)).toBe(false);
    const finished = game.newState({ ...P }, `0,0,${desc(15)}`);
    expect(game.deal.finishesByDeduction?.(finished)).toBe(true);
  });
});
