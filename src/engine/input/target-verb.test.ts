/**
 * The target-verb model (`target-verb.ts`): its own rules, and — across every
 * game declaring `Game.targetVerbs` — the declaration held to the behavior.
 *
 * The cross-game half is what makes the generated Controls paragraph true. The
 * paragraph says Enter does what a click does to the square under the cursor,
 * Space what a right-click does, and each verb's own keys what its button does;
 * so for every declaring game, at every cursor position the arrows reach, the
 * board a key leaves must be the board its button leaves pressed at that
 * target's `pointAt`. Paired by target, and not compared as two sets of
 * boards, because a key acting on the square beside the cursor leaves a board
 * a click on that neighbor leaves too. A game whose `interpretMove` forgot to
 * hand a button to the model, or handled a key in an arm of its own that
 * disagrees with the verb, fails here. A game whose arrows act has no cursor
 * to walk, so each arrow is held instead to a press at the target it names.
 */

import { describe, expect, it } from "vitest";
import { type HintStep, type HintTrackVerdict, UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { hexShift, inHexagon } from "../solve/describe-runtime/hexagon.ts";
import { seeded } from "../testing/dealt.ts";
import { REGISTERED_GAMES } from "../testing/enrollment.ts";
import {
  type AnyGame,
  type BoardsReached,
  boardsReached,
  CURSOR_CAP,
  type ProbeBoard,
  probeBoard,
  targetPoints,
} from "../testing/input-probe.ts";
import { FIRST_SHARE, ofThisShare } from "../testing/sweep-share.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_RELEASE,
  newCursor,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "./pointer.ts";
import {
  controlsMarkdown,
  hexGrid,
  interpretTargetVerbs,
  isRulingOut,
  type KeyOnlyVerb,
  rulingOut,
  selecting,
  squareGrid,
  type TargetVerbs,
  type TargetVerbUi,
  valueGesture,
  verbClicks,
} from "./target-verb.ts";

/** Presses a cycle route is followed for: longer than any verb's cycle, so a
 * result the cycle passes through is met before the presses run out. */
const CYCLE_PRESSES = 6;

describe.runIf(FIRST_SHARE)("the model", () => {
  type S = { w: number; h: number; clue: Point };
  type M = { verb: string; at: Point };
  const state: S = { w: 3, h: 2, clue: { x: 2, y: 1 } };
  const ds = { tileSize: 10 };
  const at = (verb: string) => (s: S, t: Point) =>
    t.x === s.clue.x && t.y === s.clue.y ? null : { verb, at: t };
  const verbs: TargetVerbs<S, TargetVerbUi, typeof ds, Point, M> = {
    geometry: squareGrid({ size: (s) => s, border: () => 5 }),
    primary: { does: "fill it", apply: at("fill") },
    secondary: {
      does: "dot it",
      keys: [{ codes: [0x64], name: "D" }],
      apply: at("dot"),
    },
  };
  const run = (ui: TargetVerbUi, button: number, p: Point = { x: 0, y: 0 }) =>
    interpretTargetVerbs(verbs, state, ui, ds, p, button);

  it("a press applies its verb and parks the hidden cursor on the target", () => {
    const ui = { cursor: newCursor(0, 0, true) };
    expect(run(ui, RIGHT_BUTTON, { x: 16, y: 16 })).toEqual({
      verb: "dot",
      at: { x: 1, y: 1 },
    });
    expect(ui.cursor).toEqual({ x: 1, y: 1, visible: false });
  });

  it("a press that applies nothing repaints only to hide a shown cursor", () => {
    expect(run({ cursor: newCursor(0, 0, true) }, LEFT_BUTTON, { x: 26, y: 16 })).toBe(
      UI_UPDATE,
    );
    expect(run({ cursor: newCursor() }, LEFT_BUTTON, { x: 26, y: 16 })).toBeNull();
  });

  it("a press off the grid, or a button with no verb, is not the model's", () => {
    const ui = { cursor: newCursor(0, 0, true) };
    expect(run(ui, LEFT_BUTTON, { x: 2, y: 2 })).toBeNull();
    expect(run(ui, LEFT_RELEASE, { x: 16, y: 16 })).toBeNull();
    expect(ui.cursor.visible).toBe(true);
  });

  it("the first select only shows a hidden cursor; the next applies", () => {
    const ui = { cursor: newCursor(1, 0) };
    expect(run(ui, CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.cursor.visible).toBe(true);
    expect(run(ui, CURSOR_SELECT)).toEqual({ verb: "fill", at: { x: 1, y: 0 } });
    expect(run(ui, CURSOR_SELECT2)).toEqual({ verb: "dot", at: { x: 1, y: 0 } });
    expect(run(ui, 0x64)).toEqual({ verb: "dot", at: { x: 1, y: 0 } });
  });

  it("an arrow reveals and moves in one press", () => {
    const ui = { cursor: newCursor() };
    expect(run(ui, CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(ui.cursor).toEqual({ x: 1, y: 0, visible: true });
  });

  it("arrows that act make the left button's verb, with no cursor", () => {
    const acting: TargetVerbs<S, TargetVerbUi, typeof ds, Point, M> = {
      ...verbs,
      secondary: undefined,
      arrows: {
        does: "fill the square to the right",
        target: (_s, button) => (button === CURSOR_RIGHT ? { x: 1, y: 0 } : null),
      },
    };
    const ui: TargetVerbUi = {};
    const act = (button: number, p: Point = { x: 0, y: 0 }) =>
      interpretTargetVerbs(acting, state, ui, ds, p, button);
    expect(act(CURSOR_RIGHT)).toEqual({ verb: "fill", at: { x: 1, y: 0 } });
    expect(act(CURSOR_LEFT)).toBeNull();
    expect(act(CURSOR_SELECT)).toBeNull();
    expect(act(LEFT_BUTTON, { x: 16, y: 16 })).toEqual({
      verb: "fill",
      at: { x: 1, y: 1 },
    });
    expect(ui).toEqual({});
    expect(controlsMarkdown(acting)).toBe(
      "Click a square to fill it.\n\nWith the keyboard, the arrow keys fill the " +
        "square to the right.",
    );
  });

  it("a ruling-out verb goes on the right button and nowhere else", () => {
    const dot = rulingOut(verbs.primary);
    const ruling: TargetVerbs<S, TargetVerbUi, typeof ds, Point, M> = {
      ...verbs,
      secondary: dot,
    };
    const reversed: TargetVerbs<S, TargetVerbUi, typeof ds, Point, M> = {
      ...verbs,
      // @ts-expect-error The left button places; a ruling-out verb is the right's.
      primary: dot,
    };
    expect(ruling.secondary).toBe(dot);
    expect(reversed.primary).toBe(dot);
  });

  it("a game with no second verb takes Space as a second Enter", () => {
    const one = { ...verbs, secondary: undefined };
    const ui = { cursor: newCursor(0, 0, true) };
    expect(
      interpretTargetVerbs(one, state, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT2),
    ).toEqual({ verb: "fill", at: { x: 0, y: 0 } });
    expect(controlsMarkdown(one)).toContain("Enter or Space does what a click does");
  });

  it("a key-only verb applies at the cursor, and the paragraph says so", () => {
    const more = {
      ...verbs,
      keyOnly: [
        {
          does: "flip the square",
          keys: [{ codes: [0x66], name: "F" }],
          apply: at("flip"),
          pointer: { kind: "repeat", button: "primary", times: 2 } as const,
        },
      ],
    };
    const ui = { cursor: newCursor(1, 0, true) };
    expect(interpretTargetVerbs(more, state, ui, ds, { x: 0, y: 0 }, 0x66)).toEqual({
      verb: "flip",
      at: { x: 1, y: 0 },
    });
    expect(controlsMarkdown(more)).toMatch(
      /what a right-click does\. Press F to flip the square, or click it twice\.$/,
    );
  });

  it("the paragraph says each kind of pointer route", () => {
    const say = (pointer: KeyOnlyVerb<S, TargetVerbUi, Point, M>["pointer"]) =>
      controlsMarkdown({
        ...verbs,
        keyOnly: [
          {
            does: "clear it",
            keys: [{ codes: [0x7f], name: "Delete" }],
            apply: at("clear"),
            pointer,
          },
        ],
      });
    expect(say({ kind: "cycle", button: "secondary" })).toMatch(
      /Press Delete to clear it; right-clicking it once or more does the same\.$/,
    );
    expect(say({ kind: "notes", button: "primary", where: "its middle" })).toMatch(
      /Press Delete to clear it, or, in notes mode, click its middle\.$/,
    );
    expect(say({ kind: "repeat", button: "secondary", times: 3 })).toMatch(
      /Press Delete to clear it, or right-click it 3 times\.$/,
    );
    expect(say({ kind: "repeat", button: "primary", times: 1 })).toMatch(
      /Press Delete to clear it, or click it\.$/,
    );
  });

  describe("targets that take values", () => {
    const valued: TargetVerbs<S, TargetVerbUi, typeof ds, Point, M> = {
      ...selecting<S, TargetVerbUi, typeof ds, Point, M>(verbs.geometry, {
        count: 12,
        does: "color it",
        apply: (s, t, value) => at(`${value}`)(s, t),
      }),
    };
    const send = (ui: TargetVerbUi, button: number, p: Point = { x: 0, y: 0 }) =>
      interpretTargetVerbs(valued, state, ui, ds, p, button);
    const middle = { x: 16, y: 16 };

    it("are selected by a click, and a second click lets go", () => {
      const ui = { cursor: newCursor() };
      expect(send(ui, 0x32)).toBeNull();
      expect(send(ui, LEFT_BUTTON, middle)).toBe(UI_UPDATE);
      expect(ui.cursor).toEqual({ x: 1, y: 1, visible: true });
      expect(send(ui, LEFT_BUTTON, middle)).toBe(UI_UPDATE);
      expect(ui.cursor.visible).toBe(false);
    });

    it("take a key's value, which ends a click's selection and not a key's", () => {
      const ui = { cursor: newCursor() };
      send(ui, LEFT_BUTTON, middle);
      expect(send(ui, 0x42)).toEqual({ verb: "11", at: { x: 1, y: 1 } });
      expect(ui.cursor.visible).toBe(false);
      send(ui, CURSOR_LEFT);
      expect(send(ui, 0x7f)).toEqual({ verb: "0", at: { x: 0, y: 1 } });
      expect(ui.cursor.visible).toBe(true);
    });

    it("put a clicked selection away where the value changes nothing", () => {
      const ui = { cursor: newCursor() };
      send(ui, LEFT_BUTTON, { x: 26, y: 16 });
      expect(send(ui, 0x31)).toBe(UI_UPDATE);
      expect(ui.cursor.visible).toBe(false);
    });

    it("are given values by taps and keys, the selected one untapped", () => {
      const ui = { cursor: newCursor(1, 1, true) };
      const made = valueGesture(valued, { state, ui, ds }, [
        { target: { x: 1, y: 1 }, value: 10 },
        { target: { x: 0, y: 0 }, value: 0 },
      ]);
      expect(made).toEqual([
        { kind: "key", code: 0x61 },
        { kind: "click", button: "primary", at: { x: 10, y: 10 } },
        { kind: "key", code: 8 },
      ]);
    });

    it("are said in the Controls paragraph with their keys", () => {
      expect(controlsMarkdown(valued)).toMatch(
        /^Click a square to select it, or let it go if it is selected\. Then press 1 to 9 or A to C to color it, or Backspace to clear it\./,
      );
    });
  });

  it("the Controls paragraph names each verb's button and key", () => {
    expect(controlsMarkdown(verbs)).toBe(
      "Click a square to fill it. Right-click it " +
        "to dot it.\n\nWith the keyboard, the arrow keys move a cursor around the " +
        "board. Enter does what a click does to the square under it, and Space (or D) " +
        "what a right-click does.",
    );
  });
});

describe.runIf(FIRST_SHARE)("verbClicks: a step's clicks, found by keep-track", () => {
  // A board of marks, a move that sets some, and a step that wants a set of
  // them, as a click game's hint would: keep-track keeps a move whose marks
  // are all wanted, shrinks the step by them, and completes it when none are
  // left.
  type S = { w: number; h: number; marks: Record<string, string> };
  type M = { set: [string, string][] };
  type U = { cursor: ReturnType<typeof newCursor>; tally: number };
  const ds = { tileSize: 10 };
  const key = (t: Point) => `${t.x},${t.y}`;
  const setTo = (mark: string) => (_s: S, t: Point, ui: U) => {
    ui.tally++;
    return { set: [[key(t), mark]] as [string, string][] };
  };
  const verbs: TargetVerbs<S, U, typeof ds, Point, M> = {
    geometry: squareGrid({ size: (s) => s, border: () => 5 }),
    primary: { does: "fill it", apply: setTo("fill") },
    secondary: { does: "dot it", apply: setTo("dot") },
  };
  const rules = {
    executeMove: (s: S, m: M): S => ({
      ...s,
      marks: { ...s.marks, ...Object.fromEntries(m.set) },
    }),
    keepTrack: (m: M, step: HintStep<M>): HintTrackVerdict => {
      const wanted = new Map(step.move.set);
      if (!m.set.every(([k, v]) => wanted.get(k) === v)) return "off";
      step.move.set = step.move.set.filter(([k]) => !m.set.some(([j]) => j === k));
      return step.move.set.length === 0 ? "completed" : "onTrack";
    },
  };
  const state: S = { w: 3, h: 2, marks: {} };
  const stepOf = (set: [string, string][]): HintStep<M> => ({
    move: { set },
    rung: "test",
    explanation: "",
  });

  it("clicks each target with the button whose verb the step keeps", () => {
    const step = stepOf([
      ["0,0", "dot"],
      ["2,1", "fill"],
    ]);
    const ui = { cursor: newCursor(), tally: 0 };
    const gesture = verbClicks(verbs, rules, { state, ui, ds }, step, [
      { x: 0, y: 0 },
      { x: 2, y: 1 },
    ]);
    expect(gesture).toEqual([
      { kind: "click", button: "secondary", at: { x: 10, y: 10 } },
      { kind: "click", button: "primary", at: { x: 30, y: 20 } },
    ]);
    // Neither the step the midend will judge nor the player's Ui was touched.
    expect(step.move.set).toHaveLength(2);
    expect(ui.tally).toBe(0);
  });

  it("stops at the click that completes the step", () => {
    const step = stepOf([["1,0", "fill"]]);
    const ui = { cursor: newCursor(), tally: 0 };
    const gesture = verbClicks(verbs, rules, { state, ui, ds }, step, [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
    expect(gesture).toHaveLength(1);
  });

  it("takes the button that makes the step over one only on the way to it", () => {
    // A press cycle's keep-track: a mark on a wanted square that is not yet
    // the wanted one is on the way, and changes nothing about the step.
    const cycling = {
      ...rules,
      keepTrack: (m: M, step: HintStep<M>): HintTrackVerdict => {
        const wanted = new Map(step.move.set);
        if (m.set.every(([k, v]) => wanted.has(k) && wanted.get(k) !== v))
          return "onTrack";
        return rules.keepTrack(m, step);
      },
    };
    const step = stepOf([
      ["0,0", "dot"],
      ["1,0", "dot"],
    ]);
    const ui = { cursor: newCursor(), tally: 0 };
    const gesture = verbClicks(verbs, cycling, { state, ui, ds }, step, [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
    expect(gesture.map((c) => c.kind === "click" && c.button)).toEqual([
      "secondary",
      "secondary",
    ]);
  });

  it("skips a target an earlier click settled", () => {
    // Loopy's shape: a fill at 0,0 also dots 1,0, where a second dot would
    // take the dot away again, and keep-track judges against the board
    // without shrinking the step.
    const toggling: TargetVerbs<S, U, typeof ds, Point, M> = {
      ...verbs,
      primary: {
        does: "fill it",
        apply: (_s, t) => ({
          set: [[key(t), "fill"], ...(key(t) === "0,0" ? [["1,0", "dot"]] : [])] as [
            string,
            string,
          ][],
        }),
      },
      secondary: {
        does: "dot it",
        apply: (s, t) => ({ set: [[key(t), s.marks[key(t)] === "dot" ? "" : "dot"]] }),
      },
    };
    const judging = {
      ...rules,
      keepTrack: (m: M, step: HintStep<M>, s: S): HintTrackVerdict => {
        const wanted = new Map(step.move.set);
        if (!m.set.every(([k, v]) => wanted.get(k) === v)) return "off";
        const after = rules.executeMove(s, m).marks;
        return step.move.set.every(([k, v]) => after[k] === v)
          ? "completed"
          : "onTrack";
      },
      settled: (s: S, t: Point) =>
        new Map(step.move.set).get(key(t)) === s.marks[key(t)],
    };
    const step = stepOf([
      ["0,0", "fill"],
      ["1,0", "dot"],
      ["2,0", "fill"],
    ]);
    const ui = { cursor: newCursor(), tally: 0 };
    const gesture = verbClicks(toggling, judging, { state, ui, ds }, step, [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
    expect(gesture).toEqual([
      { kind: "click", button: "primary", at: { x: 10, y: 10 } },
      { kind: "click", button: "primary", at: { x: 30, y: 10 } },
    ]);
  });

  it("throws on a target no button's verb keeps on the step", () => {
    const step = stepOf([["1,0", "cross"]]);
    const ui = { cursor: newCursor(), tally: 0 };
    expect(() =>
      verbClicks(verbs, rules, { state, ui, ds }, step, [{ x: 1, y: 0 }]),
    ).toThrow(/no button's verb keeps the step/);
  });
});

describe("a geometry's pointAt is a point that addresses its target", () => {
  // A hint's gesture aims at `pointAt` (`verbGesture`), so a point that pressed
  // a neighbor would play a step on the wrong square. Every target a press can
  // reach, found by sweeping the board, must come back from its own point.
  it.each(ofThisShare(REGISTERED_GAMES.filter(([, g]) => g.targetVerbs)))(
    "%s: every target's point presses that target",
    (id, game) => {
      const geometry = game.targetVerbs?.geometry;
      if (!geometry) throw new Error(`${id} declares no verbs`);
      const params = game.defaultParams();
      const state = seeded(game, params, id).state;
      const ui = game.newUi(state);
      // The midend's own fallback for a game that names no tile size.
      const tileSize = game.preferredTileSize;
      const ds = game.newDrawState(state, tileSize);
      const size = game.computeSize(params, tileSize);
      // A target is a plain record, or an object of the game's own that the
      // geometry hands out by identity (Loopy's edges).
      const keyOf = (t: unknown): unknown => {
        try {
          return JSON.stringify(t);
        } catch {
          return t;
        }
      };
      const targets = new Map<unknown, { t: unknown; from: Point }>();
      const step = Math.max(1, Math.floor(tileSize / 8));
      for (let x = 0; x < size.w; x += step)
        for (let y = 0; y < size.h; y += step) {
          const t = geometry.pointerTarget(state, ds, { x, y }, ui);
          if (t !== null && !targets.has(keyOf(t)))
            targets.set(keyOf(t), { t, from: { x, y } });
        }
      expect(targets.size, "a press reaches no target").toBeGreaterThan(1);
      for (const [k, { t, from }] of targets) {
        const at = geometry.pointAt(state, ds, t, ui);
        const back = geometry.pointerTarget(state, ds, at, ui);
        expect(
          back !== null && keyOf(back) === k,
          `the target pressed at (${from.x}, ${from.y}) has pointAt (${at.x}, ${at.y}), which presses another`,
        ).toBe(true);
      }
    },
  );
});

describe("a game's declared verbs are what its buttons and keys do", () => {
  const declaring = () =>
    REGISTERED_GAMES.filter(([, g]) => g.targetVerbs !== undefined);

  it("is not vacuous — games declare verbs", () => {
    expect(declaring().length).toBeGreaterThanOrEqual(4);
  });

  const click = (b: ProbeBoard, p: Point) => {
    b.m.processInput(p.x, p.y, LEFT_BUTTON);
    b.m.processInput(p.x, p.y, LEFT_RELEASE);
  };

  /** A click, the left one unless `press` and `release` are another's, on the
   * first target where one commits a move, so an emptying verb has something to
   * empty. A target's, since a press off them (a laser
   * fired from the rim) leaves nothing on any square the keys act on. The point
   * is found once and replayed. */
  const primeWithAClick = (game: AnyGame, button = LEFT_BUTTON) => {
    let found: Point | null = null;
    const at = (b: ProbeBoard, p: Point): void => {
      if (button === LEFT_BUTTON) {
        click(b, p);
        return;
      }
      b.m.processInput(p.x, p.y, RIGHT_BUTTON);
      b.m.processInput(p.x, p.y, RIGHT_RELEASE);
    };
    return (b: ProbeBoard) => {
      if (found) {
        at(b, found);
        return;
      }
      for (const p of targetPoints(game, b)) {
        const before = b.board();
        at(b, p);
        if (b.board() !== before) {
          found = p;
          return;
        }
      }
    };
  };

  /**
   * The clicks that arm a move, for a game where no one click commits one:
   * Same Game's removal is a group highlighted and then clicked again, and
   * Target's move is a number, an operator and a second number, so a click
   * there only selects, and a key compared with it at a fresh board would
   * agree with a dead one. The first target after whose click a second
   * commits, else the first pair after which a third does; none where one
   * click commits, or no three do.
   */
  const armingClicks = (game: AnyGame, id: string): Point[] => {
    const b = probeBoard(game, id);
    b.reset();
    const points = targetPoints(game, b);
    const commits = (run: readonly Point[]) => {
      b.reset();
      const before = b.board();
      for (const p of run) click(b, p);
      return b.board() !== before;
    };
    if (points.some((p) => commits([p]))) return [];
    for (const p of points) if (points.some((r) => commits([p, r]))) return [p];
    for (const p of points)
      for (const q of points) if (points.some((r) => commits([p, q, r]))) return [p, q];
    return [];
  };

  /** How many arrow presses the walk of a game whose arrows act goes on for. */
  const ARROW_WALK = 24;
  const ARROWS = [CURSOR_UP, CURSOR_DOWN, CURSOR_LEFT, CURSOR_RIGHT];

  it.each(ofThisShare(REGISTERED_GAMES.filter(([, g]) => g.targetVerbs?.arrows)))(
    "%s: each arrow does what a press at its target does",
    (id, game) => {
      const verbs = game.targetVerbs;
      if (!verbs?.arrows) throw new Error(`${id}'s arrows do not act`);
      const { arrows, geometry } = verbs;
      const b = probeBoard(game, id);
      const rng = randomNew(`arrows-${id}`);
      const path: number[] = [];
      /** The board `path` leads to, and then what `act` leaves of it. */
      const boardAfter = (act: () => void): string => {
        b.reset();
        for (const button of path) b.m.processInput(0, 0, button);
        act();
        return b.board();
      };
      const acted = new Set<number>();
      for (let n = 0; n < ARROW_WALK; n++) {
        const here = boardAfter(() => {});
        const { state } = b.live();
        const ui = game.newUi(state);
        expect((ui as TargetVerbUi).cursor, "a cursor no arrow moves").toBeUndefined();
        const ds = game.newDrawState(state, b.tileSize);
        for (const button of ARROWS) {
          const target = arrows.target(state, button);
          const byKey = boardAfter(() => b.m.processInput(0, 0, button));
          const byPress =
            target === null
              ? here
              : boardAfter(() => click(b, geometry.pointAt(state, ds, target, ui)));
          expect(byKey, `arrow ${button} after ${path.length} presses`).toBe(byPress);
          if (byKey !== here) acted.add(button);
        }
        for (const button of [CURSOR_SELECT, CURSOR_SELECT2])
          expect(
            boardAfter(() => b.m.processInput(0, 0, button)),
            "a select key changes the board",
          ).toBe(here);
        path.push(ARROWS[randomUpto(rng, ARROWS.length)]);
      }
      expect([...acted].sort(), "an arrow that never acts").toEqual([...ARROWS].sort());
    },
  );

  it("is not vacuous — some game's arrows act", () => {
    expect(declaring().some(([, g]) => g.targetVerbs?.arrows)).toBe(true);
  });

  type DeclaredVerbs = NonNullable<AnyGame["targetVerbs"]>;

  /** The point of the target a key acts on: the cursor's, or the key's own
   * (`at`). Keys are pressed where a shown cursor rests on a target, which is
   * all the paragraph speaks for: a hidden cursor's first key only shows it, and
   * a rest on none is an arm's (Subsets' tally band). */
  const pairedWith =
    ({ geometry }: DeclaredVerbs, at?: (s: unknown, ui: unknown) => unknown) =>
    (s: unknown, ui: unknown, ds: unknown) => {
      if ((ui as TargetVerbUi).cursor?.visible !== true) return null;
      const t = at === undefined ? geometry.cursorTarget(s, ui) : at(s, ui);
      return t === null ? null : geometry.pointAt(s, ds, t, ui);
    };

  /** Each position where the key's board is not among the press's, named by the
   * point the press was made at. A key that changed nothing anywhere, neither a
   * board nor a selection the `Ui` holds, agrees with a dead button, so it is
   * refused first, on the boards it was pressed on together. */
  const disagree = (
    runs: readonly {
      r: BoardsReached;
      byKey: readonly unknown[];
      byPress: readonly (readonly unknown[])[];
    }[],
  ) => {
    expect(
      runs.some(({ r, byKey }) =>
        r.positions.some(({ board }, i) => r.changed(board, byKey[i])),
      ),
      "the key changes no board anywhere",
    ).toBe(true);
    return runs.flatMap(({ r, byKey, byPress }) =>
      r.positions
        .filter((_, i) => !byPress[i].some((board) => r.same(byKey[i], board)))
        .map(({ at }) => `(${at.x}, ${at.y})`),
    );
  };

  it.each(
    ofThisShare(
      REGISTERED_GAMES.filter(([, g]) => g.targetVerbs && !g.targetVerbs.arrows),
    ),
  )("%s: each key does at the cursor what its button does there", (id, game) => {
    const verbs = game.targetVerbs;
    if (!verbs) throw new Error(`${id} declares no verbs`);
    const pairAt = pairedWith(verbs);
    const fresh = boardsReached(game, id, () => {}, pairAt);
    const primed = boardsReached(game, id, primeWithAClick(game), pairAt);
    const arming = armingClicks(game, id);
    const armed =
      arming.length > 0
        ? boardsReached(
            game,
            id,
            (b) => {
              for (const p of arming) click(b, p);
            },
            pairAt,
          )
        : null;

    /** A key against a button, on a fresh board and, where one click commits
     * no move, on the board the arming clicks leave. */
    const against = (code: number, button: number) =>
      [fresh, ...(armed ? [armed] : [])].map((r) => ({
        r,
        byKey: r.key(code),
        byPress: r.pressed([button]),
      }));
    for (const r of [fresh, primed, ...(armed ? [armed] : [])]) {
      expect(r.cursorPositions, "the cursor walk ran out of budget").toBeLessThan(
        CURSOR_CAP,
      );
      expect(r.positions.length, "the cursor rests on no target").toBeGreaterThan(1);
    }

    expect(
      disagree(against(CURSOR_SELECT, LEFT_BUTTON)),
      "Enter against a left-click at its target",
    ).toEqual([]);
    expect(
      disagree(against(CURSOR_SELECT2, verbs.secondary ? RIGHT_BUTTON : LEFT_BUTTON)),
      "Space against its button at its target",
    ).toEqual([]);

    const slots = [
      [verbs.primary, LEFT_BUTTON],
      [verbs.secondary, RIGHT_BUTTON],
    ] as const;
    for (const [verb, button] of slots) {
      if (!verb?.keys?.length) continue;
      const presses = primed.pressed([button]);
      for (const k of verb.keys)
        for (const code of k.codes)
          expect(
            disagree([{ r: primed, byKey: primed.key(code), byPress: presses }]),
            `${k.name} (code ${code}) against its button at its target`,
          ).toEqual([]);
    }
    holdKeyOnly(id, game, verbs);
  });

  /** Each key-only verb against its declared pointer route: it has no button of
   * its own, so the route is what it must agree with, and the paragraph says
   * both. Boards are compared as the player sees them: a half turn and two
   * quarter turns leave one picture, whatever the state records about the last
   * turn. */
  function holdKeyOnly(id: string, game: AnyGame, verbs: DeclaredVerbs): void {
    if (!verbs.keyOnly?.length) return;
    // A board primed with the left button, and one with the right, where the
    // left one places nothing to empty: on a board opened a square at a time it
    // opens a square.
    const sightedAt = (paired: ReturnType<typeof pairedWith>) =>
      [LEFT_BUTTON, ...(verbs.secondary ? [RIGHT_BUTTON] : [])].map((b) =>
        boardsReached(game, id, primeWithAClick(game, b), paired, { bySight: true }),
      );
    // Keys that act on a target of their own are held to a press there. The
    // walk is made once a target, however many verbs share it.
    const walked = new Map<unknown, BoardsReached[]>();
    const sightedFor = (at?: (s: unknown, ui: unknown) => unknown) => {
      const known = walked.get(at);
      if (known !== undefined) return known;
      const made = sightedAt(pairedWith(verbs, at));
      walked.set(at, made);
      return made;
    };
    for (const verb of verbs.keyOnly) {
      const sighted = sightedFor(verb.at);
      const route = verb.pointer;
      const button = route.button === "primary" ? LEFT_BUTTON : RIGHT_BUTTON;
      const byPointer = sighted.map((r) =>
        route.kind === "repeat"
          ? r.pressed(Array(route.times).fill(button))
          : route.kind === "cycle"
            ? r.pressed(Array(CYCLE_PRESSES).fill(button), { every: true })
            : r.pressed([button], { before: [PENCIL_MODE_BUTTON] }),
      );
      // Each code on its own: a dead key, or a dead case of a letter, would
      // hide beside a live one.
      for (const k of verb.keys)
        for (const code of k.codes)
          expect(
            disagree(
              sighted.map((r, i) => ({
                r,
                byKey: r.key(code),
                byPress: byPointer[i],
              })),
            ),
            `${verb.does}: ${k.name} (code ${code}) against its ${route.kind} route at its target`,
          ).toEqual([]);
    }
  }
});

describe("the marks a placement rules out are the right button's", () => {
  /**
   * `Game.rulesOut` makes, for the player, the marks a placement rules out:
   * the marks the right button makes by hand. A game declaring it without a
   * ruling-out right button has its crosses on the wrong button, or no
   * button for them at all.
   */
  it("every game that brings them declares its right button as ruling out", () => {
    const bringing = REGISTERED_GAMES.filter(([, g]) => g.rulesOut !== undefined);
    expect(bringing.length, "no game brings the marks it rules out").toBeGreaterThan(0);
    expect(
      bringing
        .filter(([, g]) => !isRulingOut(g.targetVerbs?.secondary))
        .map(([id]) => id),
    ).toEqual([]);
  });
});

describe.runIf(FIRST_SHARE)("a hexagon held as a sheared grid", () => {
  // A 4 by 4 hexagon in its 5 by 4 store, drawn as a fill game draws one.
  const s = { w: 5, h: 4 };
  const ds = { tileSize: 20 };
  const ui = { cursor: newCursor() };
  const geometry = hexGrid<typeof s, typeof ds>({
    size: (b) => b,
    border: () => 0,
    shift: (y, ts, b) => hexShift(y, b.h, ts),
    onBoard: (b, x, y) => inHexagon(b.w, b.h, x, y),
  });
  const at = (x: number, y: number) => geometry.pointAt(s, ds, { x, y }, ui);
  const pressed = (p: Point) => geometry.pointerTarget(s, ds, p, ui);

  it("draws each row half a tile right of the one above", () => {
    expect(at(1, 1).x - at(1, 0).x).toBe(ds.tileSize / 2);
    expect(at(1, 3).x - at(1, 2).x).toBe(ds.tileSize / 2);
  });

  it("lands a press on the cell drawn under it, and off the hexagon on none", () => {
    let cells = 0;
    for (let y = 0; y < s.h; y++) {
      const row = [0, 1, 2, 3, 4].filter((x) => inHexagon(s.w, s.h, x, y));
      for (const x of row) {
        cells++;
        // A quarter tile either side of the middle is still this cell: the
        // shear is undone before the floor, not after.
        const p = at(x, y);
        for (const dx of [-ds.tileSize / 4, ds.tileSize / 4])
          expect(pressed({ x: p.x + dx, y: p.y })).toEqual({ x, y });
      }
      // A tile beyond either end of the row is the hexagon's edge.
      const first = at(row[0], y);
      const last = at(row[row.length - 1], y);
      expect(pressed({ x: first.x - ds.tileSize, y: first.y })).toBeNull();
      expect(pressed({ x: last.x + ds.tileSize, y: last.y })).toBeNull();
    }
    expect(cells).toBe(16);
  });
});
