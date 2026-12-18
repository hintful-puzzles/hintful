import { adj4, at, known, place, range, v, within } from "../../language/builtins.ts";
import { clue, clues, define, game, its, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { count } from "../../language/kinds.ts";
import {
  marked,
  outline,
  plural,
  ring,
  say,
  stripes,
  type Words,
} from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 133 });
const h = parameter({ min: 3, max: 133 });
const countClue = clue({
  at: "cell",
  value: range(0, 4),
  means: all(
    call<"num">("value", its.at).eq(2),
    adj4(its.at)
      .count((d) => call<"num">("value", d).eq(1))
      .eq(its.v),
  ),
});
const needDef = define((c: Cell) =>
  countClue.at(c).minus(adj4(c).count((d) => call<"num">("value", d).eq(1))),
);
const none = name<never>("none");
const open = define((S: Term<SetOf<"cell">>) =>
  S.where((d) => all(not(known(d)), countClue.at(d).eq(none))),
);
const clueGroup = () => from({ k: clues(countClue) }).let(({ k }) => ({ c: at(k) }));

export default game({
  game: "skeleton",
  help: {
    rules: `You have a grid of squares, some of which hold a number. Shade squares so that every number counts the shaded squares sharing a side with it. A numbered square is never shaded.

Every puzzle has exactly one solution, and none needs a guess.`,
    controls: `${controls}

You need not cross anything out to finish: the puzzle is solved as soon as every number counts the shaded squares beside it. A number turns red once the squares beside it can no longer meet it.`,
    hints: `**Hint** explains the next step rather than simply making it. Each step decides one or more squares from the numbers and from the squares you have already marked, so it carries on from wherever you are.

${hintMarks}

A step reads one number at a time where that is enough: a number that already has its shaded squares leaves the rest beside it clear, and one that needs every open square beside it has them all shaded. On Normal boards a step sometimes reads two numbers together, where every open square beside one of them is also beside the other.

If a square you marked is wrong, the hint asks you to fix the highlighted mistakes first.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(countClue) })
            .let(({ k }) => ({ c: at(k) }))
            .where(({ k }) => v(k).eq(clues(countClue).max((j) => v(j)))),
        },
        ({ c }) => ({
          marks: { outline: { number: setOf(c) } },
          says: say`
            ${outline(marked("number"), "a number")} counts the shaded squares
            sharing a side with it
          `,
        }),
      ),
    ],
  },
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { need: needDef, open },
  clues: { count: countClue },
  freedom: { kind: "fill" },
  deal: {
    answer: "one square in three shaded at random",
    count:
      "a number on every clear square, then numbers taken away in a random order while the ladder still finishes the board at the tier",
    tier: "one of the tiers",
  },
  tiers: ["Easy", "Normal"],
  names: {
    count: "one number's count on its own",
    shared: "two overlapping numbers compared",
  },
  techniques: [
    count.both({
      as: "count",
      tier: "Easy",
      group: clueGroup(),
      with: ({ k, c }) => ({
        set: adj4(c),
        need: needDef(c),
        rest: 2,
        fill: 1,
        zero: v(k).eq(0),
        mark: (words: Words) => outline(marked("c"), words),
        marks: { reads: setOf(c).plus(adj4(c)) },
        unit: say`the outlined ${name<never>("value")}`,
        has: say`
          its ${name<never>("value")} ${name<never>("shaded")} ${plural(name<never>("value"), "square", "squares")}
          beside it
        `,
        items: say`
          ${name<never>("shaded")} ${plural(name<never>("n"), "square", "squares")}
        `,
        slots: say`open ${plural(name<never>("n"), "square", "squares")} beside it`,
        restWord: say`must be ${name<never>("unshaded")}`,
        fillWord: say`must be ${name<never>("shaded")}`,
      }),
      says: ({ k, c, n }) => ({ terms: { c, value: v(k), placed: n.lt(v(k)) } }),
    }),
    rule(
      {
        id: "shared",
        tier: "Normal",
        for: from({ k: clues(countClue) })
          .let(({ k }) => ({ c: at(k) }))
          .let(({ c }) => ({ O: open(adj4(c)) }))
          .where(({ O }) => O.size.ge(2))
          .in(({ c }) => ({ b: within(c, 2) }))
          .where(({ c, b }) => all(b.ne(c), countClue.at(b).ne(none)))
          .let(({ b }) => ({ M: open(adj4(b)) }))
          .where(({ O, M }) => all(M.size.gt(0), M.size.lt(O.size), M.subsetOf(O)))
          .let(({ c, b }) => ({ by: needDef(c).minus(needDef(b)) }))
          .let(({ O, M }) => ({ R: O.minus(M) }))
          .where(({ by, R }) => any(by.le(0), by.ge(R.size))),
      },
      ({ c, b, M, by, R }) => ({
        conclude: all(
          by.ge(0),
          by.le(R.size),
          by.eq(0).implies(R.every((d) => place(d, 2))),
          any(
            by.eq(0),
            R.every((d) => place(d, 1)),
          ),
        ),
        says: told(
          {
            c,
            value: countClue.at(c),
            need: needDef(c),
            b,
            bValue: countClue.at(b),
            bNeed: needDef(b),
            by,
          },
          ({ value, need, bValue, bNeed }) => ({
            marks: {
              outline: setOf(c).plus(setOf(b)),
              stripes: M,
              reads: setOf(c).plus(adj4(c)).plus(setOf(b)).plus(adj4(b)),
            },
            wordings: [
              {
                when: all(by.eq(0), needDef(b).eq(1)),
                look: say`
                  ${outline(c, say`the ${value}`)} beside ${ring()} needs ${need}; ${outline(b, say`the other outlined ${bValue}`)}
                  puts it in ${stripes("the striped squares")}
                `,
                move: say`${ring()} must be ${name<never>("unshaded")}`,
              },
              {
                when: by.eq(0),
                look: say`
                  ${outline(c, say`the ${value}`)} beside ${ring()} needs ${need}; ${outline(b, say`the other outlined ${bValue}`)}
                  puts them all in ${stripes("the striped squares")}
                `,
                move: say`${ring()} must be ${name<never>("unshaded")}`,
              },
              {
                when: by.gt(0),
                look: say`
                  ${outline(c, say`the ${value}`)} beside ${ring()} needs ${need}; ${outline(b, say`the other outlined ${bValue}`)}
                  puts ${bNeed} in ${stripes("the striped squares")}
                `,
                move: say`${ring()} must be ${name<never>("shaded")}`,
              },
              {
                look: say`
                  ${outline(c, say`the ${value}`)} beside ${ring()} needs ${need}; ${outline(b, say`the other outlined ${bValue}`)}
                  puts ${bNeed} in ${stripes("the striped squares")}
                `,
                move: say`${ring()} must be ${name<never>("unshaded")}`,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
