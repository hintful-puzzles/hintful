import { describe, expect, it } from "vitest";
import loopyYaml from "../games/loopy/loopy.description.yaml?raw";
import minesYaml from "../games/mines/mines.description.yaml?raw";
import { adj8, at, edges, value, within } from "../language/builtins.ts";
import { game } from "../language/game.ts";
import { count, loop } from "../language/kinds.ts";
import {
  has,
  numeral,
  outline,
  plural,
  ring,
  say,
  shown,
  stripes,
  type Words,
  when,
} from "../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  num,
  type SetOf,
  setOf,
  type Term,
} from "../language/term.ts";
import { parse, parseBinders } from "./expr.ts";
import { loadDescriptionFile } from "./load.ts";

/** The techniques `id` names, as the YAML loads them, each plant parsed. */
function loaded(yaml: string, ids: readonly string[]): unknown[] {
  const d = loadDescriptionFile(yaml, "description") as unknown as {
    techniques: { id?: string; plant?: { for?: string; conclude?: string } }[];
  };
  return ids.map((id) => {
    const t = d.techniques.find((t) => t.id === id);
    const plant = t?.plant;
    return {
      ...t,
      plant: {
        ...(plant?.for === undefined ? {} : { for: parseBinders(plant.for) }),
        ...(plant?.conclude === undefined ? {} : { conclude: parse(plant.conclude) }),
      },
    };
  });
}

const built = (techniques: readonly object[]): unknown =>
  (game({ techniques } as never) as unknown as { techniques: unknown }).techniques;

// Mines' definitions and clue kind, by name.
const clueCount = name<"clueKind">("count");
const clues = call<SetOf<"clue cell">>("clues", clueCount);
const clue = (c: Cell) => call<"num">("clue", clueCount, c);
const need = (c: Cell) => call<"num">("need", c);
const unopened = (c: Cell) => call<SetOf<"cell">>("unopened", c);
const meet = (a: Cell, b: Cell) => call<"bool">("meet", a, b);
const found = (c: Cell) => adj8(c).where((d) => value(d).eq(1));
const moreThanNone = (c: Cell) =>
  adj8(c)
    .count((d) => value(d).eq(1))
    .gt(0);

const safe = say`${ring("this square", "the ringed squares")} must be safe`;
const mines = say`${ring("this square", "each ringed one")} must be a mine`;
const mineMove = say`${ring(name("1"), "this square", "each ringed one")} must be a mine`;
const safeMove = say`${ring(name("2"), "this square", "the ringed squares")} must be safe`;

const one = name<"bool">("one");
const oneB = name<"bool">("oneB");
const noneB = name<"bool">("noneB");

const squares = when(one, "the striped square", "the striped squares");
const pairShared = stripes(squares);

const outlined = (t: Term<unknown>) => say`the ${shown(t, "outlined")}`;
const mineWord = (t: Term<unknown>) => plural(t, "mine", "mines");

const needs = (of: Cell, more: Bool, n: Num) =>
  say`${outline(of, outlined(of))} needs ${when(more, say`${numeral(n)} more`, say`${numeral(n)} ${mineWord(n)}`)}`;

const minesPlacements = () => {
  const alone = count.both({
    as: "alone",
    tier: "Normal",
    group: from({ k: clues }).let(({ k }) => ({ c: at(k) as Cell })),
    with: ({ c }) => ({
      set: adj8(c),
      need: need(c),
      rest: 2,
      fill: 1,
      marks: { outline: setOf(c).plus(found(c)), reads: setOf(c).plus(adj8(c)) },
    }),
    says: ({ c, n }) => {
      const v_ = name<"num">("v");
      const more = name<"bool">("more");
      const mine = name<SetOf<"cell">>("found");
      const around = outline(c, outlined(c));
      return {
        terms: { c, v: clue(c), more: moreThanNone(c), found: found(c) },
        arms: {
          met: {
            when: n.eq(0),
            move: safe,
            wordings: [
              { when: v_.eq(0), look: say`${around} has no mine around it` },
              {
                when: v_.eq(1),
                look: say`${around} already touches ${outline(mine, "its mine (outlined)")}`,
              },
              {
                when: v_.eq(2),
                look: say`${around} already touches ${outline(mine, "both its mines (outlined)")}`,
              },
              {
                look: say`${around} already touches ${outline(mine, say`all ${numeral(v_)} of its mines (outlined)`)}`,
              },
            ],
          },
          exact: {
            when: n.gt(0),
            move: mines,
            wordings: [
              {
                when: more,
                look: say`
                  ${around} still needs ${numeral(n)} ${mineWord(n)}
                  and has just ${numeral(n)} unopened ${plural(n, "square", "squares")} left
                `,
              },
              {
                look: say`
                  ${around} has exactly ${numeral(n)} unopened
                  ${plural(n, "square", "squares")} around it
                `,
              },
            ],
          },
        },
      };
    },
  });

  const bothSides =
    "the step compares two sets of squares, and names each by the number it is read from and what that number needs";
  const nb = name<"num">("nb");
  const moreA = name<"bool">("moreA");

  const pair = count.compare({
    as: "pair",
    tier: "Normal",
    group: from({ k: clues })
      .let(({ k }) => ({ a: at(k) as Cell }))
      .where(({ a }) => unopened(a).size.gt(0))
      .in(({ a }) => ({ b: within(a, 2) }))
      .where(({ a, b }) => all(b.ne(a), clue(b).ne(name<"num">("none")), meet(a, b))),
    with: ({ a, b }) => ({
      openA: unopened(a),
      openB: unopened(b),
      least: need(a),
      most: need(b),
      fill: 1,
      rest: 2,
    }),
    says: ({ a, b, RA }) => {
      const A = name<"cell">("a");
      const B = name<"cell">("b");
      const ra = name<"num">("ra");
      const bAllows = say`${outline(B, outlined(B))} allows`;
      const bMines = when(
        oneB,
        say`${outline(B, say`the ${shown(B, "outlined")}'s`)} mine`,
        say`all ${numeral(nb)} of ${outline(B, say`the ${shown(B, "outlined")}'s`)} mines`,
      );
      const aNeeds = needs(A, moreA, ra);
      const theirs = say`the ${shown(B, "outlined")}'s`;
      return {
        terms: {
          a,
          b,
          ra: need(a),
          nb: need(b),
          moreA: moreThanNone(a),
          moreB: moreThanNone(b),
          oneB: need(b).eq(1),
          noneB: need(b).eq(0),
          one: unopened(a).minus(RA).size.eq(1),
        },
        marks: { outline: setOf(a, b), stripes: unopened(a).minus(RA) },
        again: say`
          ${when(noneB, say`${bAllows} none`, say`${bMines} ${when(oneB, "is", "are")}`)} in ${pairShared}
        `,
        arms: {
          more: {
            when: all(RA.size.gt(0), unopened(b).minus(unopened(a)).size.eq(0)),
            look: say`
              ${aNeeds}, but ${when(noneB, "none", say`at most ${numeral(nb)}`)} fits in
              ${outline(B, theirs)} ${stripes(when(one, "square", "squares"))}
            `,
            move: mineMove,
          },
          same: {
            look: say`
              ${outline(A, say`the ${shown(A, "outlined")}'s`)} ${stripes("squares")} all touch
              ${outline(B, outlined(B))} too, and both need ${numeral(nb)} ${mineWord(nb)}
            `,
            move: safeMove,
          },
          split: {
            when: RA.size.gt(0),
            look: say`
              ${has(
                name("1"),
                say`${aNeeds}; ${bAllows} ${when(noneB, "none", say`at most ${numeral(nb)}`)} in ${pairShared}`,
                say`${aNeeds}, which leaves ${bMines} in ${pairShared}`,
              )}
            `,
            move: say`${has(name("1"), mineMove)}${has(name("2"), safeMove)}`,
            long: bothSides,
          },
        },
      };
    },
  });
  return { alone, pair };
};

// Loopy's definitions and clue kind, by name.
const faces = name<SetOf<"face">>("faces");
const number = name<"clueKind">("number");
const faceClue = (f: Term<"face">) => call<"num">("clue", number, f);
const faceNeed = (f: Term<"face">) => call<"num">("need", f);
const dotLines = (c: Cell) => call<"num">("dotLines", c);

const clueWords = (f: Term<"face">) => {
  const clueSlot = name<"num">("clue");
  return {
    set: edges(f),
    need: faceNeed(f),
    rest: 2,
    fill: 1,
    zero: faceClue(f).eq(0),
    unit: say`this ${clueSlot}`,
    mark: (words: Words) => outline(name("face"), words),
    marks: { outline: { face: setOf(f) } },
    has: plural(clueSlot, "its line", say`all ${clueSlot} of its lines`),
    items: plural(name("n"), "line", "lines"),
    slots: say`open ${plural(name("n"), "edge", "edges")}`,
    restWord: "can't be a line",
    fillWord: "must be a line",
  };
};

const faceGroup = () =>
  from({ f: faces }).where(({ f }) => faceClue(f).ne(name<"num">("none")));

const loopyPlacements = () => {
  const dotFull = count.met({
    as: "dotFull",
    tier: "Easy",
    group: from({ c: name<SetOf<"cell">>("cells") }),
    with: ({ c }) => ({
      set: edges(c),
      need: num(2).minus(dotLines(c)),
      rest: 2,
      unit: "the outlined dot",
      mark: (words: Words) => outline(name("cell"), words),
      marks: { outline: { cell: setOf(c) } },
      has: "its two lines",
      items: plural(name("n"), "line", "lines"),
      restWord: "can't be a line",
    }),
    says: ({ c }) => ({ terms: { c } }),
  });
  const clueFull = count.met({
    as: "clueFull",
    tier: "Easy",
    group: faceGroup(),
    with: ({ f }) => clueWords(f),
    says: ({ f }) => ({ terms: { f, clue: faceClue(f) } }),
  });
  const clueStarved = count.exact({
    as: "clueStarved",
    tier: "Easy",
    group: faceGroup(),
    with: ({ f }) => clueWords(f),
    says: ({ f, n }) => ({
      terms: { f, clue: faceClue(f), placed: n.lt(faceClue(f)) },
    }),
  });
  const earlyLoop = loop.early({
    as: "earlyLoop",
    tier: "Easy",
    with: ({ L, e, G }) => {
      const end1 = (g: Term<"edge">) => call<"cell">("end1", g);
      const left = () => L.some((g) => end1(g).notIn(G));
      return {
        elsewhere: any(
          left(),
          from({ f: faces })
            .where(({ f }) => faceClue(f).ne(name<"num">("none")))
            .some(({ f }) => faceNeed(f).ne(edges(f).count((x) => x.eq(e)))),
        ),
        marks: {
          outline: {
            edge: L.where((g) => end1(g).in(G)),
            face: faces.where((f) =>
              all(
                not(left()),
                faceClue(f).ne(name<"num">("none")),
                faceNeed(f).ne(edges(f).count((x) => x.eq(e))),
              ),
            ),
          },
        },
        line: (words: Words) => outline(name("edge"), words),
        off: name<SetOf<"face">>("outlineFace").size.gt(0),
        offWords: say`leaves ${outline(name("face"), "the outlined clue", "the outlined clues")} unmet`,
      };
    },
  });
  const closed = loop.closed({
    as: "closed",
    tier: "Easy",
    with: { lines: dotLines },
  });
  return { dotFull, clueFull, clueStarved, earlyLoop, closed };
};

describe("a kind built is the technique its placement loads as", () => {
  it("Mines' counts", () => {
    const placed = minesPlacements();
    expect(built(Object.values(placed))).toStrictEqual(
      loaded(minesYaml, Object.keys(placed)),
    );
  });

  it("Loopy's counts and loops", () => {
    const placed = loopyPlacements();
    expect(built(Object.values(placed))).toStrictEqual(
      loaded(loopyYaml, Object.keys(placed)),
    );
  });
});
