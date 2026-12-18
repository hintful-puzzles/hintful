import { describe, expect, it } from "vitest";
import { adj8, at, known, place, range, value } from "../language/builtins.ts";
import { parseClause } from "../language/clause-notation.ts";
import { clue, clues, define, game, its, parameter } from "../language/game.ts";
import {
  article,
  clauseOf,
  derived,
  derivedEach,
  either,
  firstFit,
  has,
  numeral,
  oneOf,
  outline,
  piece,
  plural,
  ring,
  say,
  shown,
  spelled,
  strand,
  strike,
  stripes,
  when,
} from "../language/say.ts";
import { type Cell, from, name, not, type SetOf, setOf } from "../language/term.ts";
import { loadDescriptionFile } from "./load.ts";

const YAML = `
game: toy
produces: shading
freedom: { kind: query }
sizes:
  w: { min: 3 }
  mines: { min: 0, max: 9 }
space:
  grid: { w: "w", h: "w" }
  units: []
answer:
  value: { sort: cell, domain: "range(1, 2)" }
define:
  open(S): "{d in S where not known(d)}"
  unopened(c): open(adj8(c))
  left: "mines - count(c in cells where value(c) = 1)"
rules:
  total: "count(c in cells where value(c) = 1) = mines"
clues:
  count:
    at: cell
    value: "range(0, 8)"
    means: "count(d in adj8(at) where value(d) = 1) = v"
phrases:
  safe: "{ring: this square | the ringed squares} must be safe"
tiers: [Normal]
techniques:
  - id: met
    tier: Normal
    for: "k in clues(count), c = at(k) where |unopened(c)| > 0"
    conclude: "clue(count, c) = left implies (forall d in unopened(c): place(d, 2))"
    says:
      terms: { c: c, found: "{d in adj8(c) where value(d) = 1}" }
      marks: { outline: "{c}", stripes: "unopened(c)" }
      look: >-
        {outline c: the {shown c: outlined}} touches {outline found: its mine}
      move: "{safe}"
`;

describe("a description built", () => {
  it("is the tree its file loads as", () => {
    const w = parameter({ min: 3 });
    const mines = parameter({ min: 0, max: 9 });
    const cells = name<SetOf<"cell">>("cells");
    const unknown = define((S: typeof cells) => S.where((d) => not(known(d))));
    const unopened = define((c: Cell) => unknown(adj8(c)));
    const left = define(mines.minus(cells.count((c) => value(c).eq(1))));
    const count = clue({
      at: "cell",
      value: range(0, 8),
      means: adj8(its.at)
        .count((d) => value(d).eq(1))
        .eq(its.v),
    });
    const safe = say`${ring("this square", "the ringed squares")} must be safe`;
    const group = from({ k: clues(count) })
      .let(({ k }) => ({ c: at(k) }))
      .where(({ c }) => unopened(c).size.gt(0));
    const { c } = group.vars;
    const found = adj8(c).where((d) => value(d).eq(1));
    const built = game({
      game: "toy",
      produces: "shading",
      freedom: { kind: "query" },
      sizes: { w, mines },
      space: { grid: { w, h: w }, units: [] },
      answer: { value: { sort: "cell", domain: range(1, 2) } },
      define: { open: unknown, unopened, left },
      rules: { total: cells.count((c) => value(c).eq(1)).eq(mines) },
      clues: { count },
      tiers: ["Normal"],
      techniques: [
        {
          id: "met",
          tier: "Normal",
          for: group,
          conclude: count
            .at(c)
            .eq(left)
            .implies(unopened(c).every((d) => place(d, 2))),
          says: {
            terms: { c, found },
            marks: { outline: setOf(c), stripes: unopened(c) },
            look: say`
              ${outline(c, say`the ${shown(c, "outlined")}`)} touches
              ${outline(found, "its mine")}
            `,
            move: safe,
          },
        },
      ],
    });
    const loaded = loadDescriptionFile(YAML, "toy") as unknown as Record<
      string,
      unknown
    >;
    delete loaded["phrases"];
    expect(built).toStrictEqual(loaded);
  });

  it("writes every kind of slot as its notation parses", () => {
    const [c, n, f] = [name("c"), name("n"), name<"bool">("f")];
    const cases = [
      [say`${c} and ${numeral(n)}`, "{c} and {numeral n}"],
      [ring(), "{ring}"],
      [ring(name("1"), "it"), "{ring 1: it}"],
      [stripes("a", "b"), "{stripes: a | b}"],
      [has(name("2+then"), "x"), "{has 2+then: x}"],
      [when(f, "yes", say`${n}`), "{if f: yes | {n}}"],
      [oneOf(c, "a", "b", "c"), "{or c: a | b | c}"],
      [firstFit("long", "short"), "{fit: long | short}"],
      [plural(n, "mine", "mines"), "{n: mine | mines}"],
      [article(c), "{a c}"],
      [derived(outline(c, "it")), "{derived outline c: it}"],
      [derivedEach(strand(c, "it")), "{derived each strand c: it}"],
      [strike(), "{strike}"],
      [say`${piece(c)} ${spelled(c)} ${either(c)}`, "{piece c} {spelled c} {either c}"],
    ] as const;
    for (const [built, notation] of cases)
      expect(
        clauseOf(built, (t) => (t.node as { name: string }).name),
        notation,
      ).toStrictEqual(parseClause(notation));
  });

  it("refuses a declaration no key names", () => {
    const lost = parameter({ min: 1 });
    expect(() =>
      game({ game: "toy", tiers: [], space: { grid: { w: lost } } } as never),
    ).toThrow("no key");
  });
});
