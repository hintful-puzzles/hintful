/**
 * The formula language's two readings, held to each other: the code the
 * compiler generates, which the game runs, and the soundness checker's terms,
 * which a technique is proved under. Both are run on the same dealt boards
 * (`concrete-board.ts`).
 *
 * - **A technique**, at positions its own ladder passes through: the bindings
 *   the code fires on, and the facts it makes of each, say the same of the
 *   answer as the checker's premise and conclusion of every binding, given the
 *   marks. A binding the code is silent on must conclude nothing new.
 * - **The rules**, on the answer and on answers changed from it: the code's
 *   answer check agrees with the rules and clues all holding, and each rule it
 *   reports broken is one the checker reads false.
 *
 * Boards of the fill kind only: a planning game states no technique, and the
 * checker reads none of its rules.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { globSync } from "tinyglobby";
import { afterAll, expect, it } from "vitest";
import {
  type Description,
  type DescriptionJson,
  isFormal,
  isLibrary,
  type LibraryJson,
  loadDescription,
  type Technique,
  withVariations,
} from "../../src/describe/description.ts";
import { loadDescriptionFile } from "../../src/describe/load.ts";
import { asDealt, type FillBoard, spaceOf } from "../../src/engine/fill/board.ts";
import { marksOf, solveBoard } from "../../src/engine/fill/solving.ts";
import { CellMarks } from "../../src/engine/solve/cell-marks.ts";
import { BORN_GAMES, type BornGame } from "../../src/engine/testing/born-games.ts";
import { dealt } from "../../src/engine/testing/dealt.ts";
import { gatePresets } from "../../src/engine/testing/hint-games.ts";
import * as latin from "../../src/generated/engine/solve/latin.compiled.ts";
import { say } from "../progress.ts";
import { concreteBoard, type DealtBoard, type Position } from "./concrete-board.ts";
import {
  and,
  type Bx,
  bindings,
  type Ctx,
  cellMeaning,
  cmp,
  domainAt,
  edgeMeaning,
  evaluate,
  type Nx,
  not,
  or,
  truths,
  type V,
} from "./describe-check.ts";
import { asZ3, Z3 } from "./pzl.ts";

/** The boards a game is read on: gate presets of its smallest size, spread
 * over its tiers. */
const BOARDS = 3;
/** The bindings past which a game is read at no further position. */
const ENOUGH = 2500;
/** The positions a board is read at along its own ladder, and those made of
 * its answer: some cells placed and some other values struck, which reaches
 * the techniques the easier ones never leave work for. */
const POSITIONS = 6;
const SCATTERED = 6;
/** The answers changed from the board's one that its rules are read on. */
const CHANGED = 24;

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) =>
  loadDescriptionFile(readFileSync(`${ROOT}${path}`, "utf8"), path);
const LIBRARIES: LibraryJson[] = globSync("src/**/*.description.yaml", { cwd: ROOT })
  .map(read)
  .filter(isLibrary);

/** A compiled technique, on the whole board or on one cell of it. */
type Run = (...args: unknown[]) => number;
interface Compiled {
  run: Run;
  dealt: boolean;
}

/** The code of technique `id`: the module's own, or the Latin library's. */
function codeOf(game: BornGame, id: string): Compiled {
  const own = (game.compiled["techniques"] as Record<string, Compiled>)[id];
  if (own !== undefined) return own;
  const run = (latin as unknown as Record<string, Run>)[id.replace(/^latin\./, "")];
  if (run === undefined) throw new Error(`${game.id}: no code for ${id}`);
  return { run, dealt: false };
}

/** A binder's value as both readings give it: a number, or a set's members. */
const plain = (x: unknown): string =>
  Array.isArray(x)
    ? `{${[...(x as number[])].sort((a, b) => a - b).join()}}`
    : String(x);

/** The checker's value of a binder, in the compiled binding's terms. */
function compiledForm(v: V, like: unknown): string {
  if (v.k === "num") return plain(v.v);
  if (v.k === "elem") return plain(v.alts.find(([, g]) => g === true)?.[0] ?? -1);
  if (v.k === "eset")
    return plain(v.mem.flatMap(([id, g]) => (g === true ? [id] : [])));
  if (v.k !== "vset") return v.k;
  const held = v.mem.flatMap((g, d) => (g === true ? [d] : []));
  // A set of values the code holds as a mask.
  return Array.isArray(like)
    ? plain(held)
    : plain(held.reduce((m, d) => m | (1 << d), 0));
}

/** One position of a board: the compiled code's marks and the checker's board
 * on the same ones. */
class AtPosition {
  readonly ctx: Ctx;
  /** What the marks say of the answer where it is unknown. */
  private readonly assumed: Bx[] = [];

  constructor(dealtBoard: DealtBoard, marks: CellMarks, d: Description) {
    const sp = dealtBoard.sp;
    const held = d.answerSort === "edge" ? sp.edges.length : sp.cells.length;
    const position: Position = {
      grid: marks.grid,
      has: (c, n) => marks.has(c, n),
      held,
      edgeCands: marks.edgeCands,
      marked: marks.marked,
      pairOf: (e, f) => marks.pairOf(e, f),
    };
    const unknown = Array.from({ length: held }, (_, c) => Z3.Int.const(`a${c}`));
    const answer = (c: number): Nx => marks.grid[c] || unknown[c];
    const board = concreteBoard(dealtBoard, held, answer, position);
    this.ctx = { board, d, mode: "technique", concluding: false, supposed: [] };
    for (let c = 0; c < held; c++)
      if (marks.grid[c] === 0)
        this.assumed.push(
          or(
            ...Array.from({ length: dealtBoard.top }, (_, i) =>
              marks.has(c, i + 1) ? cmp("=", answer(c), i + 1) : false,
            ),
          ),
        );
    board.edgeMark?.cand.forEach((cands, e) => {
      const means = edgeMeaning(this.ctx, e);
      this.assumed.push(or(...cands.map((g, n) => and(g, cmp("=", means, n)))));
    });
    marks.marked.forEach((i, c) => {
      if (board.cellMark !== null && i >= 0)
        this.assumed.push(cellMeaning(this.ctx, c, i));
    });
    const relation = board.relation;
    relation?.alike.forEach((row, e) => {
      row.forEach((g, f) => {
        const same = cmp("=", answer(e), answer(f));
        if (e < f && g === true) this.assumed.push(same);
        if (e < f && relation.opposite[e][f] === true) this.assumed.push(not(same));
      });
    });
  }

  /** What one compiled fact says of the answer. */
  private claim(kind: number, at: number, x: number): Bx {
    const ans = this.ctx.board.ans;
    switch (kind) {
      case 0:
        return cmp("!=", ans[at], x);
      case 1:
        return cmp("=", ans[at], x);
      case 2:
        return cmp("!=", edgeMeaning(this.ctx, at), x);
      case 3:
        return cellMeaning(this.ctx, at, x);
      case 4: {
        const same = cmp("=", ans[at], ans[x >> 2]);
        return (x & 3) === 1 ? same : not(same);
      }
      default:
        throw new Error(`fact ${kind}`);
    }
  }

  /**
   * Where `t`'s two readings differ at this position, as a line each; empty
   * where they agree. `fired` holds each firing of its code: the binding and
   * the facts. Returns the bindings compared too.
   */
  async differences(
    t: Technique,
    fired: readonly [Record<string, unknown>, number[]][],
  ): Promise<{ found: string[]; bindings: number }> {
    // A binding is named by what it ranges over: a `let` follows from those,
    // and the code may hold one in a form of its own.
    const names = t.binders
      .filter((b) => b.kind !== "let" && fired.length > 0 && b.name in fired[0][0])
      .map((b) => b.name);
    const keyOf = (b: Record<string, unknown>): string =>
      names.map((n) => `${n}=${plain(b[n])}`).join(" ");
    const facts = new Map<string, Bx[]>();
    for (const [binding, made] of fired) {
      const key = keyOf(binding);
      const claims = facts.get(key) ?? [];
      for (let i = 0; i < made.length; i += 3)
        claims.push(this.claim(made[i], made[i + 1], made[i + 2]));
      facts.set(key, claims);
    }
    const concluded = new Map<string, Bx[]>();
    const found: string[] = [];
    let count = 0;
    bindings(t.binders, 0, new Map(), true, this.ctx, (env, g) => {
      const premise = t.premise === null ? true : evaluate(t.premise, env, this.ctx);
      const holds =
        premise === true ? true : premise.k === "bool" ? premise.v : "not a truth";
      const fires = and(g, holds as Bx);
      if (fires === false) return;
      const key = names
        .map((n) => `${n}=${compiledForm(env.get(n) as V, fired[0][0][n])}`)
        .join(" ");
      if (fires !== true) {
        found.push(`${key}: the premise does not fold to a truth`);
        return;
      }
      count++;
      const c = evaluate(t.conclude, env, { ...this.ctx, concluding: true });
      if (c.k !== "bool") throw new TypeError("a conclusion is a truth");
      concluded.set(key, [...(concluded.get(key) ?? []), c.v]);
    });
    for (const key of facts.keys())
      if (names.length > 0 && !concluded.has(key))
        found.push(`${key}: the code fires and the checker's premise does not hold`);
    const differ: [string, Bx][] = [];
    for (const [key, cs] of concluded) {
      const said = and(...cs);
      // With no firing at all, names are empty and every binding shares a key.
      const made = and(...(facts.get(key) ?? []));
      const xor = not(or(and(said, made), and(not(said), not(made))));
      if (xor !== false) differ.push([key, xor]);
    }
    if (differ.length > 0) {
      const solver = new Z3.Solver();
      for (const a of this.assumed) solver.add(asZ3(a));
      solver.add(asZ3(or(...differ.map(([, x]) => x))));
      const r = await solver.check();
      if (r !== "unsat") {
        const model = r === "sat" ? solver.model() : null;
        const at = differ.find(
          ([, x]) => model === null || Z3.isTrue(model.eval(asZ3(x), true)),
        );
        found.push(
          `${at?.[0]}: the conclusion and the facts differ (${facts.get(at?.[0] ?? "")?.length ?? 0} facts)`,
        );
      }
    }
    return { found, bindings: count };
  }
}

/** Every firing of `t`'s code on `marks`, nothing applied. */
function firings(
  code: Compiled,
  t: Technique,
  marks: CellMarks,
  clues: unknown,
): [Record<string, unknown>, number[]][] {
  const out: [Record<string, unknown>, number[]][] = [];
  const fire = (binding: Record<string, unknown>, facts: number[]): boolean => {
    out.push([binding, [...facts]]);
    return true;
  };
  const head = code.dealt ? [marks, marks.sp, clues] : [marks, marks.sp];
  if (t.on === null) code.run(...head, fire);
  else
    for (let c = 0; c < marks.cands.length; c++)
      if (marks.known(c)) code.run(...head, c, fire);
  return out;
}

/** The first technique in the ladder's order that changes `marks`, applied. */
function advance(
  game: BornGame,
  techniques: readonly Technique[],
  marks: CellMarks,
  clues: unknown,
): boolean {
  for (const t of techniques) {
    if (t.on !== null) continue;
    const code = codeOf(game, t.id);
    const head = code.dealt ? [marks, marks.sp, clues] : [marks, marks.sp];
    if (code.run(...head, null) > 0) return true;
  }
  return false;
}

const tally = { games: 0, boards: 0, positions: 0, bindings: 0, answers: 0 };
const fired = new Set<string>();
const stated = new Set<string>();

/** A rule whose truth a witness decides (`matched`'s pairing): true where
 * one exists. */
async function satisfiable(x: Bx): Promise<boolean> {
  const solver = new Z3.Solver();
  solver.add(asZ3(x));
  const r = await solver.check();
  if (r === "unknown") throw new Error("a rule the solver does not decide");
  return r === "sat";
}

/** A fixed sequence, so that a run reads the positions the last one did. */
function randoms(): (n: number) => number {
  let seed = 1;
  return (n) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
}

/** The marks on the edges, and the relations between them, scattered as
 * {@link scatter} does the cells'. */
function scatterEdges(
  marks: CellMarks,
  dealtBoard: DealtBoard,
  answer: ArrayLike<number>,
  next: (n: number) => number,
  [placed, struck]: readonly [number, number],
): void {
  const { d } = dealtBoard;
  const solved = concreteBoard(dealtBoard, marks.cands.length, (c) => answer[c], null);
  const ctx: Ctx = {
    board: solved,
    d,
    mode: "rule",
    concluding: false,
    supposed: [],
  };
  solved.edgeMark?.meaning.forEach((_, e) => {
    const means = edgeMeaning(ctx, e);
    for (let n = 0; n < 31; n++)
      if (n !== means && (marks.edgeCands[e] >> n) % 2 !== 0 && next(10) < struck)
        marks.edgeStrikeAt(e, n);
  });
  if (solved.relation !== null)
    for (let e = 0; e < marks.cands.length; e++)
      for (let f = e + 1; f < marks.cands.length; f++)
        if (next(100) < placed) marks.relateAt(e, f, answer[e] === answer[f] ? 1 : 2);
}

/** Marks consistent with `answer`: each cell placed with a chance of `placed`
 * in ten, else each of its other values struck with one of `struck`; each
 * other value of an edge's mark struck, and each pair of edges related as the
 * answer has it, likewise. Nothing runs on a placement, so that what a placed
 * value rules out is left for the technique that says so. */
function scatter(
  marks: CellMarks,
  dealtBoard: DealtBoard,
  answer: ArrayLike<number>,
  next: (n: number) => number,
  [placed, struck]: readonly [number, number],
): void {
  marks.placing = [];
  marks.striking = [];
  scatterEdges(marks, dealtBoard, answer, next, [placed, struck]);
  for (let c = 0; c < marks.cands.length; c++) {
    if (marks.known(c) || !marks.has(c, answer[c])) continue;
    if (next(10) < placed) marks.placeAt(c, answer[c]);
    else
      for (let d = 1; d <= dealtBoard.top; d++)
        if (d !== answer[c] && marks.has(c, d) && next(10) < struck)
          marks.strikeAt(c, d);
  }
}

const DENSITIES: readonly (readonly [number, number])[] = [
  [2, 3],
  [2, 8],
  [5, 3],
  [5, 8],
  [8, 5],
  [0, 9],
];

/** The board's answer: the one it holds, or the one its ladder reaches. */
function answerOf(game: BornGame, board: FillBoard): ArrayLike<number> {
  const module = game.compiled as never as Parameters<typeof solveBoard>[0];
  return (
    board.held ??
    solveBoard(module, asDealt(module, board), module.tiers.length - 1).values
  );
}

/** A compiled module's reading of its rules. */
type RuledModule = Parameters<typeof solveBoard>[0] & {
  isAnswer(g: ArrayLike<number>, sp: unknown, cl: unknown, v?: unknown): boolean;
  violations?(
    g: ArrayLike<number>,
    sp: unknown,
    cl: unknown,
    v?: unknown,
  ): { rule: string }[];
};

/** Where the two readings of the rules differ on the answer `g`. */
async function answerDifferences(
  module: RuledModule,
  dealtBoard: DealtBoard,
  board: FillBoard,
  g: Int16Array,
): Promise<string[]> {
  const { d, sp } = dealtBoard;
  const found: string[] = [];
  const checked = concreteBoard(dealtBoard, g.length, (c) => g[c], null);
  const ctx: Ctx = {
    board: checked,
    d,
    mode: "rule",
    concluding: false,
    supposed: [],
  };
  const read: [string, boolean][] = [];
  for (const [name, holds] of truths(d, checked))
    read.push([name, typeof holds === "boolean" ? holds : await satisfiable(holds)]);
  const inDomain = Array.from(g).every(
    (v, c) => v > 0 && domainAt(d, ctx, c)[v] === true,
  );
  const holds = inDomain && read.every(([, h]) => h === true);
  const code = module.isAnswer(g, sp, board.dealt, board.variations);
  tally.answers++;
  const broken = read.filter(([, h]) => h === false).map(([n]) => n);
  if (code !== holds)
    found.push(
      `answer ${g.join("")}: the code says ${code}, the checker ${holds} (false: ${broken.join(", ")})`,
    );
  for (const v of module.violations?.(g, sp, board.dealt, board.variations) ?? [])
    if (
      v.rule !== "domain" &&
      read.some(([n]) => n === v.rule) &&
      !broken.includes(v.rule)
    )
      found.push(`answer ${g.join("")}: ${v.rule} is broken only to the code`);
  return found;
}

/** The rules of `dealtBoard` on its answer and on changed ones. */
async function ruleDifferences(
  game: BornGame,
  dealtBoard: DealtBoard,
  board: FillBoard,
): Promise<string[]> {
  const module = game.compiled as never as RuledModule;
  const { top } = dealtBoard;
  const answer = answerOf(game, board);
  const next = randoms();
  const found: string[] = [];
  for (let i = 0; i <= CHANGED; i++) {
    const g = Int16Array.from(answer);
    // One or two values changed, and every other time two swapped.
    if (i > 0) {
      const a = next(g.length);
      const b = next(g.length);
      if (i % 2 === 0) [g[a], g[b]] = [g[b], g[a]];
      else g[a] = 1 + next(top);
    }
    found.push(...(await answerDifferences(module, dealtBoard, board, g)));
  }
  return found;
}

/** The games whose rules the checker does not read, each with the form it
 * refuses them by, which the run holds it to. */
const UNREAD: Readonly<Record<string, string>> = {
  // A rule over the word list, which no technique rests on.
  wordguess: "word(…) is not checked yet",
};

const POPULATION = BORN_GAMES.filter((g) => !g.planning && !(g.id in UNREAD));

/** The boards `game` is read on: of its smallest size, spread over them. */
function boardsOf(game: BornGame): { title: string; params: unknown }[] {
  const sized = gatePresets(game.game).map((p) => {
    const { w = 0, h = 0 } = p.params as { w?: number; h?: number };
    return { ...p, area: w * h };
  });
  const least = Math.min(...sized.map((p) => p.area));
  const presets = sized.filter((p) => p.area <= least * 1.5);
  const spread = Array.from({ length: Math.min(BOARDS, presets.length) }, (_, i) =>
    Math.round((i * (presets.length - 1)) / Math.max(1, BOARDS - 1)),
  );
  return [...new Set(spread)].map((i) => presets[i]);
}

/** One game's boards as they are read, and what differed. */
class Reading {
  readonly found: string[] = [];
  bindings = 0;

  constructor(
    private readonly game: BornGame,
    readonly file: DescriptionJson,
  ) {}

  /** Whether another position would still say something new. */
  private get wanted(): boolean {
    return this.found.length === 0 && this.bindings < ENOUGH;
  }

  async board({ title, params }: { title: string; params: unknown }): Promise<void> {
    const { game, file } = this;
    const { desc } = dealt(game.game, params);
    const board = game.game.newState(params, desc) as FillBoard;
    if (board.undealt !== null) return;
    const module = game.compiled as never as Parameters<typeof marksOf>[0];
    const d = loadDescription(withVariations(file, board.variations), LIBRARIES);
    const sp = spaceOf(module, board);
    const { marks } = marksOf(module, board);
    const dealtBoard: DealtBoard = { d, sp, clues: board.dealt, top: topOf(marks) };
    tally.boards++;
    for (const f of await ruleDifferences(game, dealtBoard, board))
      this.found.push(`${title}: ${f}`);
    if (d.techniques.length === 0) return;
    for (const t of d.techniques) stated.add(`${game.id} ${t.id}`);
    for (let p = 0; p < POSITIONS && this.wanted; p++) {
      await this.position(dealtBoard, marks, `${title} @${p}`);
      if (!advance(game, d.techniques, marks, board.dealt)) break;
    }
    const answer = answerOf(game, board);
    const next = randoms();
    for (let p = 0; p < SCATTERED && this.wanted; p++) {
      const fresh = marksOf(module, asDealt(module, board)).marks;
      scatter(fresh, dealtBoard, answer, next, DENSITIES[p]);
      await this.position(dealtBoard, fresh, `${title} ~${p}`);
    }
  }

  /** Each technique's two readings on `marks`. */
  private async position(
    dealtBoard: DealtBoard,
    marks: CellMarks,
    where: string,
  ): Promise<void> {
    const { d, clues } = dealtBoard;
    const at = new AtPosition(dealtBoard, marks, d);
    tally.positions++;
    for (const t of d.techniques) {
      const made = firings(codeOf(this.game, t.id), t, marks, clues);
      if (made.length > 0) fired.add(`${this.game.id} ${t.id}`);
      const got = await at.differences(t, made);
      this.bindings += got.bindings;
      for (const f of got.found) this.found.push(`${where} ${t.id}: ${f}`);
    }
  }
}

it.each(POPULATION.map((g) => [g.id, g] as const))("%s", async (id, game) => {
  const t0 = performance.now();
  const file = read(game.source);
  if (!isFormal(file)) throw new Error("a game's formal file");
  const reading = new Reading(game, file);
  for (const preset of boardsOf(game)) {
    await reading.board(preset);
    if (reading.found.length > 0) break;
  }
  tally.games++;
  tally.bindings += reading.bindings;
  say(
    `${id.padEnd(12)} ${reading.bindings} bindings, ${((performance.now() - t0) / 1000).toFixed(1)}s`,
  );
  expect(reading.found.slice(0, 8)).toEqual([]);
});

/** The largest value any cell of `marks` holds or may hold. */
function topOf(marks: CellMarks): number {
  let top = 1;
  for (let c = 0; c < marks.cands.length; c++) {
    top = Math.max(top, marks.grid[c]);
    for (let d = 63; d > top; d--) if (marks.has(c, d)) top = d;
  }
  return top;
}

it.each(Object.keys(UNREAD))("%s: its rules are still unread", async (id) => {
  const game = BORN_GAMES.find((g) => g.id === id) as BornGame;
  const file = read(game.source);
  if (!isFormal(file)) throw new Error("a game's formal file");
  expect(file.techniques ?? []).toEqual([]);
  const { params } = gatePresets(game.game)[0];
  const board = game.game.newState(params, dealt(game.game, params).desc) as FillBoard;
  const d = loadDescription(withVariations(file, board.variations), LIBRARIES);
  const module = game.compiled as never as Parameters<typeof marksOf>[0];
  const dealtBoard = { d, sp: spaceOf(module, board), clues: board.dealt, top: 1 };
  expect(() =>
    truths(
      d,
      concreteBoard(dealtBoard, board.values.length, () => 1, null),
    ),
  ).toThrow(UNREAD[id]);
});

// Runs last, over what the games above read: a comparison of two silences
// agrees, so the check is held to having read firings.
it("read enough to mean something", () => {
  expect(tally.games).toBe(POPULATION.length);
  expect(tally.bindings).toBeGreaterThan(50_000);
  expect(fired.size / stated.size).toBeGreaterThan(0.85);
});

afterAll(() => {
  const silent = [...stated].filter((t) => !fired.has(t));
  say(`readings: never fired: ${silent.join(", ")}`);
  say(
    `readings: ${tally.games} games, ${tally.boards} boards, ${tally.positions} positions, ${tally.bindings} bindings, ${tally.answers} answers; ${fired.size} of ${stated.size} techniques fired`,
  );
});

CellMarks.skipping = false;
