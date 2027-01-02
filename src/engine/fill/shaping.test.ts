/**
 * A board divided into pentominoes, on the `shaping` fixture: the deal's
 * division (`walls.pentominoes`), a clue whose letters are an alphabet of their
 * own (`letters`) written in a run-letter stream, and a finished region in its
 * shape's color, with the shapes picked, written and laid (`play.shapes`).
 */

import { describe, expect, it } from "vitest";
import * as shaping from "../../generated/engine/testing/fixtures/shaping/shaping.compiled.ts";
import { PENTOMINO_LETTERS, pentominoOf } from "../board/pentominoes.ts";
import { SHAPE_FILLS } from "../color/colors.ts";
import { GOAL_WASH, INK } from "../color/palette.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import { DESC_OUT_OF_RANGE, descValue, validateDesc } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Color, KeyLabel, Point, Rect } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { wallGroups } from "../solve/described-rules.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { BACK_KEY, shapeKey } from "./shaping/input.ts";
import { letterEdit, wallLaying } from "./shaping/lay.ts";
import { letterSlot } from "./shaping/state.ts";
import { solveBoard } from "./solving.ts";

const game = fillGame("shaping", shaping);
const keyOf = (shape: number): number => shapeKey(wallLaying(shaping), shape);
const p = { ...game.defaultParams(), w: 5, h: 5 };
const sp = paramSpaceOf(shaping, p);
// A board dealt from a fixed seed.
const { desc, aux } = dealFill(shaping, shaping.deal, p, randomNew("shaping"));
const clues = descValue(
  decodeDesc<shaping.Dealt>(shaping.deal, sp, shaping.clueMax, desc),
).clues;
const start = game.newState(p, desc);

describe("a clue whose letters are an alphabet of their own", () => {
  it("is written as its letter, a lowercase letter a run without one", () => {
    expect(encodeDesc(shaping, shaping.deal, sp, clues)).toBe(desc);
    const read = descValue(
      decodeDesc<shaping.Dealt>(shaping.deal, sp, shaping.clueMax, "FaIv"),
    );
    expect([...read.clues.letter.at]).toEqual([0, 2]);
    expect([...read.clues.letter.v]).toEqual([0, 1]);
    // A is a letter, and no pentomino's.
    expect(validateDesc(game, p, "Ab")).not.toBeNull();
    expect(validateDesc(game, p, "Ab")).not.toBe(DESC_OUT_OF_RANGE);
  });

  it("is drawn as its letter", () => {
    const texts = renderScenario({ game, id: `5x5:${desc}` }).recording.ops.flatMap(
      (o) => (o.op === "text" ? [o.text] : []),
    );
    expect(texts.sort()).toEqual(
      [...clues.letter.v].map((v) => PENTOMINO_LETTERS[v]).sort(),
    );
  });
});

describe("a deal of pentominoes", () => {
  it.each([
    [5, 5],
    [6, 10],
  ])("is finished by the ladder, every letter its region's shape: %ix%i", (w, h) => {
    const q = { ...p, w, h };
    const on = paramSpaceOf(shaping, q);
    for (const seed of ["a", "b", "c"]) {
      const dealt = dealFill(shaping, shaping.deal, q, randomNew(seed));
      const held = descValue(
        decodeDesc<shaping.Dealt>(shaping.deal, on, shaping.clueMax, dealt.desc),
      ).clues;
      const got = solveBoard(shaping, newBoard(shaping, w, h, held), shaping.TIER.easy);
      expect(got.verdict).toBe("solved");
      const regions = [
        ...wallGroups(got.values, on, shaping.play.primary).cells.values(),
      ];
      expect(regions.map((r) => r.length)).toEqual(regions.map(() => 5));
      held.letter.at.forEach((c, k) => {
        const region = regions.find((r) => r.includes(c)) ?? [];
        expect(pentominoOf(w, region)).toBe(held.letter.v[k]);
      });
    }
  });

  it("has each shape once with the variation on, and only then", () => {
    /** How many boards of twelve regions have twelve shapes. */
    const allOnce = (variations: readonly string[]): number => {
      const q = { ...p, w: 6, h: 10, variations };
      const on = paramSpaceOf(shaping, q);
      return ["a", "b", "c", "d"].filter((seed) => {
        const dealt = dealFill(shaping, shaping.deal, q, randomNew(seed));
        const from = game.newState(q, dealt.desc);
        const solved = game.solve(from, from, dealt.aux);
        if (!solved.ok) throw new Error(`${seed}: the board does not solve`);
        const { values } = game.executeMove(from, solved.move);
        const { cells } = wallGroups(values, on, shaping.play.primary);
        return new Set([...cells.values()].map((r) => pentominoOf(6, r))).size === 12;
      }).length;
    };
    expect(allOnce(["Each once"])).toBe(4);
    expect(allOnce([])).toBe(0);
  });

  it("is refused with each shape once past the squares the twelve cover", () => {
    const once = { ...p, variations: ["Each once"] };
    expect(game.validateParams({ ...once, w: 5, h: 12 }, true)).toBeNull();
    expect(game.validateParams({ ...once, w: 5, h: 13 }, true)).toMatch(/60/);
    expect(game.validateParams({ ...p, w: 5, h: 13 }, true)).toBeNull();
  });

  it("is refused on a board five does not divide", () => {
    expect(game.validateParams({ ...p, w: 6, h: 6 }, true)).toMatch(/multiple of 5/);
    expect(game.validateParams(p, true)).toBeNull();
  });
});

describe("a finished region of a shape", () => {
  const solved = { move: solvedMove() };
  const palette = game.colors(DEFAULT_BACKGROUND);
  /** The color of each rectangle painted on the board as `how` leaves it. */
  const painted = (how: {
    moves?: (typeof solved.move)[];
    presses?: readonly number[];
  }): Color[] =>
    renderScenario({ game, id: `5x5:${desc}`, ...how }).recording.ops.flatMap((o) =>
      o.op === "rect" ? [palette[o.color]] : [],
    );

  it("wears its shape's color, the same wherever that shape lies", () => {
    const colors = (moves: (typeof solved.move)[]): number[] =>
      painted({ moves })
        .map((c) => SHAPE_FILLS.indexOf(c))
        .filter((k) => k >= 0);
    const shapes = new Set(clues.letter.v);
    expect(new Set(colors([solved.move]))).toEqual(shapes);
    expect(colors([])).toEqual([]);
  });

  it("is lit by its letters while that shape is picked", () => {
    const [first] = clues.letter.v;
    const lit = (presses: readonly number[]): number =>
      painted({ presses }).filter((c) => c === GOAL_WASH).length;
    expect(lit([])).toBe(0);
    expect(lit([keyOf(first)])).toBe(
      [...clues.letter.v].filter((v) => v === first).length,
    );
  });
});

/** The shapes by their number. */
const [F, I, L] = [0, 1, 2];

describe("the shapes in the player's hand", () => {
  const TS = 32;
  const q = { ...p, w: 6, h: 5 };
  // An F given at the top left square, and nothing else.
  const board = game.newState(q, "F");
  const space = paramSpaceOf(shaping, q);
  const border = (game.computeSize(q, TS).w - 6 * TS) / 2;
  /** The middle of square `c`, or `null` a point off the board. */
  const at = (c: number | null): Point =>
    c === null
      ? { x: -200, y: 60 }
      : {
          x: Math.floor(border + TS * ((c % 6) + 0.5)),
          y: Math.floor(border + TS * (Math.floor(c / 6) + 0.5)),
        };

  /** A game played by its input alone. */
  function playing() {
    let b = board;
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    const send = (point: Point, button: number): boolean => {
      const made = game.interpretMove(b, ui, ds, point, button);
      if (made === null || made === UI_UPDATE) return made !== null;
      const was = b;
      b = game.executeMove(b, made);
      game.changedState?.(ui, was, b);
      return true;
    };
    const key = (button: number): boolean => send({ x: 0, y: 0 }, button);
    const drag =
      (press: number, move: number, release: number) =>
      (...path: (number | null)[]): void => {
        send(at(path[0]), press);
        for (const c of path) send(at(c), move);
        send(at(path[path.length - 1]), release);
      };
    return {
      ui,
      key,
      write: drag(LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE),
      lay: drag(RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE),
      board: () => b,
      letters: () =>
        [...letterSlot.of(b)].flatMap((v, c) => (v === 0 ? [] : [[c, v - 1]])),
      /** The squares walled off in a piece with `c`, `null` for none. */
      piece: (c: number) => {
        const { of, cells } = wallGroups(b.values, space, 1);
        const G = cells.get(of[c]) ?? [];
        return G.length === 5 ? G : null;
      },
    };
  }

  it("are its keys, the picked one said to be, each as it lies", () => {
    const g = playing();
    const keys = game.input.requestKeys?.(q) ?? [];
    expect(keys.map((k) => k.label).join("")).toBe(`${PENTOMINO_LETTERS}Borders`);
    const shapeOn = (cells: KeyLabel["cells"] = []) =>
      pentominoOf(
        9,
        cells.map(([x, y]) => 9 * y + x),
      );
    expect(keys.slice(0, 12).map((k) => shapeOn(k.cells))).toEqual([
      ...PENTOMINO_LETTERS.split("").keys(),
    ]);
    const status = () => game.input.keyStatus?.(g.board(), g.ui) ?? [];
    const picked = () =>
      status().flatMap((s) => (s.look === "picked" ? [s.button] : []));
    expect(picked()).toEqual([BACK_KEY]);
    expect(g.key(BACK_KEY)).toBe(false);
    g.key(keyOf(L));
    expect(picked()).toEqual([keyOf(L)]);
    // Again turns it, through its eight ways and back to the first.
    const ways = Array.from({ length: 8 }, () => {
      const { cells } = status()[L];
      expect(shapeOn(cells)).toBe(L);
      g.key(keyOf(L));
      return JSON.stringify(cells);
    });
    expect(new Set(ways).size).toBe(8);
    expect(JSON.stringify(status()[L].cells)).toBe(ways[0]);
    g.key(ESCAPE);
    expect(picked()).toEqual([BACK_KEY]);
  });

  it("are faint once used, on a board that has each once, and there alone", () => {
    const faint = (variations: readonly string[]) => {
      const on = { ...p, variations };
      const dealt = dealFill(shaping, shaping.deal, on, randomNew("used"));
      const from = game.newState(on, dealt.desc);
      const solved = game.solve(from, from, dealt.aux);
      if (!solved.ok) throw new Error("the board does not solve");
      const count = (b: typeof from): number =>
        (game.input.keyStatus?.(b, game.newUi(b)) ?? []).filter(
          (s) => s.look === "faint" && s.spoken === "used",
        ).length;
      return [count(from), count(game.executeMove(from, solved.move))];
    };
    expect(faint(["Each once"])).toEqual([0, 5]);
    expect(faint([])).toEqual([0, 0]);
  });

  it("are laid by the right button, dragged from off the board", () => {
    const g = playing();
    g.key(keyOf(I));
    // Off the board it is over nothing, and let go there it is not laid.
    g.lay(null, 14, null);
    expect(g.board()).toBe(board);
    g.lay(null, 14);
    expect(g.piece(14)).toEqual([2, 8, 14, 20, 26]);
    // There already, it changes nothing.
    const once = g.board();
    g.lay(null, 14);
    expect(g.board()).toBe(once);
    // Past the edge of its room it is held inside.
    g.lay(null, 11);
    expect(g.piece(11)).toEqual([5, 11, 17, 23, 29]);
    expect(g.piece(14)).not.toBeNull();
  });

  it("take the place of a piece they cover part of, walls and all", () => {
    const g = playing();
    g.key(keyOf(I));
    g.lay(null, 14);
    g.key(keyOf(I));
    g.lay(null, 14);
    expect(g.piece(14)).toHaveLength(5);
    expect(new Set(g.piece(14)?.map((c) => Math.floor(c / 6)))).toEqual(new Set([2]));
    const rim = space.edges.filter((e) => g.board().values[e] === 1);
    const G = g.piece(14) ?? [];
    for (const e of rim)
      expect(
        G.includes(space.edgeEnds[2 * e]) !== G.includes(space.edgeEnds[2 * e + 1]),
      ).toBe(true);
  });

  it("write their letter, a drag on each square it passes and a tap taking it off", () => {
    const g = playing();
    g.key(keyOf(L));
    // The given F is passed over.
    g.write(0, 2);
    expect(g.letters()).toEqual([
      [1, L],
      [2, L],
    ]);
    g.write(2);
    expect(g.letters()).toEqual([[1, L]]);
    // Another's letter takes its place.
    g.key(keyOf(I));
    g.write(1);
    expect(g.letters()).toEqual([[1, I]]);
  });

  it("close five squares of their letter into a piece, a given one among them", () => {
    const g = playing();
    // F's squares: 0 is given.
    g.key(keyOf(F));
    g.write(1);
    g.write(7, 8);
    expect(g.piece(0)).toBeNull();
    g.write(13);
    expect(g.piece(0)).toEqual([0, 1, 7, 8, 13]);
    expect(g.letters()).toEqual([]);
    // A tap on the piece takes it up, whichever shape is picked.
    g.key(keyOf(L));
    g.write(7);
    expect([...g.board().values].some((v) => v === 1)).toBe(false);
  });

  it("close no five of another shape, nor past a side marked open", () => {
    const g = playing();
    g.key(keyOf(L));
    g.write(1, 5);
    expect(g.letters()).toHaveLength(5);
    expect(g.piece(1)).toBeNull();

    const open = playing();
    open.key(keyOf(I));
    const side = space.edgeOf(8, 9);
    const marked = game.executeMove(board, { set: [side, 2] });
    const five = [2, 8, 14, 20, 26].flatMap((c) => [c, I + 1]);
    const ways = [board, marked].map((b) =>
      letterEdit(
        shaping,
        game.executeMove(b, { letter: five.slice(2) }),
        I + 1,
        [2],
        true,
      ),
    );
    expect(ways.map((e) => e?.set !== undefined)).toEqual([true, false]);
  });

  it("are written and laid from the keyboard as with the pointer", () => {
    const typed = playing();
    typed.key(keyOf(L));
    typed.key(CURSOR_RIGHT);
    typed.key(CURSOR_DOWN);
    typed.key(CURSOR_SELECT);
    const pointed = playing();
    pointed.key(keyOf(L));
    pointed.write(7);
    expect(typed.letters()).toEqual(pointed.letters());
    typed.key(CURSOR_DOWN);
    typed.key(CURSOR_SELECT2);
    pointed.lay(13);
    expect(typed.board().values).toEqual(pointed.board().values);
    expect(typed.piece(13)).not.toBeNull();
  });

  it("are put back for a hint's borders, and picked again after", () => {
    const ui = game.newUi(start);
    const ds = game.newDrawState(start, TS);
    const plan = game.hint.plan(start, undefined, ui);
    if (!plan.ok) throw new Error("no plan");
    const [step] = plan.steps;
    const plain = game.hint.play.gesture?.(start, ui, ds, step.move, step);
    game.interpretMove(start, ui, ds, { x: 0, y: 0 }, keyOf(L));
    expect(game.hint.play.gesture?.(start, ui, ds, step.move, step)).toEqual([
      { kind: "key", code: BACK_KEY },
      ...(plain ?? []),
      { kind: "key", code: keyOf(L) },
    ]);
  });

  it("are read by a hint as the given ones, and by no rule", () => {
    const solution = game.executeMove(start, solvedMove());
    const { of, cells } = wallGroups(solution.values, sp, 1);
    const shown = (b: typeof start) => {
      const plan = game.hint.plan(b);
      if (!plan.ok) throw new Error("no plan");
      // A region its last square closes loses its penciled letters too.
      return plan.steps.map((s) => [s.explanation, { ...s.move, letter: [] }]);
    };
    let changed = 0;
    for (const c of sp.cells) {
      if (clues.letter.at.includes(c)) continue;
      const shape = pentominoOf(5, cells.get(of[c]) ?? []);
      const at = [...clues.letter.at, c].sort((a, b) => a - b);
      const dealt = encodeDesc(shaping, shaping.deal, sp, {
        ...clues,
        letter: clueList(
          at,
          at.map((d) => (d === c ? shape : clues.letter.valueAt[d])),
          sp.cells.length,
        ),
      });
      const penciled = game.executeMove(start, { letter: [c, shape + 1] });
      expect(shown(penciled)).toEqual(shown(game.newState(p, dealt)));
      expect(game.status(penciled)).toBe(game.status(start));
      if (JSON.stringify(shown(penciled)) !== JSON.stringify(shown(start))) changed++;
    }
    expect(changed).toBeGreaterThan(5);
  });

  it("are judged by Check & Save, a letter in a region of another shape wrong", () => {
    const solution = game.executeMove(start, solvedMove());
    const { of, cells } = wallGroups(solution.values, sp, 1);
    const shape = pentominoOf(5, cells.get(of[7]) ?? []);
    const wrong = (v: number) =>
      game.mistakes?.find?.(game.executeMove(start, { letter: [7, v + 1] }));
    expect(wrong(shape)).toEqual([]);
    const found = wrong((shape + 1) % 12) ?? [];
    expect(found).toEqual([{ cell: 7, kind: "letter" }]);
    expect(game.mistakes?.clear?.(start, found)).toEqual([{ letter: [7, 0] }]);
  });
});

function solvedMove() {
  const solved = game.solve(start, start, aux);
  if (!solved.ok) throw new Error("the board does not solve");
  return solved.move;
}

describe("a hint's step about a region with a letter", () => {
  const q = { ...p, w: 6, h: 5 };
  const space = paramSpaceOf(shaping, q);
  const edges = (...pairs: [number, number, number][]): number[] =>
    pairs.flatMap(([a, b, v]) => [space.edgeOf(a, b), v]);
  // An L given at the top left square, which a wall leaves one way to grow.
  const lone = game.executeMove(game.newState(q, "L"), { set: edges([0, 1, 1]) });
  /** The first step of `b`'s plan that grows a region. */
  const growth = (b: typeof lone) => {
    const plan = game.hint.plan(b, undefined, game.newUi(b));
    if (!plan.ok) throw new Error("no plan");
    const step = plan.steps.find((s) => s.rung === "lastWay");
    if (step === undefined) throw new Error("no region has one way left");
    return step;
  };
  const wallsOn = (b: typeof lone): number =>
    space.edges.filter((e) => b.values[e] === 1).length;
  // Four squares of it in a line, with one way left for the fifth.
  const four = game.executeMove(lone, {
    letter: [6, 12, 18].flatMap((c) => [c, L + 1]),
    set: edges([6, 7, 1], [12, 13, 1], [18, 24, 1]),
  });

  it("pencils the letter on the square that joins it", () => {
    const step = growth(lone);
    expect(step.move).toEqual({ letter: [6, L + 1] });
    const after = game.executeMove(lone, step.move);
    expect(game.hint.keepTrack(step.move, { ...step }, lone)).toBe("completed");
    expect(game.hint.refreshStep?.({ ...step }, after)).toBeNull();
  });

  it("is followed by the cross made by hand, and by no other letter", () => {
    const step = growth(lone);
    const track = (move: Parameters<typeof game.executeMove>[1]) =>
      game.hint.keepTrack(move, { ...step }, lone);
    expect(track({ set: edges([0, 6, 2]) })).toBe("completed");
    expect(track({ letter: [6, I + 1] })).toBe("off");
    expect(track({ letter: [7, L + 1] })).toBe("off");
  });

  it("reads a square crossed to the letter as holding it", () => {
    const crossed = game.executeMove(lone, { set: edges([0, 6, 2], [6, 7, 1]) });
    expect(growth(crossed).move).toEqual({ letter: [12, L + 1] });
  });

  it("closes the region with its fifth square, and is made by a tap", () => {
    const after = game.executeMove(four, growth(four).move);
    const { of, cells } = wallGroups(after.values, space, 1);
    expect(cells.get(of[0])).toEqual([0, 6, 12, 18, 19]);
    expect(wallsOn(after)).toBeGreaterThan(wallsOn(four) + 1);
    const tapped = letterEdit(shaping, four, L + 1, [19], true);
    expect(growth(four).move).toEqual(tapped);
  });

  it("is what Check calls forced, a letter penciled or a region laid whole", () => {
    const verdict = (b: typeof lone, move: Parameters<typeof game.executeMove>[1]) =>
      game.hint.judgeMove?.(b, game.executeMove(b, move))?.words.text;
    expect(verdict(lone, growth(lone).move)).toMatch(/^Correct, and forced/);
    expect(verdict(four, growth(four).move)).toMatch(/^Correct, and forced/);
  });
});

describe("a term saying whether a step decides several edges", () => {
  it("is true where the step rings more than one, and false where it rings one", () => {
    const looks = new Map<boolean, Set<string>>();
    for (let s = 0; s < 12; s++) {
      const dealt = dealFill(shaping, shaping.deal, p, randomNew(`${s}`));
      let at = game.newState(p, dealt.desc);
      while (game.status(at) !== "solved") {
        const got = game.hint.plan(at, undefined, game.newUi(at));
        if (!got.ok) throw new Error(`seed ${s}: no plan`);
        const [step] = got.steps;
        const look = /(?<=squares and )(only one region|just one way) left/.exec(
          step.explanation,
        );
        const { targets } = step.highlights as { targets: readonly unknown[] };
        const several = targets.length > 1;
        if (look !== null)
          looks.set(several, (looks.get(several) ?? new Set()).add(look[0]));
        at = game.executeMove(at, step.move);
      }
    }
    expect(looks.get(true)).toEqual(new Set(["only one region left"]));
    expect(looks.get(false)).toEqual(new Set(["just one way left"]));
  });
});

describe("the outline of a region a step reasons from", () => {
  it("runs beside a wall and never over it", () => {
    const overlap = (a: Rect, b: Rect): boolean =>
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    let beside = 0;
    for (let s = 0; s < 4; s++) {
      const dealt = dealFill(shaping, shaping.deal, p, randomNew(`${s}`));
      const moves: ReturnType<typeof solvedMove>[] = [];
      for (let at = game.newState(p, dealt.desc); game.status(at) !== "solved"; ) {
        const frame = { game, id: `5x5:${dealt.desc}`, moves };
        const { recording, hint, palette } = renderScenario({
          ...frame,
          showHint: true,
        });
        if (hint === undefined) throw new Error(`seed ${s}: no hint`);
        const lines = recording.ops.flatMap((o) =>
          o.op === "rect" && o.color === COL_HINT_OUTLINE ? [o] : [],
        );
        // This square's half of a wall, along a side of its tile.
        const walls = recording.ops.flatMap((o) =>
          o.op === "rect" &&
          palette[o.color] === INK &&
          Math.max(o.w, o.h) > 4 * Math.min(o.w, o.h)
            ? [o]
            : [],
        );
        expect(walls.length).toBeGreaterThan(0);
        expect(lines.filter((l) => walls.some((o) => overlap(l, o)))).toEqual([]);
        beside += lines.length;
        moves.push(hint.move);
        at = game.executeMove(at, hint.move);
      }
    }
    expect(beside).toBeGreaterThan(20);
  });
});
