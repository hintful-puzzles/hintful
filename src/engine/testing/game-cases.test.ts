import { describe, expect, it } from "vitest";
import { CURSOR_RIGHT, MOD_CTRL, MOD_NUM_KEYPAD, MOD_SHFT } from "../input/pointer.ts";
import { fakeGame } from "./fake-game.ts";
import { checkId, checkParams, checkPosition, parseGameCases } from "./game-cases.ts";

const PATH = "src/games/x/x.cases.yaml";
const read = (text: string) => parseGameCases(text, PATH);

describe("a cases file, read", () => {
  it("names the file and the line of a malformed entry", () => {
    expect(() => read("positions:\n  - id: t3:g3-1\n    mistakes: one\n")).toThrow(
      `${PATH}:3: positions[0].mistakes is not a whole number`,
    );
    expect(() => read("ids:\n  - id: t3:g3-1\n    opens: t3\n    wrong: 1\n")).toThrow(
      `${PATH}:4: ids[0] has no "wrong"`,
    );
    expect(() => read("cases: []\n")).toThrow(`${PATH}:1: ${PATH} has no "cases"`);
    expect(() => read("ids:\n  - id: t3:x\n    refused: DESC_NO_SUCH\n")).toThrow(
      `${PATH}:3: ids[0].refused: no refusal DESC_NO_SUCH`,
    );
    expect(() =>
      read("positions:\n  - id: t3:g3-1\n    draws: {rect mauve-wash: 1}\n"),
    ).toThrow(`${PATH}:3: positions[0].draws: "rect mauve-wash" is not`);
    expect(() =>
      read("positions:\n  - id: t3:g3-1\n    preferences: {kw: [1]}\n"),
    ).toThrow(`${PATH}:3: positions[0].preferences.kw is not`);
    expect(() =>
      read("positions:\n  - id: a\n    steps:\n      - {step: 2}\n      - {step: 2}\n"),
    ).toThrow(`${PATH}:5: positions[0].steps[1].step 2 is not after step 2`);
    expect(() => read("tiers:\n  absent:\n    - {cell: 2x2du}\n")).toThrow(
      `${PATH}:3: tiers.absent[0] is a map only to say exhaustive: true`,
    );
    expect(
      read("tiers:\n  absent: [3x3du, {cell: 2x2du, exhaustive: true}]\n").tiers,
    ).toMatchObject({
      absent: [
        { cell: "3x3du", every: null },
        { cell: "2x2du", every: { unfinished: null } },
      ],
    });
    expect(
      read("positions:\n  - id: t3:g3-1\n    draws: {rect yellow-wash: 1}\n")
        .positions[0].draws,
    ).toEqual({ "rect yellow-wash": { exactly: 1 } });
  });

  it("reads an input event's key by name, and refuses one it cannot send", () => {
    const [c] = read(
      "values:\n  shaded: 1\ninput:\n  - id: a\n    events:\n      - {key: ctrl+right}\n      - {key: shift+pad 7}\n      - {key: '1'}\n      - {click: [2, 0], button: right, values: [shaded]}\n      - {press: margin}\n",
    ).input;
    expect(c.events.map((e) => e.event)).toEqual([
      { key: "ctrl+right", button: MOD_CTRL | CURSOR_RIGHT },
      { key: "shift+pad 7", button: MOD_SHFT | MOD_NUM_KEYPAD | 0x37 },
      { key: "1", button: 0x31 },
      { pointer: "click", right: true, at: [2, 0] },
      { pointer: "press", right: false, at: "margin" },
    ]);
    expect(c.events[3].values).toEqual([1]);
    expect(() =>
      read("input:\n  - id: a\n    events:\n      - {key: alt+up}\n"),
    ).toThrow(`${PATH}:4: input[0].events[0].key: no key "alt+up"`);
    expect(() =>
      read("input:\n  - id: a\n    events:\n      - {key: up, press: [0, 0]}\n"),
    ).toThrow(`${PATH}:4: input[0].events[0] sends key and press at once`);
    expect(() =>
      read("input:\n  - id: a\n    events:\n      - {press: [0]}\n"),
    ).toThrow(`${PATH}:4: input[0].events[0].press is not a cell, [x, y]`);
  });

  it("reads a value's name as its number in moves and in what a board holds", () => {
    const cases = read(
      "values:\n  shaded: 1\npositions:\n  - id: a\n    moves: [{ set: [4, shaded] }]\n    holds: { values: [shaded, 0] }\n",
    );
    expect(cases.positions[0].moves).toEqual([{ set: [4, 1] }]);
    expect(cases.positions[0].holds).toEqual({ values: [1, 0] });
  });
});

/** The failures the one case of `section` in `text` gives on the fake game. */
const failures = (text: string): string[] => {
  const cases = read(text);
  return [
    ...cases.ids.flatMap((c) => checkId(fakeGame, c)),
    ...cases.params.flatMap((c) => checkParams(fakeGame, c)),
    ...cases.positions.flatMap((c) => checkPosition(fakeGame, c)),
  ];
};

describe("a case, checked", () => {
  it("holds of the game where it says what the game does, and fails where not", () => {
    // Each pair: the case as the game does it, then one thing written wrong.
    const pairs: [string, string][] = [
      [
        "ids:\n  - id: t3:g3-1\n    opens: t3\n",
        "ids:\n  - id: t3:g3-1\n    opens: t4\n",
      ],
      [
        "ids:\n  - id: t3:x\n    refused: DESC_MALFORMED\n",
        "ids:\n  - id: t3:g3-1\n    refused: DESC_MALFORMED\n",
      ],
      [
        "ids:\n  - id: t3:x\n    refused: /./\n",
        "ids:\n  - id: t3:x\n    refused: /^No/\n",
      ],
      [
        "ids:\n  - id: t3:g3-1\n    holds: { target: 3 }\n",
        "ids:\n  - id: t3:g3-1\n    holds: { target: 4 }\n",
      ],
      [
        "params:\n  - read: t3\n    full: t3\n",
        "params:\n  - read: t3\n    full: t4\n",
      ],
      [
        'params:\n  - read: t0\n    refused: "Target must be positive."\n',
        "params:\n  - read: t3\n    refused: /./\n",
      ],
      [
        "positions:\n  - id: t3:g3-1\n    moves: [inc, inc]\n    status: ongoing\n    statusbar: count 2/3\n    text: count=2\n",
        "positions:\n  - id: t3:g3-1\n    moves: [inc, inc]\n    text: count=3\n",
      ],
      [
        "positions:\n  - id: t3:g3-1\n    solve: true\n    status: solved\n",
        "positions:\n  - id: t3:g3-1\n    status: solved\n",
      ],
      [
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    steps: [{ rung: inc, says: Increment the counter to 2 }, { says: /to 3$/ }]\n",
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    steps: [{ says: /to 3$/ }]\n",
      ],
      [
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    steps: [{ step: 2, says: /to 3$/ }]\n",
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    steps: [{ step: 3, says: /to 3$/ }]\n",
      ],
      [
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    within: 2\n",
        "positions:\n  - id: t3:g3-1\n    moves: [inc]\n    within: 1\n",
      ],
    ];
    for (const [right, wrong] of pairs) {
      expect(failures(right), right).toEqual([]);
      expect(failures(wrong), wrong).not.toEqual([]);
    }
  });

  it("reads a null status bar as none shown, and an absent one as not checked", () => {
    const none = { ...fakeGame, statusbarText: undefined };
    const check = (game: typeof fakeGame, text: string) =>
      read(text).positions.flatMap((c) => checkPosition(game, c));
    const position = "positions:\n  - id: t3:g3-1\n";
    expect(check(none, `${position}    statusbar: null\n`)).toEqual([]);
    expect(check(fakeGame, `${position}    statusbar: null\n`)).not.toEqual([]);
    expect(check(fakeGame, `${position}    status: ongoing\n`)).toEqual([]);
  });

  it("reads what a board refused as unplayable holds", () => {
    const stuck = { ...fakeGame, deal: { finishesByDeduction: () => false } };
    const check = (text: string) => read(text).ids.flatMap((c) => checkId(stuck, c));
    const id = "ids:\n  - id: t3:g3-1\n    refused: DESC_NOT_DEDUCIBLE\n";
    expect(check(`${id}    holds: { target: 3 }\n`)).toEqual([]);
    expect(check(`${id}    holds: { target: 4 }\n`)).not.toEqual([]);
    expect(check("ids:\n  - id: t3:g3-1\n    holds: { target: 3 }\n")).not.toEqual([]);
  });

  it("fails a desc to be written back where no codec is compiled", () => {
    const [c] = read("ids:\n  - id: t3:g3-1\n    writesBack: true\n").ids;
    expect(checkId(fakeGame, c)).toEqual([
      "written back as nothing: no desc codec is compiled",
    ]);
  });
});
