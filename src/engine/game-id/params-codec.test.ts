import { describe, expect, it } from "vitest";
import type { ParamConfigItem } from "../contract/game.ts";
import { dimensionParamConfig, UnreadableParams } from "./params.ts";
import {
  choice,
  dims,
  letters,
  num,
  type ParamsSegment,
  paramsCodec,
  unusedLetter,
} from "./params-codec.ts";

interface P {
  w: number;
  h: number;
  mode: number;
  islands: number;
}

const config: ParamConfigItem<P>[] = [
  ...dimensionParamConfig<P>({ doc: "Size." }),
  {
    kw: "mode",
    name: "Mode",
    type: "choices",
    choices: ["Plain", "Tall", "Wide"],
    doc: "Plain, Tall or Wide.",
    get: (p) => p.mode,
    set: (p, v) => {
      p.mode = v;
    },
  },
];

const defaults = (): P => ({ w: 5, h: 5, mode: 1, islands: 30 });

describe("num with its own accessors", () => {
  const codec = paramsCodec(defaults, [
    dims(config),
    num(config, "i", {
      get: (p: P) => p.islands,
      set: (p: P, v: number) => {
        p.islands = v;
      },
    }),
  ]);

  it("writes and reads the stored number, not a field of the dialog", () => {
    expect(codec.encodeParams({ ...defaults(), islands: 15 }, true)).toBe("5x5i15");
    expect(codec.decodeParams("7x7i20").islands).toBe(20);
  });

  it("leaves the default when the tag is absent", () => {
    expect(codec.decodeParams("7x7").islands).toBe(30);
  });
});

describe("num with no tag", () => {
  const codec = paramsCodec(
    defaults,
    [
      num(config, "", {
        get: (p: P) => p.w,
        set: (p: P, v: number) => {
          p.w = v;
        },
      }),
    ],
    [
      num(config, "i", {
        get: (p: P) => p.islands,
        set: (p: P, v: number) => {
          p.islands = v;
        },
      }),
    ],
  );

  it("is written and read as a bare number, before the tagged ones", () => {
    expect(codec.encodeParams({ ...defaults(), w: 12, islands: 15 }, true)).toBe(
      "12i15",
    );
    expect(codec.decodeParams("12i15")).toMatchObject({ w: 12, islands: 15 });
  });

  it("is absent where no digit begins the string", () => {
    expect(codec.decodeParams("i20")).toMatchObject({ w: 5, islands: 20 });
    expect(codec.decodeParams("")).toMatchObject({ w: 5, islands: 30 });
  });
});

describe("letters", () => {
  it("writes one bare letter per choice, and nothing for a silent one", () => {
    const codec = paramsCodec(defaults, [
      dims(config),
      letters(config, "mode", ["", "T", "W"]),
    ]);
    expect(codec.encodeParams({ ...defaults(), mode: 0 }, true)).toBe("5x5");
    expect(codec.encodeParams({ ...defaults(), mode: 2 }, true)).toBe("5x5W");
    expect(codec.decodeParams("5x5T").mode).toBe(1);
    // Absent reads as the silent choice, not the default (which is Tall).
    expect(codec.decodeParams("5x5").mode).toBe(0);
  });

  it("leaves the default when no choice is silent and none is written", () => {
    const codec = paramsCodec(defaults, [
      dims(config),
      letters(config, "mode", ["P", "T", "W"]),
    ]);
    expect(codec.decodeParams("5x5").mode).toBe(1);
    expect(codec.decodeParams("5x5P").mode).toBe(0);
  });
});

describe("a string the segments do not read whole", () => {
  const codec = paramsCodec(defaults, [
    dims(config),
    choice(config, "m", "mode", "ptw"),
    unusedLetter("n"),
  ]);

  it("refuses a letter the tag does not list, quoting it", () => {
    expect(() => codec.decodeParams("5x5mq")).toThrow(
      new UnreadableParams(
        'The parameters 5x5mq have a "q" where this puzzle reads none.',
      ),
    );
  });

  it("refuses a tag with nothing after it", () => {
    expect(() => codec.decodeParams("5x5m")).toThrow(
      new UnreadableParams(
        "The parameters 5x5m stop where this puzzle reads another character.",
      ),
    );
  });

  it("refuses a remainder, and a letter out of the declared order", () => {
    expect(() => codec.decodeParams("5x5mtz")).toThrow(UnreadableParams);
    expect(() => codec.decodeParams("5x5nmt")).toThrow(UnreadableParams);
  });

  it("reads an unused letter, and never writes it", () => {
    const p = codec.decodeParams("5x5mwn");
    expect(p.mode).toBe(2);
    expect(codec.encodeParams(p, true)).toBe("5x5mw");
  });

  it("reads segments of any order so, the last of one given again, and writes them in theirs", () => {
    type Q = { a: number; b: number };
    const letter = (key: keyof Q): ParamsSegment<Q> => ({
      encode: (p) => (p[key] === 0 ? "" : `${key}${p[key]}`),
      decode(s, i, p) {
        const n = s[i] === key ? Number(s[i + 1]) : 0;
        p[key] = n;
        return s[i] === key ? i + 2 : i;
      },
    });
    const any = paramsCodec<Q>(() => ({ a: 7, b: 7 }), [], [letter("a"), letter("b")]);
    for (const s of ["a1b2", "b2a1", "a3b2a1"])
      expect(any.decodeParams(s)).toEqual({ a: 1, b: 2 });
    expect(any.encodeParams(any.decodeParams("b2a1"), true)).toBe("a1b2");
    // Absent is what its segment leaves, and not the default.
    expect(any.decodeParams("b2")).toEqual({ a: 0, b: 2 });
    expect(() => any.decodeParams("a1c")).toThrow(UnreadableParams);
  });
});
