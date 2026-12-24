/**
 * The palette's **measurement**, which is the only instrument that can check what
 * this table claims.
 *
 * "These ten colors can be told apart" is a relation between members, so it
 * cannot be established one color at a time, and it cannot be established by
 * looking: a screenshot can show a set as worse when the measurement shows it
 * better. An eye comparing two dark greens adjacent to seven other colors is not
 * a reliable instrument.
 *
 * So every constraint the design was built against is re-checked here, in **both**
 * schemes, against the numbers upstream's hand-written sets actually measured.
 * A future edit that trades one set away for another is a failing test rather
 * than a discovery.
 */
import { describe, expect, it } from "vitest";
import type { ColorWord } from "../contract/color-word.ts";
import type { Color } from "../contract/types.ts";
import { colorToOKLCH, isGrayChroma, type OKLCH } from "../testing/oklch.ts";
import { darkValue } from "./color-token.ts";
import * as colors from "./colors.ts";

/** The same OKLCH distance `scripts/checks/color-dark-check.test.ts` reports, so the
 * numbers here and the numbers in that report mean the same thing: chroma and
 * hue as a plane, so a hue difference at low chroma counts for little — which is
 * how the eye treats it. */
function distance(a: OKLCH, b: OKLCH): number {
  const ax = isGrayChroma(a[1]) ? 0 : a[1] * Math.cos((a[2] * Math.PI) / 180);
  const ay = isGrayChroma(a[1]) ? 0 : a[1] * Math.sin((a[2] * Math.PI) / 180);
  const bx = isGrayChroma(b[1]) ? 0 : b[1] * Math.cos((b[2] * Math.PI) / 180);
  const by = isGrayChroma(b[1]) ? 0 : b[1] * Math.sin((b[2] * Math.PI) / 180);
  return Math.hypot(a[0] - b[0], ax - bx, ay - by);
}

/** A color's value under each scheme. Every entry in `colors.ts` authors both,
 * which is the point: a set's separation in dark mode is a decision, not a
 * side-effect of adapting each member on its own. */
const light = (c: Color): OKLCH => colorToOKLCH(c);
const dark = (c: Color): OKLCH => {
  const d = darkValue(c);
  if (!d) throw new Error("a named color must author its dark value");
  return colorToOKLCH(d);
};

function worstPair(
  entries: [string, Color][],
  scheme: (c: Color) => OKLCH,
): { d: number; pair: string } {
  let best = { d: Number.POSITIVE_INFINITY, pair: "" };
  for (let i = 0; i < entries.length; i++)
    for (let j = i + 1; j < entries.length; j++) {
      const d = distance(scheme(entries[i][1]), scheme(entries[j][1]));
      if (d < best.d) best = { d, pair: `${entries[i][0]}/${entries[j][0]}` };
    }
  return best;
}

/** Every export of `colors.ts` that is a single color, by name. */
const named: [string, Color][] = Object.entries(colors).filter(
  (e): e is [string, Color] =>
    Array.isArray(e[1]) && e[1].length === 3 && typeof e[1][0] === "number",
);

const label = (want: [string, Color][]): [string, Color][] => want;

describe("the named colors", () => {
  it("converts OKLCH the same way the app's color library does", () => {
    // `colors.ts` inlines the OKLab matrices rather than importing colorjs,
    // because it is reached from the puzzle worker. That is only safe while the
    // two agree, so pin it: every color in the table, round-tripped back to
    // OKLCH, must land on the lightness/chroma/hue it was authored at.
    //
    // Checked through the round trip rather than against a copy of the input
    // table, so this cannot drift into comparing the design against itself.
    for (const [name, c] of named) {
      const [l, ch] = colorToOKLCH(c);
      expect(Number.isFinite(l), name).toBe(true);
      expect(l, `${name} lightness`).toBeGreaterThanOrEqual(0);
      expect(l, `${name} lightness`).toBeLessThanOrEqual(1.001);
      expect(ch, `${name} chroma`).toBeLessThan(0.35);
      // In gamut with room to spare: the design takes 94% of the most chroma a
      // hue can carry, so nothing should be sitting on a clamp.
      expect(
        c.every((v) => v > 0.0001 || v === 0),
        `${name} is clipped`,
      ).toBe(true);
    }
  });

  it("gives every color a value in every scheme", () => {
    // A named color with no authored dark value would be adapted by calculation,
    // and calculation is exactly what cannot preserve a set's separation.
    for (const [name, c] of named)
      expect(darkValue(c), `${name} has no dark value`).not.toBeNull();
  });

  it("names each color once", () => {
    // Two names for one value are two names for one color, which is the
    // duplication this table exists to remove.
    //
    // **Keyed on the value in *both* schemes**, because that is what a token is
    // (`color-token.ts`: value plus scheme behavior). `YELLOW_FIELD` is
    // `YELLOW_WASH` in light and lighter in dark — a good second name that a
    // light-only key would reject. Two names agreeing in *both* schemes are
    // still two names for one color, and still fail.
    const seen = new Map<string, string>();
    for (const [name, c] of named) {
      const key = [...c, ...(darkValue(c) ?? [])].map((v) => v.toFixed(4)).join(",");
      expect(seen.get(key), `${name} duplicates ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  describe("a set meant to be told apart is designed as a set", () => {
    // The bars are what upstream's hand-written sets measured. Every one of them
    // has to be beaten in BOTH schemes: a set's dark values are authored as a
    // set, never derived per color.
    const free = (n: number): [string, Color][] =>
      colors.FREE.slice(0, n).map((c, i) => [colors.FREE_NAMES[i].light, c]);
    const SETS: [name: string, entries: [string, Color][], upstream: number][] = [
      // The colors that mean nothing, by how many a game takes: each first
      // few are the set's, so each is held. Path takes nine, Same Game up to
      // nine, and Flood and Guess six by default and up to ten. The bars are
      // a little under what each measured (2026-10-22). The ten's light 0.125
      // is under upstream's 0.134, which the owner accepted to keep every
      // member off the board's meanings (2026-10-21; `FREE_DESIGN`); its dark
      // is still near twice upstream's 0.070. Nine beat Same Game's upstream
      // 0.127.
      ["the first three free colors", free(3), 0.22],
      ["the first four free colors", free(4), 0.15],
      ["the first six free colors (flood, guess)", free(6), 0.13],
      ["the first nine free colors (path, samegame)", free(9), 0.13],
      ["the ten free colors (flood, guess)", free(10), 0.12],
      [
        "four region fills (map)",
        colors.FOUR_FILLS.map((c, i) => [`fill${i}`, c] as [string, Color]),
        0.077,
      ],
      // No upstream set to beat. Any two of these may be the fills of regions
      // side by side, so the bar is the floor two neighbors are held to
      // (`MIN_DARK_DISTANCE`, `puzzle/testing/neighbor-contrast.ts`), in both schemes.
      // All eight at once, which holds the four and the six a board may take
      // in their place, since each is the eight's first members.
      [
        "eight region fills (the region palette)",
        colors.REGION_FILLS.map((c, i) => [`fill${i}`, c] as [string, Color]),
        0.07,
      ],
      [
        "six count digits (mines)",
        label([
          ["1", colors.BLUE],
          ["2", colors.GREEN],
          ["3", colors.RED],
          ["4", colors.BLUE_BOLD],
          ["5", colors.RED_BOLD],
          ["6", colors.TEAL],
        ]),
        0.142,
      ],
    ];

    for (const [name, entries, upstream] of SETS) {
      it(`${name}: beats ${upstream} in both schemes`, () => {
        for (const [scheme, resolve] of [
          ["light", light],
          ["dark", dark],
        ] as const) {
          const { d, pair } = worstPair(entries, resolve);
          expect(d, `${name} in ${scheme}: worst pair ${pair}`).toBeGreaterThan(
            upstream,
          );
        }
      });
    }
  });

  it("keeps a color's own intensities apart", () => {
    // A wash that reads as the color, or a bold that reads as the base, is an
    // intensity nobody can use.
    const has = new Map(named);
    let compared = 0;
    for (const [base] of named) {
      if (/_(WASH|BOLD)$/.test(base)) continue;
      const steps = [base, `${base}_WASH`, `${base}_BOLD`].flatMap(
        (n): [string, Color][] => {
          const color = has.get(n);
          return color === undefined ? [] : [[n, color]];
        },
      );
      if (steps.length < 2) continue;
      compared++;
      for (const resolve of [light, dark]) {
        expect(worstPair(steps, resolve).d, base).toBeGreaterThan(0.1);
      }
    }
    expect(compared).toBeGreaterThan(4);
  });

  it("keeps a color inside its own name", () => {
    // A search that maximizes separation will buy it with anything not nailed
    // down, and the first thing it reached for was yellow's lightness: dark
    // YELLOW came out at 0.95 with half the chroma it can carry, which is a
    // **cream**. It bought the ten-set 0.158 that way, and the palette's own
    // truthful-name rule is what says no.
    //
    // Bounded per name rather than in general, because there is no general form
    // of "still looks yellow" — this is a list of the ones with somewhere to go
    // wrong, and yellow is the one that did.
    const bounds: Record<string, [lo: number, hi: number]> = {
      YELLOW: [0.74, 0.88],
      ORANGE: [0.6, 0.84],
      RED: [0.48, 0.72],
      BLUE: [0.4, 0.76],
      BROWN: [0.34, 0.62],
    };
    for (const [name, [lo, hi]] of Object.entries(bounds)) {
      const c = named.find(([n]) => n === name)?.[1];
      if (!c) throw new Error(`${name} is not a named color`);
      for (const [scheme, resolve] of [
        ["light", light],
        ["dark", dark],
      ] as const) {
        expect(resolve(c)[0], `${name} in ${scheme}`).toBeGreaterThanOrEqual(lo);
        expect(resolve(c)[0], `${name} in ${scheme}`).toBeLessThanOrEqual(hi);
      }
    }
  });

  it("keeps the bold step on the emphatic side of the base", () => {
    // "Bold" is *away from the board*: darker than the base under a light
    // scheme, lighter under a dark one. The search inverts this for yellow given
    // the chance, because yellow's base already sits near the top of its gamut —
    // and an inverted bold is not a weaker version of the step, it is the other
    // step wearing its name.
    let checked = 0;
    for (const [name] of named) {
      if (!name.endsWith("_BOLD")) continue;
      const base = named.find(([n]) => n === name.replace("_BOLD", ""))?.[1];
      const bold = named.find(([n]) => n === name)?.[1];
      if (!base || !bold) throw new Error(`${name} has no base`);
      expect(light(bold)[0], `${name} in light`).toBeLessThan(light(base)[0] - 0.04);
      expect(dark(bold)[0], `${name} in dark`).toBeGreaterThan(dark(base)[0] + 0.04);
      checked++;
    }
    // The scan keys on the `_BOLD` suffix; a renaming would empty it silently.
    expect(checked, "no _BOLD color found").toBeGreaterThan(0);
  });

  it("keeps a wash on the board's side of every scheme", () => {
    // A wash is a fill that content is drawn ON. In light mode that means light
    // enough for black text; in dark mode it means DARK enough for light text —
    // which is why the step is named for its role and not its appearance, and why
    // it cannot be derived from the light value by any per-color rule.
    let checked = 0;
    for (const [name, c] of named) {
      if (!name.endsWith("_WASH")) continue;
      expect(light(c)[0], `${name} in light mode`).toBeGreaterThan(0.75);
      expect(dark(c)[0], `${name} in dark mode`).toBeLessThan(0.5);
      checked++;
    }
    // The scan keys on the `_WASH` suffix; a renaming would empty it silently.
    expect(checked, "no _WASH color found").toBeGreaterThan(0);
  });

  it("matches the two dimension washes in lightness and chroma", () => {
    // Crossing paints across-runs and down-runs in two washes, and if one is
    // lighter or more colorful than the other it reads as the important
    // direction. The port found this in RGB: rgb(152,194,211) against its mirror
    // rgb(211,194,152) measures L 0.789 C 0.051 against L 0.818 C 0.059, so the
    // amber came out both lighter and more colorful. Perceived colorfulness is
    // what the eye compares, so it is what has to be equal — and that is a
    // property of the palette, not something a game can be trusted to maintain.
    // The bold pair, which is what Crossing uses for both halves of the job —
    // the board's run highlight and the clue list's ink are one color per
    // direction, not two shades of each.
    for (const resolve of [light, dark]) {
      const [bl, bc] = resolve(colors.BLUE_BOLD);
      const [ol, oc] = resolve(colors.ORANGE_BOLD);
      expect(ol).toBeCloseTo(bl, 3);
      expect(oc).toBeCloseTo(bc, 3);
    }
  });

  it("keeps black and white across the scheme flip", () => {
    // The distinction from the INK/PAPER meanings only exists in dark mode, so
    // this is where it is pinned: ink is maximum contrast against the surface and
    // must invert, while a piece's black is the piece's identity.
    expect(darkValue(colors.BLACK)).toEqual([0, 0, 0]);
    expect(darkValue(colors.WHITE)).toEqual([1, 1, 1]);
  });

  it("keeps the two-state pair apart in lightness, in both schemes", () => {
    // What a color-blind player has when hue fails. The bar is above 0.155,
    // the gap between two states of a board the owner called too close to
    // play by.
    for (const scheme of [light, dark]) {
      const [a, b] = colors.TWO.map(scheme);
      expect(Math.abs(a[0] - b[0])).toBeGreaterThan(0.18);
    }
  });

  it("gives each member of the pair a wash of its own hue", () => {
    // The roles built on the pair's washes follow the pair only while each
    // wash is its member's: the three declarations are edited together.
    for (const scheme of [light, dark])
      colors.TWO.forEach((member, i) => {
        expect(scheme(colors.TWO_WASH[i])[2]).toBeCloseTo(scheme(member)[2], 0);
      });
  });

  it("says the free colors' names alongside them", () => {
    // Flood's hint reads "Fill with orange". The only thing between that and a
    // lie is that the word and the color are handed out together.
    expect(colors.FREE_NAMES.length).toBe(colors.FREE.length);
    for (const scheme of ["light", "dark"] as const)
      expect(new Set(colors.FREE_NAMES.map((w) => w.in(scheme))).size).toBe(
        colors.FREE_NAMES.length,
      );
  });

  it("tells twelve free colors apart as well as the ten, and from the hint's first marks", () => {
    expect(new Set(colors.FREE_TWELVE).size).toBe(12);
    for (const scheme of [light, dark]) {
      const twelve = colors.FREE_TWELVE.map((c, i): [string, Color] => [`${i}`, c]);
      const ten = worstPair(twelve.slice(0, colors.FREE.length), scheme).d;
      expect(worstPair(twelve, scheme).d).toBeCloseTo(ten, 6);
      const { ring, outline } = colors.HINT_REFERENCE_COLORS;
      for (const [i, c] of twelve.slice(colors.FREE.length))
        for (const mark of [ring[0], outline[0]])
          expect(distance(scheme(c), scheme(mark)), i).toBeGreaterThan(0.1);
    }
  });

  it("puts a number on each free color that reads on it", () => {
    // Path's filled disc carries its number in the member's text color.
    expect(colors.FREE_TEXT.length).toBe(colors.FREE.length);
    const lum = (c: Color): number => {
      const lin = (v: number) =>
        v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    };
    const contrast = (a: Color, b: Color): number => {
      const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (hi + 0.05) / (lo + 0.05);
    };
    const inDark = (c: Color): Color => darkValue(c) ?? c;
    colors.FREE.forEach((c, i) => {
      const text = colors.FREE_TEXT[i];
      expect(contrast(c, text), `${i} in light`).toBeGreaterThanOrEqual(3);
      expect(contrast(inDark(c), inDark(text)), `${i} in dark`).toBeGreaterThanOrEqual(
        3,
      );
    });
  });

  describe("calls each color what a player would, in each scheme", () => {
    // What each word covers, in OKLCH: a hue arc, and where the word needs it,
    // a band of lightness or chroma. Wide on purpose: this is not the design
    // restated, it is English, and it fails a word only when its color has
    // left it, as Map's dark yellow fill (lightness 0.36) has left "yellow".
    type Extent = { h?: [number, number]; l?: [number, number]; c?: [number, number] };
    const WORDS: Record<string, Extent> = {
      red: { h: [15, 40], c: [0.12, 1] },
      orange: { h: [45, 75], l: [0.6, 1], c: [0.1, 1] },
      yellow: { h: [85, 115], l: [0.75, 1] },
      brown: { h: [30, 100], l: [0, 0.6], c: [0.03, 0.12] },
      olive: { h: [85, 120], l: [0, 0.7], c: [0.06, 1] },
      green: { h: [130, 165] },
      teal: { h: [175, 215] },
      mint: { h: [150, 180], l: [0.8, 1] },
      blue: { h: [230, 270] },
      violet: { h: [270, 300] },
      purple: { h: [295, 325], c: [0.12, 1] },
      magenta: { h: [325, 350] },
      pink: { h: [340, 375], l: [0.65, 1] },
      maroon: { h: [340, 375], l: [0, 0.55] },
      gray: { c: [0, 0.02] },
    };
    const within = (x: number, [lo, hi]: [number, number]) => x >= lo && x <= hi;
    const fits = (word: string, [l, c, h]: OKLCH): boolean => {
      const e = WORDS[word];
      if (!e) throw new Error(`no extent for "${word}": add the word to WORDS`);
      const hue = h < 0 ? h + 360 : h;
      return (
        (!e.h || within(hue, e.h) || within(hue + 360, e.h)) &&
        (!e.l || within(l, e.l)) &&
        (!e.c || within(c, e.c))
      );
    };
    // Each set a game names, with every color the word is said of: Map's
    // hint names a region's fill and a dot of it alike.
    const NAMED: [
      set: string,
      words: readonly ColorWord[],
      of: readonly (readonly Color[])[],
    ][] = [
      ["FREE", colors.FREE_NAMES, [colors.FREE]],
      ["FOUR", colors.FOUR_NAMES, [colors.FOUR_FILLS, colors.FOUR_FILL_MARKS]],
    ];
    it.each(NAMED)("%s", (_, words, sets) => {
      let checked = 0;
      for (const set of sets) {
        expect(set).toHaveLength(words.length);
        set.forEach((c, i) => {
          for (const [scheme, value] of [
            ["light", light(c)],
            ["dark", dark(c)],
          ] as const) {
            const word = words[i].in(scheme);
            expect(fits(word, value), `${word} in ${scheme}: ${value.join(", ")}`).toBe(
              true,
            );
            checked++;
          }
        });
      }
      expect(checked).toBe(words.length * sets.length * 2);
    });

    it("refuses Map's dark fills their light words", () => {
      // The instrument, against the defect it exists for.
      expect(fits("yellow", dark(colors.FOUR_FILLS[1]))).toBe(false);
      expect(fits("pink", dark(colors.FOUR_FILLS[0]))).toBe(false);
    });
  });
});
