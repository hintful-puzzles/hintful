import {
  adj4,
  at as atOf,
  edge,
  end1,
  end2,
  first,
  index,
  nth,
  range,
  ray,
  strike,
  through,
  v,
  x as xOf,
  y as yOf,
} from "../../language/builtins.ts";
import {
  clue as clueOf,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  marked,
  outline,
  plural,
  ring,
  say,
  spelled,
  when,
} from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3 });
const h = parameter({ min: 3 });
const maxb = parameter({ min: 1, max: 4 });
const numberClue = clueOf({
  at: "cell",
  value: range(1, num(4).times(maxb)),
  means: adj4(its.at)
    .map((y) => edge(its.at, y))
    .sum((e) => call<"num">("value", e).minus(1))
    .eq(its.v),
});
const none = name<never>("none");
const island = define((c: Cell) => numberClue.at(c).ne(none));
const drawn = define((e: Term<"edge">) =>
  first(call<SetOf<"num">>("cand", e)).minus(1),
);
const limit = define((e: Term<"edge">) =>
  call<SetOf<"num">>("cand", e)
    .max((d) => d)
    .minus(1),
);
const far = define((c: Cell, y: Cell) =>
  first(ray(c, y).where((x) => all(island(x), not(island(y))))),
);
const mid = define((c: Cell, y: Cell) =>
  ray(c, y).where((x) => index(x, ray(c, y)).lt(index(far(c, y), ray(c, y)))),
);
const run = define((c: Cell, y: Cell) =>
  setOf(edge(c, y)).plus(
    mid(c, y).map((m) => edge(m, nth(ray(c, y), index(m, ray(c, y)).plus(1)))),
  ),
);
const end = define((c: Cell, y: Cell) =>
  edge(
    far(c, y),
    adj4(far(c, y)).the((x) => any(x.eq(c), x.in(mid(c, y)))),
  ),
);
const hasDef = define((c: Cell, y: Cell) =>
  setOf(edge(c, y), end(c, y)).max((e) => drawn(e)),
);
const allows = define((c: Cell, y: Cell) =>
  setOf(edge(c, y), end(c, y)).min((e) => limit(e)),
);
const bridges = define((c: Cell) =>
  from({ y: adj4(c) })
    .where(({ y }) => far(c, y).ne(none))
    .sum(({ y }) => hasDef(c, y)),
);
const need = define((c: Cell) => numberClue.at(c).minus(bridges(c)));
const crossed = define((c: Cell, y: Cell) =>
  from({ m: mid(c, y) })
    .in(({ m }) => ({ p: adj4(m) }))
    .where(({ m, p }) =>
      xOf(p)
        .eq(xOf(m))
        .ne(xOf(y).eq(xOf(c))),
    )
    .some(({ m, p }) => drawn(edge(m, p)).gt(0)),
);
const open = define((c: Cell, y: Cell) =>
  all(need(c).gt(0), need(far(c, y)).gt(0), not(crossed(c, y))),
);
const cap = define((c: Cell, y: Cell) =>
  from({ k: range(0, maxb) })
    .where(({ k }) =>
      any(
        k.eq(0),
        all(
          hasDef(c, y).plus(k).le(allows(c, y)),
          hasDef(c, y).plus(k).le(numberClue.at(c)),
          hasDef(c, y)
            .plus(k)
            .le(numberClue.at(far(c, y))),
        ),
      ),
    )
    .max(({ k }) => k),
);
const more = define((c: Cell, y: Cell) =>
  from({ z: setOf(c) })
    .where(() => open(c, y))
    .sum(() => cap(c, y)),
);
const mostDef = define((c: Cell, y: Cell) => hasDef(c, y).plus(more(c, y)));
const room = define((c: Cell, y: Cell) =>
  from({ k: range(0, more(c, y)) })
    .where(({ k }) => k.le(need(c)))
    .max(({ k }) => k),
);
const allEdges = name<SetOf<"edge">>("edges");
const group = define((c: Cell, H: Term<SetOf<"edge">>) =>
  through(
    c,
    allEdges.where((e) => any(drawn(e).gt(0), e.in(H))),
  ),
);
const closed = define((G: Term<SetOf<"cell">>) =>
  from({ x: G })
    .where(({ x }) => island(x))
    .in(({ x }) => ({ z: adj4(x) }))
    .where(({ x, z }) => all(far(x, z).ne(none), hasDef(x, z).gt(0)))
    .every(({ x, z }) => far(x, z).in(G)),
);
const allCells = name<SetOf<"cell">>("cells");
const islands = define(allCells.count((x) => island(x)));
const isles = define((G: Term<SetOf<"cell">>) => G.where((x) => island(x)));
const linksDef = define((G: Term<SetOf<"cell">>) =>
  from({ c: G })
    .where(({ c }) => island(c))
    .in(({ c }) => ({ y: adj4(c) }))
    .where(({ c, y }) => all(far(c, y).ne(none), far(c, y).in(G), hasDef(c, y).gt(0)))
    .set(({ c, y }) => edge(c, y)),
);
const hasAt = define((c: Cell, y: Cell, H: Term<SetOf<"edge">>, j: Num) =>
  hasDef(c, y).plus(
    from({ z: setOf(edge(c, y)) })
      .where(({ z }) => z.in(H))
      .sum(() => j.minus(hasDef(c, y))),
  ),
);
const needAt = define((c: Cell, H: Term<SetOf<"edge">>, j: Num) =>
  numberClue.at(c).minus(
    from({ y: adj4(c) })
      .where(({ y }) => far(c, y).ne(none))
      .sum(({ y }) => hasAt(c, y, H, j)),
  ),
);
const crossedAt = define((c: Cell, y: Cell, H: Term<SetOf<"edge">>) =>
  from({ m: mid(c, y) })
    .in(({ m }) => ({ p: adj4(m) }))
    .where(({ m, p }) =>
      xOf(p)
        .eq(xOf(m))
        .ne(xOf(y).eq(xOf(c))),
    )
    .some(({ m, p }) => any(drawn(edge(m, p)).gt(0), edge(m, p).in(H))),
);
const availAt = define((c: Cell, y: Cell, H: Term<SetOf<"edge">>, j: Num) =>
  from({ k: range(0, maxb) })
    .where(({ k }) =>
      any(
        k.eq(0),
        all(
          not(crossedAt(c, y, H)),
          k.le(needAt(far(c, y), H, j)),
          hasAt(c, y, H, j).plus(k).le(allows(c, y)),
        ),
      ),
    )
    .max(({ k }) => k),
);
const starvedAt = define((c: Cell, H: Term<SetOf<"edge">>, j: Num) =>
  any(
    needAt(c, H, j).lt(0),
    from({ y: adj4(c) })
      .where(({ y }) => far(c, y).ne(none))
      .sum(({ y }) => availAt(c, y, H, j))
      .lt(needAt(c, H, j)),
  ),
);
const near = define((c: Cell, y: Cell) =>
  setOf(c)
    .plus(
      from({ x: setOf(c, far(c, y)) })
        .in(({ x }) => ({ z: adj4(x) }))
        .where(({ x, z }) => far(x, z).ne(none))
        .set(({ x, z }) => far(x, z)),
    )
    .plus(
      from({ m: mid(c, y) })
        .in(({ m }) => ({ p: adj4(m) }))
        .where(({ m, p }) =>
          all(
            xOf(p)
              .eq(xOf(m))
              .ne(xOf(y).eq(xOf(c))),
            far(m, p).ne(none),
          ),
        )
        .set(({ m, p }) => far(m, p)),
    ),
);
const starved = define((c: Cell, y: Cell, H: Term<SetOf<"edge">>, j: Num) =>
  first(near(c, y).where((x) => starvedAt(x, H, j))),
);
const breaksAt = define(
  (c: Cell, y: Cell, G: Term<SetOf<"cell">>, H: Term<SetOf<"edge">>, j: Num, N: Num) =>
    any(
      near(c, y).some((x) => starvedAt(x, H, j)),
      all(
        closed(G),
        from({ x: G })
          .where(({ x }) => island(x))
          .every(({ x }) => needAt(x, H, j).eq(0)),
        G.count((x) => island(x)).lt(N),
      ),
    ),
);
const trueName = name<"bool">("true");
const expansion = name<"num">("expansion");

export default game({
  game: "bridges",
  catalog: {
    name: "Bridges",
    aliases: ["Hashiwokakero", "Hashi"],
    description: "Bridge-placing puzzle",
    objective: "Connect all the islands with a network of bridges.",
    collection: "original",
    family: "lines",
    similar: "Hashiwokakero (橋をかけろ)",
  },
  help: {
    rules: `Draw horizontal or vertical bridges to link up all the islands.
Bridges may be single or double, and may not cross. All islands must
end up connected, and the number on each island is how many bridges
end there, a double bridge counting as two. Loops of bridges are
allowed.

A board's name says when a setting changes these rules: how many bridges
may join two islands (**Max. bridges per direction**), or:

{{modifiers}}`,
    controls: `Click on an island and drag left, right, up or down to draw a bridge
to the next island in that direction. Do the same again to create a
double bridge (or more, where the board allows them), and once more
past the limit to remove the bridge if you change your mind. While you
drag, the line between the two islands shows in green what letting go
would leave there, so a drag that is about to remove a bridge shows the
line empty; drag back onto the island you started from to leave things as
they were. Click on an island without dragging to mark the island as
completed once you think you have placed all its bridges.

Drag with the right mouse button instead (or, on a touch screen, hold your
finger still on the island for a moment before dragging) to write down how
many bridges a line may carry at most. The first such drag marks the line
**≤1**: at most one bridge may run there, so dragging a bridge along it
again removes it rather than doubling it. The next drag lowers that to none,
drawn as a pair of small crosses, and the one after clears the mark. On a
board that allows more than two bridges, the first drag marks the most less
one, and each drag after lowers it by one more. A line that already carries
bridges can be limited down to the number it has, but no further.

To play with a keyboard, the arrow keys move the cursor to the nearest island in that direction, and typing an island's number jumps to the nearest island showing it (A to F for 10 to 15, and 0 for 16). Press Enter on an island and then an arrow key to draw a bridge that way; press Space to mark the island completed. Holding Control while pressing an arrow draws a bridge from the island under the cursor in one go, and holding Shift writes the at-most mark instead, just as the right mouse button does. Press G to show or hide where a bridge could still go, as the **Show possible bridge locations** preference does.`,
    hints: `**Hint** explains the next step rather than simply making it. Each step decides
what may run along a line, and names the island it reasons about by its number.

${hintMarks}

A ≤1 goes where two bridges would cut a group of islands off from the rest, or
leave an island short of its count.

Every hint is a deduction you could have made from what is on the board, so it
never guesses. It is refused while a bridge you have drawn contradicts the
solution; the offending bridges light up instead, exactly as they do for
**Check & save**. An island marked completed before it really is counts as a
mistake too, because the mark locks bridges the island still needs: the island
lights up, and taking the mark off clears it.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(numberClue) })
            .let(({ k }) => ({ c: atOf(k) }))
            .where(({ k }) => v(k).eq(clues(numberClue).max((j) => v(j)))),
        },
        ({ c }) => ({
          marks: { outline: { island: setOf(c) } },
          says: say`
            the number on ${outline(marked("island"), "an island")} counts its
            bridges, a double bridge as two
          `,
        }),
      ),
    ],
  },
  produces: "lines",
  sizes: { w, h, maxb },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, maxb.plus(1)) } },
  marks: {
    cand: {
      sort: "edge",
      notation: "set of range(1, maxb + 1)",
      of: call<"num">("value", its.at),
    },
  },
  define: {
    island,
    drawn,
    limit,
    far,
    mid,
    run,
    end,
    has: hasDef,
    allows,
    bridges,
    need,
    crossed,
    open,
    cap,
    more,
    most: mostDef,
    room,
    group,
    closed,
    islands,
    isles,
    links: linksDef,
    hasAt,
    needAt,
    crossedAt,
    availAt,
    starvedAt,
    near,
    starved,
    breaksAt,
  },
  rules: {
    uncrossed: from({ c: allCells })
      .where(({ c }) => not(island(c)))
      .in(({ c }) => ({ a: adj4(c) }))
      .in(({ c }) => ({ b: adj4(c) }))
      .where(({ c, a, b }) => all(xOf(a).eq(xOf(c)), yOf(b).eq(yOf(c))))
      .every(({ c, a, b }) =>
        any(
          call<"num">("value", edge(c, a)).eq(1),
          call<"num">("value", edge(c, b)).eq(1),
        ),
      ),
    joined: from({})
      .let(() => ({ L: allEdges.where((e) => call<"num">("value", e).gt(1)) }))
      .in(() => ({ a: allCells }))
      .where(({ a }) => island(a))
      .in(() => ({ b: allCells }))
      .where(({ b }) => island(b))
      .every(({ L, a, b }) => b.in(through(a, L))),
  },
  shape: [
    from({ e: allEdges })
      .where(({ e }) => all(island(end1(e)), island(end2(e))))
      .every(({ e }) => call<"num">("value", e).eq(1)),
    from({ c: allCells })
      .where(({ c }) => not(island(c)))
      .in(({ c }) => ({ a: adj4(c) }))
      .every(({ c, a }) =>
        any(
          call<"num">("value", edge(c, a)).eq(1),
          from({ b: adj4(c) })
            .where(({ b }) =>
              all(
                xOf(a)
                  .plus(xOf(b))
                  .eq(num(2).times(xOf(c))),
                yOf(a)
                  .plus(yOf(b))
                  .eq(num(2).times(yOf(c))),
              ),
            )
            .some(({ b }) =>
              call<"num">("value", edge(c, b)).eq(call<"num">("value", edge(c, a))),
            ),
        ),
      ),
  ],
  clues: { number: numberClue },
  freedom: { kind: "fill" },
  play: {
    blank: 1,
    spans: {
      clue: "number",
      satisfied: {
        kw: "auto-mark-complete",
        name: "Highlight islands once their bridge count is met",
      },
      possible: { kw: "show-hints", name: "Show possible bridge locations" },
    },
    done: { number: "island" },
    boards: ["7x7", "10x10", "13x17"],
    default: "7x7",
    variants: [{ board: "10x10", with: ["no loops"], tier: "Normal" }],
    hintMarks: {
      ring: "what the step decides along a line, in the hint color. Bridges drawn in the hint color are the ones to add; a line that already carries a bridge keeps it in the board's own ink, so you can see how many the hint is asking you to add. A pair of small crosses means no bridge may ever run there, and a ≤1 means at most one may: the same marks you draw yourself with the right mouse button, and later hints count on them being there. The sentence calls the line they lie on “the ringed line”.",
      outline:
        "what the step reasons from. The island the sentence is about (“this 5”), the islands it counts and the bridges between them are outlined, each in the color of the words that name them: when a hint says “these 2 islands” or “the outlined group”, these are the ones it means.",
    },
  },
  settings: {
    islands: {
      kind: "number",
      letter: "i",
      kw: "percentage-of-island-squares",
      name: "%age of island squares",
      doc: "Roughly what share of the grid's squares are islands. There are always at least three, and the generator may stop short of the target when it runs out of room. A board of three islands has only Easy puzzles, and one of four has none at Tricky.",
      min: 1,
      max: 30,
      default: 30,
      words: "{n}% islands",
    },
    expansion: {
      kind: "number",
      letter: "e",
      kw: "expansion-factor",
      name: "Expansion factor (%age)",
      doc: "How often a new island is placed as far away as it can go, rather than at a random distance, when the generator grows the puzzle; higher values give longer bridges. With loops allowed, it is also how often a bridge joins an island that is already there, which is what makes loops.",
      min: 0,
      max: 100,
      default: 10,
      words: "{n}% expansion",
    },
    maxb: {
      kind: "number",
      gives: "size",
      letter: "m",
      kw: "max-bridges-per-direction",
      name: "Max. bridges per direction",
      doc: "The most bridges that may join two islands.",
      min: 1,
      max: 4,
      default: 2,
      unsaid: "default",
      words: "max {n} bridge{s}",
    },
    "no loops": {
      kind: "flag",
      gives: "variation",
      letter: "L",
      kw: "no-loops",
      name: "No loops",
      words: "no loops",
      rule: "the bridges may not form a closed loop.",
    },
  },
  deal: {
    answer:
      "islands grown from one at random, each joined to the last by up to the most bridges a line may carry, until the board holds its share of islands; dealt where the ladder finishes it at the tier and not at the one below",
    number: "each island's bridges in the answer",
    tier: "one of the tiers",
    sample: {
      spans: {
        number: "number",
        islands: "islands",
        expansion: "expansion",
        unlooped: "no loops",
      },
      rest: 1,
    },
    unreached: [
      {
        tiers: ["Normal", "Tricky"],
        when: islands.times(w).times(h).lt(400),
        of: "puzzle of 3 islands",
      },
      {
        tiers: ["Tricky"],
        when: all(islands.times(w).times(h).ge(400), islands.times(w).times(h).lt(500)),
        of: "puzzle of 4 islands",
      },
      {
        tiers: ["Tricky"],
        when: all(
          islands.times(w).times(h).ge(500),
          islands.times(w).times(h).lt(600),
          maxb.eq(2),
        ),
        with: "no loops",
        of: "puzzle of 5 islands with two bridges a line and no loops",
      },
      {
        tiers: ["Tricky"],
        when: all(
          islands.times(w).times(h).ge(500),
          islands.times(w).times(h).lt(600),
          maxb.eq(2),
          expansion.eq(0),
        ),
        without: "no loops",
        of: "puzzle of 5 islands with two bridges a line and no loops",
      },
      {
        tiers: ["Normal"],
        when: all(
          maxb.eq(1),
          islands.times(w).times(h).ge(400),
          islands.times(w).times(h).lt(500),
        ),
        of: "puzzle of 4 islands with one bridge a line",
      },
      {
        tiers: ["Normal"],
        when: all(
          maxb.eq(1),
          islands.times(w).times(h).ge(500),
          islands.times(w).times(h).lt(600),
        ),
        of: "puzzle of 5 islands with one bridge a line",
      },
      {
        tiers: ["Normal"],
        when: all(maxb.eq(1), expansion.eq(100)),
        without: "no loops",
        of: "puzzle with one bridge a line, loops and 100% expansion",
      },
    ],
  },
  id: [
    {
      digits: "number",
      codes: {
        A: "number 10",
        B: "number 11",
        C: "number 12",
        D: "number 13",
        E: "number 14",
        F: "number 15",
        G: "number 16",
      },
    },
  ],
  tierLetters: "012",
  tiers: ["Easy", "Normal", "Tricky"],
  names: {
    exactSpace: "an island with no room to spare",
    everyNeighbor: "an island needing every neighbor",
    needsThisWay: "an island its other lines can't satisfy",
    sealing: "a bridge that would cut a group off",
    loop: "avoiding a loop",
    tooMany: "too many bridges for one line",
    mustReachOut: "an island that must reach out",
  },
  techniques: [
    rule(
      {
        id: "exactSpace",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => island(c))
          .let(({ c }) => ({ n: need(c) }))
          .where(({ n }) => n.ne(0))
          .let(({ c }) => ({
            R: from({ y: adj4(c) })
              .where(({ y }) => far(c, y).ne(none))
              .sum(({ y }) => room(c, y)),
          }))
          .where(({ n, R }) => any(n.lt(0), R.le(n))),
      },
      ({ c, n, R }) => ({
        conclude: all(
          n.ge(0),
          R.eq(n),
          from({ y: adj4(c) })
            .where(({ y }) => far(c, y).ne(none))
            .let(({ y }) => ({ t: hasDef(c, y).plus(room(c, y)) }))
            .in(({ y }) => ({ e: run(c, y) }))
            .in(({ e }) => ({ d: call<SetOf<"num">>("cand", e) }))
            .where(({ t, d }) => d.le(t))
            .every(({ e, d }) => strike(e, d)),
        ),
        says: told(
          { at: c, clue: numberClue.at(c), missing: n },
          ({ at, clue, missing }) => ({
            marks: { reads: setOf(c) },
            wordings: [
              {
                when: missing.eq(1),
                look: say`
                  ${outline(at, say`this ${clue}`)} still needs one more bridge and has
                  room for exactly one
                `,
                move: say`it must be drawn on ${ring("the ringed line")}`,
              },
              {
                look: say`
                  ${outline(at, say`this ${clue}`)} still needs ${missing} more bridges
                  and has room for exactly ${missing}
                `,
                move: say`${ring("the ringed bridges")} must all be drawn`,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "everyNeighbor",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => all(island(c), need(c).gt(0)))
          .let(({ c }) => ({
            A: adj4(c).where((y) => all(far(c, y).ne(none), mostDef(c, y).gt(0))),
          }))
          .where(({ c, A }) => numberClue.at(c).gt(A.size.minus(1).times(maxb))),
      },
      ({ c, A }) => ({
        conclude: from({ y: A })
          .where(({ y }) => hasDef(c, y).eq(0))
          .in(({ y }) => ({ e: run(c, y) }))
          .every(({ e }) => strike(e, 1)),
        says: told(
          { at: c, clue: numberClue.at(c), neighbors: A.size, others: A.size.minus(1) },
          ({ at, clue, neighbors, others }) => ({
            marks: { reads: setOf(c), outline: A.map((y) => far(c, y)) },
            wordings: [
              {
                when: neighbors.eq(1),
                look: say`
                  ${outline(at, say`this ${clue}`)} has just ${outline("one outlined neighbor")}
                  left to reach
                `,
                move: say`${ring("the ringed line")} must take at least one bridge`,
              },
              {
                when: neighbors.eq(2),
                look: say`
                  ${outline(at, say`this ${clue}`)} needs more bridges than ${outline("either outlined neighbor")}
                  could carry alone
                `,
                move: say`${ring("each ringed line")} must take at least one`,
              },
              {
                look: say`
                  ${outline(at, say`this ${clue}`)} needs more bridges than any ${others}
                  of ${outline(say`its ${neighbors} neighbors`)} could carry
                `,
                move: say`${ring("each ringed line")} must take one`,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "needsThisWay",
        tier: "Normal",
        for: from({ c: allCells })
          .where(({ c }) => all(island(c), need(c).gt(0)))
          .let(({ c }) => ({
            V: from({ y: adj4(c) })
              .where(({ y }) => far(c, y).ne(none))
              .sum(({ y }) => mostDef(c, y)),
          }))
          .in(({ c }) => ({ y: adj4(c) }))
          .where(({ c, V, y }) =>
            all(
              far(c, y).ne(none),
              hasDef(c, y).eq(0),
              more(c, y).gt(0),
              V.minus(more(c, y)).lt(numberClue.at(c)),
            ),
          ),
      },
      ({ c, V, y }) => ({
        conclude: run(c, y).every((e) => strike(e, 1)),
        says: told(
          { at: c, clue: numberClue.at(c), elsewhere: V.minus(more(c, y)) },
          ({ at, clue, elsewhere }) => ({
            marks: {
              reads: setOf(c),
              outline: from({ z: adj4(c) })
                .where(({ z }) =>
                  all(
                    far(c, z).ne(none),
                    z.ne(y),
                    any(mostDef(c, z).gt(0), V.eq(more(c, y))),
                  ),
                )
                .set(({ z }) => far(c, z)),
            },
            wordings: [
              {
                when: elsewhere.eq(0),
                look: say`
                  ${outline(at, say`this ${clue}'s`)} ${outline("other neighbors")} can
                  take no bridges at all
                `,
                move: say`every bridge it needs must run along ${ring("the ringed line")}`,
              },
              {
                look: say`
                  ${outline(at, say`this ${clue}`)} can take at most ${plural(elsewhere, "1 bridge", say`${elsewhere} bridges`)}
                  from ${outline("its other neighbors")}
                `,
                move: say`one must run along ${ring("the ringed line")}`,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "sealing",
        tier: "Normal",
        for: from({})
          .let(() => ({ N: islands }))
          .in(() => ({ c: allCells }))
          .where(({ c }) => all(island(c), need(c).eq(1)))
          .in(({ c }) => ({ y: adj4(c) }))
          .let(({ c, y }) => ({ f: far(c, y) }))
          .where(({ c, y, f }) =>
            all(f.ne(none), need(f).eq(1), hasDef(c, y).eq(0), more(c, y).gt(0)),
          )
          .let(({ c, y }) => ({ G: group(c, run(c, y)) }))
          .where(({ N, c, f, G }) =>
            all(
              closed(G),
              from({ x: G })
                .where(({ x }) => all(island(x), x.ne(c), x.ne(f)))
                .every(({ x }) => need(x).eq(0)),
              G.count((x) => island(x)).lt(N),
            ),
          ),
      },
      ({ c, y, G }) => ({
        conclude: from({ e: run(c, y) })
          .in(({ e }) => ({ d: call<SetOf<"num">>("cand", e) }))
          .where(({ d }) => d.gt(1))
          .every(({ e, d }) => strike(e, d)),
        says: told({ at: c, size: isles(G).size, joins: linksDef(G) }, ({ size }) => ({
          marks: { reads: setOf(c), outline: isles(G) },
          look: say`
            a bridge on ${ring("the ringed line")} would shut ${outline(say`these ${size} islands`)}
            off as a finished group
          `,
          move: say`the line must be blocked`,
        })),
      }),
    ),
    rule(
      {
        id: "tooMany",
        tier: "Tricky",
        for: from({})
          .let(() => ({ N: islands }))
          .in(() => ({ c: allCells }))
          .where(({ c }) => all(island(c), need(c).gt(0)))
          .in(({ c }) => ({ y: adj4(c) }))
          .where(({ c, y }) => far(c, y).ne(none))
          .let(({ c, y }) => ({ r: room(c, y) }))
          .where(({ r }) => r.gt(0))
          .let(({ c, y }) => ({ H: run(c, y) }))
          .let(({ c, H }) => ({ G: group(c, H) }))
          .let(({ c, y }) => ({ t: hasDef(c, y) }))
          .let(({ N, c, y, r, H, G, t }) => ({
            k: from({ j: range(t.plus(1), t.plus(r)) })
              .where(({ j }) => breaksAt(c, y, G, H, j, N))
              .min(({ j }) => j),
          }))
          .where(({ k }) => k.gt(0)),
      },
      ({ N, c, y, H, G, k }) => ({
        conclude: from({ e: H })
          .in(({ e }) => ({ d: call<SetOf<"num">>("cand", e) }))
          .where(({ d }) => d.gt(k))
          .every(({ e, d }) => strike(e, d)),
        says: told(
          {
            at: c,
            clue: numberClue.at(c),
            over: k,
            most: k.minus(1),
            blocked: k.eq(1),
          },
          ({ at, clue, over, most, blocked }) => ({
            marks: { reads: setOf(c) },
            arms: {
              sealed: {
                when: all(
                  closed(G),
                  from({ x: G })
                    .where(({ x }) => island(x))
                    .every(({ x }) => needAt(x, H, k).eq(0)),
                  G.count((x) => island(x)).lt(N),
                ),
                terms: { size: isles(G).size, joins: linksDef(G) },
                marks: { outline: isles(G) },
                look: say`
                  ${plural(over, "a bridge", say`${spelled(over)} bridges`)} on ${ring("the ringed line")}
                  would shut ${outline(say`these ${name<never>("size")} islands`)} off
                  as a finished group
                `,
                move: when(
                  blocked,
                  "the line must be blocked",
                  say`the line can take at most ${spelled(most)}`,
                ),
              },
              starved: {
                when: trueName,
                terms: { self: starved(c, y, H, k).eq(c) },
                marks: { outline: setOf(starved(c, y, H, k)) },
                look: say`
                  ${plural(over, "a bridge", say`${spelled(over)} bridges`)} on ${ring("the ringed line")}
                  would leave ${when(
                    name<never>("self"),
                    outline(at, say`this ${clue} itself`),
                    outline("the outlined island"),
                  )} short of its count
                `,
                move: when(
                  blocked,
                  "the line must be blocked",
                  say`the line can take at most ${spelled(most)}`,
                ),
              },
            },
          }),
        ),
      }),
    ),
    rule(
      {
        id: "mustReachOut",
        tier: "Tricky",
        for: from({})
          .let(() => ({ N: islands }))
          .in(() => ({ c: allCells }))
          .where(({ c }) => all(island(c), need(c).gt(0)))
          .in(({ c }) => ({ y: adj4(c) }))
          .where(({ c, y }) =>
            all(
              far(c, y).ne(none),
              hasDef(c, y).eq(0),
              room(c, y).gt(0),
              from({ z: adj4(c) })
                .where(({ z }) => all(z.ne(y), far(c, z).ne(none)))
                .sum(({ z }) => room(c, z))
                .eq(need(c)),
            ),
          )
          .let(({ c, y }) => ({
            F: from({ z: adj4(c) })
              .where(({ z }) => all(z.ne(y), far(c, z).ne(none), room(c, z).gt(0)))
              .in(({ z }) => ({ e: run(c, z) }))
              .set(({ e }) => e),
          }))
          .let(({ c, F }) => ({ G: group(c, F) }))
          .where(({ N, c, y, G }) =>
            all(
              closed(G),
              from({ x: G })
                .where(({ x }) => all(island(x), x.ne(c)))
                .every(({ x }) =>
                  need(x).eq(
                    from({ z: adj4(c) })
                      .where(({ z }) => all(z.ne(y), far(c, z).eq(x)))
                      .sum(({ z }) => room(c, z)),
                  ),
                ),
              G.count((x) => island(x)).lt(N),
            ),
          ),
      },
      ({ c, y, G }) => ({
        conclude: run(c, y).every((e) => strike(e, 1)),
        says: told(
          { at: c, clue: numberClue.at(c), joins: linksDef(G) },
          ({ at, clue }) => ({
            marks: { reads: setOf(c), outline: isles(G).where((x) => x.ne(c)) },
            look: say`
              filling ${outline(at, say`this ${clue}'s`)} other links to the full
              would seal off ${outline("the outlined group")}
            `,
            move: say`${ring("the ringed line")} must take a bridge`,
          }),
        ),
      }),
    ),
  ],
  variations: {
    "no loops": {
      add: {
        rules: {
          acyclic: from({ e: allEdges })
            .where(({ e }) => call<"num">("value", e).gt(1))
            .every(({ e }) =>
              end2(e).notIn(
                through(
                  end1(e),
                  allEdges.where((x) => all(call<"num">("value", x).gt(1), x.ne(e))),
                ),
              ),
            ),
        },
        techniques: [
          rule(
            {
              id: "loop",
              tier: "Normal",
              for: from({})
                .let(() => ({ L: allEdges.where((e) => drawn(e).gt(0)) }))
                .in(() => ({ c: allCells }))
                .where(({ c }) => island(c))
                .in(({ c }) => ({ y: adj4(c) }))
                .let(({ c, y }) => ({ f: far(c, y) }))
                .where(({ L, c, y, f }) =>
                  all(
                    f.ne(none),
                    hasDef(c, y).eq(0),
                    more(c, y).gt(0),
                    f.in(through(c, L)),
                  ),
                ),
            },
            ({ L, c, y }) => ({
              conclude: from({ e: run(c, y) })
                .in(({ e }) => ({ d: call<SetOf<"num">>("cand", e) }))
                .where(({ d }) => d.gt(1))
                .every(({ e, d }) => strike(e, d)),
              says: told({ at: c, links: linksDef(through(c, L)) }, ({ links }) => ({
                marks: { reads: setOf(c), outline: isles(through(c, L)) },
                look: say`
                  ${outline("these islands")} are linked by ${outline(
                    links,
                    "the outlined bridge",
                    "the outlined bridges",
                  )}
                `,
                follows: say`one more would close a loop`,
                move: say`${ring("the ringed line")} must be blocked`,
              })),
            }),
          ),
        ],
      },
    },
  },
});
