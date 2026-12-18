import {
  abs,
  adj4,
  end1,
  end2,
  first,
  known,
  range,
  through,
  x,
  y,
} from "../../language/builtins.ts";
import { define, game, its, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { area, one } from "../../language/kinds.ts";
import { marked, outline, ring, say, stripes } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const largest = define(range(1, 9).count((n) => any(n.le(3), n.le(w), n.le(h))));
const allEdges = name<SetOf<"edge">>("edges");
const alike = define(
  allEdges.where((e) =>
    all(
      known(end1(e)),
      call<"num">("value", end1(e)).eq(call<"num">("value", end2(e))),
    ),
  ),
);
const grown = define((A: Term<SetOf<"cell">>) =>
  from({ a: A })
    .in(({ a }) => ({ z: adj4(a) }))
    .where(({ z }) => z.notIn(A))
    .some(({ a, z }) => call<"num">("value", z).eq(call<"num">("value", a))),
);
const joins = define((c: Cell, d: Num, O: Term<SetOf<"edge">>) =>
  from({ z: adj4(c) })
    .where(({ z }) => call<"num">("value", z).eq(d))
    .in(({ z }) => ({ a: through(z, O) }))
    .set(({ a }) => a),
);
const room = define((d: Num) =>
  allEdges.where((e) =>
    all(
      any(not(known(end1(e))), call<"num">("value", end1(e)).eq(d)),
      any(not(known(end2(e))), call<"num">("value", end2(e)).eq(d)),
    ),
  ),
);
const apart = define((x: Cell, d: Num) =>
  all(not(known(x)), not(adj4(x).some((z) => call<"num">("value", z).eq(d)))),
);
const fresh = define((d: Num) =>
  allEdges.where((e) => all(apart(end1(e), d), apart(end2(e), d))),
);
const holding = define((a: Cell, c: Cell, O: Term<SetOf<"edge">>) =>
  through(a, O)
    .size.plus(abs(x(a).minus(x(c))))
    .plus(abs(y(a).minus(y(c)))),
);
const full = define((c: Cell) =>
  all(known(c), through(c, alike).size.ge(call<"num">("value", c))),
);
const outlineName = name<never>("outline");
const trueName = name<"bool">("true");
const allCells = name<SetOf<"cell">>("cells");
const eName = name<never>("e");
const cName = name<never>("c");
const given = name<never>("given");

export default game({
  game: "filling",
  catalog: {
    name: "Filling",
    aliases: ["Fillomino"],
    description: "Polyomino puzzle",
    objective: "Mark every square with the area of its containing region.",
    collection: "original",
    family: "regions",
    similar: "Fillomino",
  },
  help: {
    rules: `Write a number in every blank square of the grid. When the grid is
full, every orthogonally connected group of identical numbers should
have an area equal to that number: so 1s always appear alone, 2s in
pairs, and so on.`,
    controls: `To place a number, click the mouse in a blank square to select it,
then type the number you want on the keyboard. You can also drag to
select multiple squares, and then type a number to place it in all
of them. To erase numbers, select one or more squares in the same
way and then press Backspace.

To play with a keyboard, use the arrow keys to move the cursor and type a number to write it in the square under the cursor. Press Space to add the square under the cursor to a selection (or take it out again), or press Enter and then move the cursor to select every square it passes over; typing a number then fills the whole selection. Escape clears the selection.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons from the numbers given and the numbers you have written, so it carries on from wherever you are, as long as none of them is wrong; if one is, it asks you to fix the highlighted mistakes first.

${hintMarks}

A few ideas are worth learning by name:

* **A region that must grow.** When a region of 6 has fewer than six squares and only one empty square beside it, or every way it could reach six passes through the same squares, those squares must be 6 too.
* **An exact fit.** When the empty space a region can reach holds exactly as many squares as it is missing, it fills them all.
* **A lonely square.** A square that no neighboring region can grow to include can only be a 1.
* **Nothing else fits.** When every other number in a square would break the rule, by touching an equal number or by leaving some region short of its size, the one that is left must go there.

On an Unreasonable board there comes a point where none of these settles
another square, and the hint says that nothing further follows by deduction
instead of choosing for you. On a small board that can be the very first
thing it says. Save your position and try a number in a square that has few
it could take, beside a region that still has to grow: if it is wrong, a
region nearby is soon too big or shut in too small. The hint carries on from
whatever you enter.`,
    parameters: {
      after:
        "Filling a board with regions that obey the rule succeeds less often as the grid grows, so a board much past 300 squares can take a minute or two to appear, or none is found.",
    },
    callouts: [
      rule(
        {
          for: from({})
            .let(() => ({
              O: allEdges.where((e) =>
                call<"num">("value", end1(e)).eq(call<"num">("value", end2(e))),
              ),
            }))
            .in(() => ({ c: allCells }))
            .where(({ c }) => call<"num">("value", c).gt(1)),
        },
        ({ O, c }) => ({
          marks: { stripes: { region: through(c, O) } },
          says: say`
            ${stripes(marked("region"), "a group of equal numbers")} has as many
            squares as its number
          `,
        }),
      ),
    ],
  },
  produces: "regions",
  sizes: { w, h },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "cell", domain: range(1, largest) } },
  given: ["value"],
  define: { largest, alike, grown, joins, room, apart, fresh, holding, full },
  shape: [
    from({})
      .let(() => ({
        O: allEdges.where((e) =>
          call<"num">("value", end1(e)).eq(call<"num">("value", end2(e))),
        ),
      }))
      .in(() => ({ c: allCells }))
      .every(({ O, c }) => through(c, O).size.eq(call<"num">("value", c))),
  ],
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    select: "any",
    walls: any(
      all(
        known(end1(eName)),
        known(end2(eName)),
        call<"num">("value", end1(eName)).ne(call<"num">("value", end2(eName))),
      ),
      all(full(end1(eName)), end2(eName).notIn(through(end1(eName), alike))),
      all(full(end2(eName)), end1(eName).notIn(through(end2(eName), alike))),
    ),
    finished: all(
      known(cName),
      through(cName, alike).size.eq(call<"num">("value", cName)),
    ),
    boards: ["7x9", "9x13", "13x17"],
    default: "9x13",
    bounds: { tiers: { Unreasonable: { none: ["1x1", "1x3", "1x4"] } } },
    hintMarks: {
      ring: "the squares the step fills.",
      outline: "the numbers the step reasons from.",
      stripes: "the region the step is about.",
    },
  },
  deal: {
    answer: "the grid divided at random into regions, no two side by side of one size",
    given: "every square's number, then each hidden while the board still finishes",
    tier: "one of the tiers",
    sample: { areas: true },
    hide: {
      given: {
        together: through(
          its.at,
          allEdges.where((e) =>
            call<"num">("clue", given, end1(e)).eq(call<"num">("clue", given, end2(e))),
          ),
        ),
      },
    },
  },
  id: [{ digits: "given" }],
  tiers: ["Easy", "Unreasonable"],
  names: {
    mustGrow: "a region that must grow",
    onlyWay: "a region with one way to grow",
    tooBig: "a region that would grow too big",
    noRoom: "a region with no room to grow",
    tooFar: "a region too far away",
    onlyNumber: "the only number left in a square",
  },
  techniques: [
    area.must({ as: "mustGrow", tier: "Easy", with: () => ({}) }),
    area.grow({ as: "onlyWay", tier: "Easy", with: () => ({}) }),
    area.over({ as: "tooBig", tier: "Easy", with: () => ({}) }),
    area.short({ as: "noRoom", tier: "Easy", with: () => ({}) }),
    area.far({ as: "tooFar", tier: "Easy", with: () => ({}) }),
    one.cell({
      as: "onlyNumber",
      tier: "Easy",
      with: () => ({}),
      says: ({ c, U }) =>
        told({ n: first(U) }, ({ n }) => ({
          marks: { outline: adj4(c).where((z) => known(z)) },
          arms: {
            lonely: {
              when: all(
                first(U).eq(1),
                adj4(c).every((z) => known(z)),
              ),
              move: say`it can only be a 1`,
              wordings: [
                {
                  when: outlineName.size.gt(0),
                  look: say`
                    The region of ${outline("each outlined neighbor")} can't grow to
                    include ${ring()}
                  `,
                },
                { look: say`No neighboring region can grow to include ${ring()}` },
              ],
            },
            bitmap: {
              when: trueName,
              move: say`it must be ${n}`,
              wordings: [
                {
                  when: outlineName.size.gt(0),
                  look: say`
                    Every other number in ${ring()} would match ${outline("an outlined neighbor")}
                    or leave a region short of its size
                  `,
                },
                {
                  look: say`
                    Every other number in ${ring()} would touch an equal number or leave
                    a region short of its size
                  `,
                },
              ],
            },
          },
        })),
    }),
  ],
});
