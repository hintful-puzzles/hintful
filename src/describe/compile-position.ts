/**
 * The compiler from a planning game's description to its rules
 * (`docs/descriptions.md` § "A planning game's position and moves"): one
 * function a move for each of what it is asked (which bindings are legal on a
 * position, whether one is, and the position after it), the finish, the lost
 * position and the dead-end claims, all closed over a board in `rules`,
 * which returns the engine's `PositionRules`.
 *
 * Terms are compiled by the expression compiler (`compile-expr.ts`) with the position
 * as what a formula reads: a layer named as a function of a cell is that
 * layer's value there (`p.value[c]`). A move's assignments read `p` and write
 * a copy of it, so they are simultaneous.
 */

import { needAt } from "../engine/contract/need.ts";
import { HEADER } from "./compile.ts";
import { calloutsBlock } from "./compile-callouts.ts";
import { bindingLoops, compileExpr } from "./compile-expr.ts";
import { body, bound, param } from "./compile-position-code.ts";
import {
  networkBlock,
  positionDealBlock,
  valueBoundsBlock,
  waveSourceBlock,
} from "./compile-position-deal.ts";
import { finishedBlock, positionHintBlock } from "./compile-position-hint.ts";
import { positionPlayBlock, positionWeighsBlock } from "./compile-position-play.ts";
import {
  boundTo,
  CompileError,
  type Env,
  expect,
  type LayerSort,
  Out,
  type Sort,
  show,
  type Val,
} from "./compile-sorts.ts";
import { stepsBlock } from "./compile-stated.ts";
import {
  definitionsOf,
  type LayerJson,
  OPEN_DOMAIN,
  type PlanningApplied,
  type PlanningJson,
  planningWith,
  stepsOf,
} from "./description.ts";
import { type Binder, conjuncts, type Expr, isName, isTree } from "./expr.ts";
import { type Noted, noted, readDefinitions } from "./notes.ts";
import { hungBy, type MoveBinders, turningOf } from "./position/board.ts";
import { positionSettings } from "./position/sizes.ts";
import { sumTerms } from "./settings/board-names.ts";

const capitalized = (id: string): string => id[0].toUpperCase() + id.slice(1);

/** Whether a layer's domain is not finite: a `Float64Array`, read exactly. */
const isOpen = (layer: LayerJson): boolean => isName(layer.domain, OPEN_DOMAIN);

/** Whether a binder ranges over every integer, which no loop lists. */
const unlisted = (b: Binder): boolean =>
  b.kind === "in" && b.of.k === "name" && b.of.name === OPEN_DOMAIN;

/** The code a variation's addition runs under, or none. */
function under(on: string | null, out: Out, body: () => void): void {
  if (on === null) {
    out.open("{");
    body();
    out.close();
    return;
  }
  out.open(`if (variations.includes(${JSON.stringify(on)})) {`);
  body();
  out.close();
}

interface CompiledMove extends MoveBinders {
  type: string;
  /** The function's lines, at two indents (inside `rules`). */
  enumerate: string[];
  legal: string[];
  play: string[];
  /** Whether a `carry` gesture makes it, whose source `liftable` tells. */
  carried?: true;
}

/** A move's binders, each with its sort, refusing any whose value is not a
 * number or an element: a move's binding is plain data. */
function bindingSorts(bs: readonly Binder[], env: Env): Map<string, Sort> {
  const sorts = new Map<string, Sort>();
  // A prelude of its own, so a binder reading a least fixed point compiles
  // here for its sort alone.
  const probe: Env = {
    ...env,
    used: new Set(),
    scratch: null,
    hoist: null,
    prelude: { out: new Out(0), fixed: new Map(), fixing: null },
  };
  Out.own("", () =>
    bindingLoops(bs, new Map(), probe, new Out(0), (sc) => {
      for (const b of bs) {
        const v = sc.get(b.name);
        if (v !== undefined) sorts.set(b.name, v.sort);
      }
    }),
  );
  for (const [name, s] of sorts) {
    if (name === "move") throw new CompileError("a move binds no name `move`, its tag");
    if (s.k !== "num" && s.k !== "elem")
      throw new CompileError(
        `${name}: a move binds numbers and elements, not ${show(s)}`,
      );
  }
  return sorts;
}

/** What a move's code is compiled in: the move, the game, the environment,
 * and the scope its binders are bound in, which its legality fills. */
interface MoveCompiling {
  readonly m: PlanningApplied["moves"][number];
  readonly game: string;
  readonly env: Env;
  readonly scope: Map<string, Val>;
}

/** The body of a move's legality: each binder holds the binding, in turn,
 * and then the guard `when`. */
function legalLines(
  { m, env, scope }: MoveCompiling,
  bs: readonly Binder[],
  sorts: ReadonlyMap<string, Sort>,
  when: Expr | null,
  lg: Out,
): void {
  for (const b of bs) {
    const v = `v_${b.name}`;
    const sort = needAt(sorts, b.name, "the sort of a binder");
    if (unlisted(b)) {
      // A safe integer, so the binding is an exact value as it is.
      lg.emit(`if (!Number.isSafeInteger(${v})) return false;`);
      scope.set(b.name, { code: v, sort });
      if (b.where !== null) {
        const w = compileExpr(b.where, scope, env, lg);
        expect(w, "bool", `where of ${b.name}`);
        lg.emit(`if (!(${w.code})) return false;`);
      }
      continue;
    }
    if (b.kind === "let") {
      const t = compileExpr(b.of, scope, env, lg);
      lg.emit(`if (${v} !== ${t.code}) return false;`);
    } else {
      const s = compileExpr(b.of, scope, env, lg);
      // A move read from a save may hold anything, and a fraction passes a
      // range or a shift.
      if (s.code === "sp.cells" || s.code === "sp.lines")
        lg.emit(
          `if (!(Number.isInteger(${v}) && ${v} >= 0 && ${v} < ${s.code}.length)) return false;`,
        );
      else if (s.sort.k === "set" && s.sort.of.k === "num")
        lg.emit(
          `if (!(Number.isInteger(${v}) && ${v} >= 0 && ${v} < 31 && ((${s.code} >> ${v}) & 1) !== 0)) return false;`,
        );
      else lg.emit(`if (!${s.code}.includes(${v})) return false;`);
    }
    scope.set(b.name, { code: v, sort });
    if (b.where !== null) {
      const w = compileExpr(b.where, scope, env, lg);
      expect(w, "bool", `where of ${b.name}`);
      lg.emit(`if (!(${w.code})) return false;`);
    }
  }
  if (when === null) lg.emit("return true;");
  else {
    const w = compileExpr(when, scope, env, lg);
    expect(w, "bool", `${m.name} when`);
    lg.emit(`return ${w.code};`);
  }
}

/** The body of a move's play: the position after it, each assignment
 * reading `p` and writing `q`, which shares every layer the move does not
 * assign. */
function playBody(
  { m, env, scope }: MoveCompiling,
  layers: readonly string[],
): string[] {
  const assigned = layers.filter((l) =>
    m.set.some(({ assign }) => Object.hasOwn(assign, l)),
  );
  return body(env, 2, (pl) => {
    pl.emit(
      `const q: Position = { ...p${assigned.map((l) => `, ${l}: p.${l}.slice()`).join("")} };`,
    );
    m.set.forEach(({ assign, on }, i) => {
      const where = `move ${m.name} set ${i}`;
      // Each layer's term, written at place `at` of it.
      const write = (sc: Map<string, Val> | ReadonlyMap<string, Val>, at: string) => {
        for (const [layer, src] of Object.entries(assign)) {
          if (!isTree(src)) continue;
          const sort = needAt(env.position, layer, "the layer");
          env.carrying = sort.carried ? layer : null;
          const t = compileExpr(src, sc, env, pl);
          env.carrying = null;
          let code = t.code;
          if (sort.open && t.sort.k === "int") {
            env.used.add("held");
            code = `held(${t.code})`;
          } else expect(t, "num", `${where} ${layer}`);
          pl.emit(`q.${layer}[${at}] = ${code};`);
        }
      };
      const named = Object.keys(assign).filter((l) => l !== "for");
      for (const layer of named)
        if (env.position?.get(layer) === undefined)
          throw new CompileError(`${where}: no layer ${layer}`);
      const board = named.filter((l) => env.position?.get(l)?.over === "board");
      if (assign.for === undefined) {
        if (board.length < named.length)
          throw new CompileError(`${where}: no cell assigned`);
        under(on, pl, () => write(scope, "0"));
        return;
      }
      if (board.length > 0)
        throw new CompileError(
          `${where}: ${board[0]} is the board's, assigned with no for`,
        );
      const ebs = assign.for;
      const last = ebs[ebs.length - 1];
      if (last === undefined) throw new CompileError(`${where}: no cell assigned`);
      under(on, pl, () => {
        bindingLoops(ebs, scope, env, pl, (sc) => {
          const c = boundTo(sc, last.name);
          for (const layer of named) {
            const over = env.position?.get(layer)?.over;
            if (!(c.sort.k === "elem" && c.sort.e === over))
              throw new CompileError(
                `${where}: ${last.name} is a ${show(c.sort)}, not a ${over}`,
              );
          }
          write(sc, c.code);
        });
      });
    });
    pl.emit("return q;");
  });
}

/** Every legal binding, pushed in binding order. */
function enumerated(
  { name, for: bs, when }: PlanningApplied["moves"][number],
  fields: readonly string[],
  env: Env,
): string[] {
  return body(env, 2, (en) =>
    bindingLoops(bs, new Map(), env, en, (sc) => {
      const fieldsOf = fields.map((f) => `${f}: ${boundTo(sc, f).code}`);
      const push = `into.push({ move: ${JSON.stringify(name)}, ${fieldsOf.join(", ")} });`;
      if (when === null) {
        en.emit(push);
        return;
      }
      const w = compileExpr(when, sc, env, en);
      expect(w, "bool", `${name} when`);
      en.emit(`if (${w.code}) ${push}`);
    }),
  );
}

function compileMove(
  m: PlanningApplied["moves"][number],
  layers: readonly string[],
  game: string,
  env: Env,
): CompiledMove {
  const bs = m.for;
  if (bs.some((b) => b.kind === "fill"))
    throw new CompileError(`${m.name}: a filling binds in a quantifier, not a move`);
  // Binders over every integer come last: the move's binding is then given,
  // checked by `legal`, and never listed.
  const opens = bs.findIndex(unlisted);
  const listed = opens < 0 ? bs : bs.slice(0, opens);
  if (!bs.slice(listed.length).every(unlisted))
    throw new CompileError(`${m.name}: a binder over integers comes after every other`);
  const when = m.when === null ? null : m.when;
  const sorts = bindingSorts(listed, env);
  for (const b of bs.slice(listed.length)) sorts.set(b.name, { k: "int" });
  const fields = [...sorts.keys()];
  const type = `${capitalized(m.name)}Move`;
  const tag = JSON.stringify(m.name);

  const enBody =
    listed.length < bs.length
      ? ["    // Bound over every integer: checked and played, never listed."]
      : enumerated(m, fields, env);

  // A binding is legal where each binder holds it, in turn, and the guard.
  const scope = new Map<string, Val>();
  const lgBody = body(env, 2, (lg) =>
    legalLines({ m, game, env, scope }, bs, sorts, when, lg),
  );
  const plBody = playBody({ m, game, env, scope }, layers);

  const sig = (lines: string[]) => param("p", lines.join("\n"));
  return {
    type: [
      `export interface ${type} {`,
      `  readonly move: ${tag};`,
      ...fields.map((f) => `  readonly ${f}: number;`),
      "}",
    ].join("\n"),
    name: m.name,
    binders: bs,
    sorts,
    enumerate: [
      `  function ${m.name}Moves(${sig(enBody)}: Position, ${param("into", enBody.join("\n"))}: Move[]): void {`,
      ...enBody,
      "  }",
    ],
    legal: [
      `  function ${m.name}Legal(${sig(lgBody)}: Position, m: ${type}): boolean {`,
      ...bound(fields, lgBody, "    "),
      "  }",
    ],
    play: [
      `  function ${m.name}Play(p: Position, m: ${type}): Position {`,
      ...bound(fields, plBody, "    "),
      "  }",
    ],
  };
}

/** Whether the source `from` of the carry of `m` holds a piece to pick up:
 * what its binder asks of it, which is the move's first, so of no other. */
function liftableLines(
  m: PlanningApplied["moves"][number],
  from: string,
  game: string,
  env: Env,
): string[] {
  const [source] = m.for;
  if (source?.name !== from || source.kind !== "in")
    throw new CompileError(
      `${m.name}: a carry's source, ${from}, is the move's first binder, \`${from} in ...\``,
    );
  const sorts = bindingSorts([source], env);
  const lines = body(env, 2, (out) =>
    legalLines({ m, game, env, scope: new Map() }, [source], sorts, null, out),
  );
  return [
    `  function liftable(${param("p", lines.join("\n"))}: Position, v_${from}: number): boolean {`,
    ...lines,
    "  }",
  ];
}

/** Every move compiled, one a `carry` gesture makes with its source's test. */
const compiledMoves = (
  { json, moves }: PlanningApplied,
  layers: readonly string[],
  game: string,
  env: Env,
): CompiledMove[] =>
  moves.map((m) => {
    const move = compileNotedMove(m, layers, game, env);
    const gesture = json.play?.gestures[m.name];
    if (gesture === undefined || !("carry" in gesture)) return move;
    const source = liftableLines(m, gesture.from, game, env);
    return { ...move, legal: [...move.legal, "", ...source], carried: true };
  });

/** The rules' tests of a position alone. */
const positionTests = (moves: readonly CompiledMove[]): string[] => [
  "    finished,",
  "    lost,",
  ...(moves.some((m) => m.carried) ? ["    liftable,"] : []),
];

/** `compileMove`, with a comment over its functions for what each compiles of
 * the move. */
function compileNotedMove(
  m: PlanningApplied["moves"][number],
  layers: readonly string[],
  game: string,
  env: Env,
): CompiledMove {
  const move = compileMove(m, layers, game, env);
  const note = (formulas: readonly Noted[]): string => {
    const trees = formulas.flatMap(([, node]) =>
      node !== null && isTree(node) ? [node] : [],
    );
    return `  ${noted([...formulas, ...readDefinitions(trees, env.defs)])}`;
  };
  const chosen: Noted[] = [
    [`moves.${m.name}.for`, m.for],
    [`moves.${m.name}.when`, m.when],
  ];
  const assigned = m.set.flatMap(({ assign }, i): Noted[] =>
    Object.entries(assign).flatMap(([layer, src]): Noted[] =>
      typeof src === "object" ? [[`moves.${m.name}.set.${i}.${layer}`, src]] : [],
    ),
  );
  return {
    ...move,
    enumerate: [note(chosen), ...move.enumerate],
    play: [note(assigned), ...move.play],
  };
}

/** A function of the position from formulas: `all` (every one holds) or
 * `any` (one does). */
function formulas(
  fn: string,
  items: readonly { src: Expr; on: string | null }[],
  how: "all" | "any",
  env: Env,
): string[] {
  const lines = body(env, 2, (out) => {
    for (const { src, on } of items)
      under(on, out, () => {
        out.emit(noted([[fn, src], ...readDefinitions([src], env.defs)]));
        const v = compileExpr(src, new Map(), env, out);
        expect(v, "bool", fn);
        if (how === "all") out.emit(`if (!(${v.code})) return false;`);
        else out.emit(`if (${v.code}) return true;`);
      });
    out.emit(how === "all" ? "return true;" : "return false;");
  });
  return [
    `  function ${fn}(${param("p", lines.join("\n"))}: Position): boolean {`,
    ...lines,
    "  }",
  ];
}

/** Each dead-end claim as a predicate, false where its variation is off. */
function claimPredicates(items: PlanningApplied["deadEnds"], env: Env): string[] {
  return items.flatMap(({ id, src, on }) => {
    const lines = body(env, 3, (out) => {
      if (on !== null)
        out.emit(`if (!variations.includes(${JSON.stringify(on)})) return false;`);
      const v = compileExpr(src, new Map(), env, out);
      expect(v, "bool", `deadEnds ${id}`);
      out.emit(`return ${v.code};`);
    });
    return [
      `    ${noted([[`deadEnds.${id}`, src], ...readDefinitions([src], env.defs)])}`,
      `    ${id}: (${param("p", lines.join("\n"))}) => {`,
      ...lines,
      "    },",
    ];
  });
}

/**
 * The cells each claim holds of: where its last conjunct is `exists x in S:
 * P` with one binder, every `x` for which the conjuncts before it, the
 * binder's `where` and `P` hold. A claim of any other shape names none.
 */
function claimWitnesses(items: PlanningApplied["deadEnds"], env: Env): string[] {
  return items.flatMap(({ id, src, on }) => {
    const parts = conjuncts(src);
    const last = parts[parts.length - 1];
    const lines = body(env, 3, (out) => {
      out.emit("const at: number[] = [];");
      if (on !== null)
        out.emit(`if (!variations.includes(${JSON.stringify(on)})) return at;`);
      if (last.k === "quant" && last.q === "exists" && last.binders.length === 1) {
        for (const e of parts.slice(0, -1)) {
          const v = compileExpr(e, new Map(), env, out);
          expect(v, "bool", `deadEnds ${id}`);
          out.emit(`if (!(${v.code})) return at;`);
        }
        bindingLoops(last.binders, new Map(), env, out, (sc) => {
          const x = boundTo(sc, last.binders[0].name);
          if (!(x.sort.k === "elem" && x.sort.e === "cell")) return;
          const v = compileExpr(last.body, sc, env, out);
          expect(v, "bool", `deadEnds ${id}`);
          out.emit(`if (${v.code}) at.push(${x.code});`);
        });
      }
      out.emit("return at;");
    });
    return [`    ${id}: (${param("p", lines.join("\n"))}) => {`, ...lines, "    },"];
  });
}

/** Each view as a function of the position and the definition's parameters
 * but its last, a cell, giving the cells it holds of, in order. */
function viewFunctions(
  names: readonly string[],
  game: string,
  env: Env,
  /** Whether the parameters before the cell are numbers. */
  ofNumbers = false,
): string[] {
  return names.flatMap((name) => {
    const def = env.defs.get(name);
    if (def === undefined || def.params.length === 0)
      throw new CompileError(`${game}: view ${name} is no definition of a cell`);
    const earlier = def.params.slice(0, -1).map((_, i) => `a${i}`);
    const lines = body(env, 3, (out) => {
      const c = Out.fresh("_c");
      const scope = new Map<string, Val>(
        [...earlier, c].map((code, i) => [
          `$${i}`,
          {
            code,
            sort: code !== c && ofNumbers ? { k: "num" } : { k: "elem", e: "cell" },
          },
        ]),
      );
      const call: Expr = {
        k: "call",
        fn: name,
        args: def.params.map((_, i) => ({ k: "name", name: `$${i}` })),
      };
      out.emit("const at: number[] = [];");
      out.open(`for (let ${c} = 0; ${c} < sp.cells.length; ${c}++) {`);
      const v = compileExpr(call, scope, env, out);
      expect(v, "bool", `view ${name}`);
      out.emit(`if (${v.code}) at.push(${c});`);
      out.close();
      out.emit("return at;");
    });
    return [
      `    ${noted([[`define.${name}`, def.body], ...readDefinitions([def.body], env.defs)])}`,
      `    ${name}: (${[param("p", lines.join("\n")), ...earlier].join(", ")}) => {`,
      ...lines,
      "    },",
    ];
  });
}

/** The views the presses select, each refused unless it is a view of two
 * cells. */
function pressSelections(json: PlanningJson, env: Env): string[] {
  const selects = Object.values(json.play?.gestures ?? {}).flatMap((g) =>
    "tap" in g && g.selects !== undefined ? [g.selects] : [],
  );
  for (const name of selects)
    if (env.defs.get(name)?.params.length !== 2)
      throw new CompileError(
        `${json.game}: a press selects ${name}, no view of two cells`,
      );
  return selects;
}

/** The definitions a planning game reads as views, each once: those the
 * description names, and those its deal, presses and planner read. */
function viewNamesOf(
  json: PlanningJson,
  d: PlanningJson,
  selects: readonly string[],
): string[] {
  // What blocks a piece that waits is read as a view.
  const blocks = json.play?.waits === undefined ? [] : [json.play.waits.blocks];
  // The planners `clears` and `mends` count the cells of a view, and
  // `finishes` reads the pieces a view holds of.
  const counted =
    d.hint === undefined
      ? []
      : "clears" in d.hint.planner
        ? [d.hint.planner.fewest]
        : "finishes" in d.hint.planner
          ? [d.hint.planner.alone]
          : "mends" in d.hint.planner
            ? [d.hint.planner.astray]
            : [];
  const hung = hungBy(json);
  const colored = hung === null ? [] : [hung];
  return [
    ...new Set([...(d.views ?? []), ...blocks, ...selects, ...counted, ...colored]),
  ];
}

/** The type of a dealt table of `n` arguments: arrays `n` deep. */
const tableType = (n: number): string =>
  n === 0 ? "number" : `readonly ${n === 1 ? "number" : `(${tableType(n - 1)})`}[]`;

/** A position has a layer, and its space has what its layers and tiles are over. */
function checkPlanningSpace(
  game: string,
  d: PlanningJson,
  layers: readonly string[],
): void {
  if (layers.length === 0) throw new CompileError(`${game}: a position has a layer`);
  if ((d.space.grid === undefined) === (d.space.cells === undefined))
    throw new CompileError(`${game}: a space is a grid or cells, one of them`);
  if (
    d.space.tiles !== undefined &&
    (d.space.cells === undefined || d.play === undefined)
  )
    throw new CompileError(`${game}: tiles lay out the cells of a list board`);
  for (const [l, layer] of Object.entries(d.position))
    if (layer.over === "faces" && d.space.faces === undefined)
      throw new CompileError(`${game}: ${l} is over faces, which the space lacks`);
}

/** `views`, the definitions the game reads beside the rules, or nothing where
 * it reads none. */
function viewsBlock(
  names: readonly string[],
  views: readonly string[],
  env: Env,
): string[] {
  if (names.length === 0) return [];
  const text = views.join("\n");
  const types = names.map((name) => {
    const n = (env.defs.get(name)?.params.length ?? 1) - 1;
    const args = Array.from({ length: n }, (_, i) => `, a${i}: number`).join("");
    return `  readonly ${name}: (p: Position${args}) => number[];`;
  });
  return [
    "/** The definitions the game reads beside the rules, each giving the",
    " * cells it holds of for values of its other parameters. */",
    `export function views(${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt, ${param("variations", text)}: readonly string[]): {`,
    ...types,
    "} {",
    "  return {",
    ...views,
    "  };",
    "}",
    "",
  ];
}

/** `blockers`, where the player marks that one piece waits on another.
 * Refused where `blocks` is no definition of a key cell and a cell. */
function blockersBlock(json: PlanningJson, env: Env): string[] {
  const blocks = json.play?.waits?.blocks;
  if (blocks === undefined) return [];
  if (env.defs.get(blocks)?.params.length !== 2)
    throw new CompileError(
      `play waits: blocks ${blocks}, no definition of a piece's cell and a cell`,
    );
  return [
    "/** The cells of the pieces that block the piece keyed at `key`. A",
    " * declaration, so the deal's start can read it above. */",
    `export function blockers(p: Position, sp: GridSpace, cl: Dealt, key: number): number[] {`,
    `  return views(sp, cl, []).${blocks}(p, key);`,
    "}",
    "",
  ];
}

const selectionBlocks = (selects: readonly string[]): string[] =>
  selects.flatMap((name) => [
    "/** The cells a press on `s` selects. */",
    `export const selection = (p: Position, sp: GridSpace, cl: Dealt, variations: readonly string[], s: number): readonly number[] => views(sp, cl, variations).${name}(p, s);`,
    "",
  ]);

/** What a planning game's module imports from the runtime. */
const runtimeImports = (
  pointed: readonly string[],
  used: ReadonlySet<string>,
): string[] => [
  ...(pointed.length === 0 ? [] : ["type CalloutMarks"]),
  "type GridSpace",
  ...[...used].sort(),
];

/** The views `names` as functions, a string's color of a color and a cell. */
function viewsOf(json: PlanningJson, names: readonly string[], env: Env): string[] {
  const hung = hungBy(json);
  if (hung !== null && env.defs.get(hung)?.params.length !== 2)
    throw new CompileError(
      `play draw: strings colored by ${hung}, no definition of a color and a cell`,
    );
  return names.flatMap((name) =>
    name === hung
      ? // A string's color is no matter of what is on it.
        viewFunctions([name], json.game, { ...env, position: new Map() }, true)
      : viewFunctions([name], json.game, env),
  );
}

/** A claim's id is a key and a part of a type in the module. */
function checkClaimIds(game: string, { deadEnds }: PlanningApplied): void {
  for (const { id } of deadEnds)
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(id))
      throw new CompileError(`${game}: claim id ${id} is not a plain name`);
}

function rulesFunction(inner: readonly string[]): string[] {
  const text = inner.join("\n");
  return [
    "/** The rules on one board: its grid, what it deals, and the variations it",
    " * has on. */",
    `export function rules(${param("sp", text)}: GridSpace, ${param("cl", text)}: Dealt, ${param("variations", text)}: readonly string[]): PositionRules<Position, Move, DeadEndId> {`,
    ...inner,
    "}",
  ];
}

/** A planning game's rules, as a module. */
export function compilePlanning(
  json: PlanningJson,
  source: string,
  runtime: string,
  positionRuntime: string,
  stepVoice: string,
): string {
  Out.reset();
  const applied = planningWith(json, Object.keys(json.variations ?? {}));
  const d = applied.json;
  const layers = Object.keys(d.position);
  checkPlanningSpace(json.game, d, layers);
  const used = new Set<string>();
  const env = planningEnv(json, d, used);
  const moves = compiledMoves(applied, layers, json.game, env);
  const finished = formulas("finished", applied.finish, "all", env);
  const lose = (d.lose ?? []).map((src) => ({ src, on: null }));
  const lost = formulas("lost", lose, "any", env);
  checkClaimIds(json.game, applied);
  const claims = claimPredicates(applied.deadEnds, env);
  const witnesses = claimWitnesses(applied.deadEnds, env);
  // A press that selects reads what it selects as a view.
  const selects = pressSelections(json, env);
  const viewNames = viewNamesOf(json, d, selects);
  const views = viewsOf(json, viewNames, env);
  const pointed = calloutsBlock(
    json,
    env,
    ["p: Position", "sp: GridSpace", "cl: Dealt"],
    (e) => e,
  );
  const steps = stepsOf(d.steps ?? {});
  const settings = positionSettings(json, env);
  const turning = turningOf(applied);
  const planned = [
    ...finishedBlock(applied, env),
    ...positionHintBlock(applied, moves, steps, env, stepVoice),
  ];
  const dealing = [
    ...networkBlock(applied, env),
    ...positionDealBlock(applied, moves, settings, turning, env),
  ];
  const weighed = [...positionWeighsBlock(d, moves, env), ...blockersBlock(json, env)];
  const bounded = [...valueBoundsBlock(applied, env), ...waveSourceBlock(applied, env)];
  // A lost position has no moves: it can only be undone.
  const loses = lose.length > 0;
  const ids = applied.deadEnds.map((c) => JSON.stringify(c.id));
  const sizes = [...env.sizes.read].sort();
  const ropes = ropesOf(d);
  const inner = rulesBody(moves, finished, lost, {
    ids,
    loses,
    called: pointed.length > 0,
    ropes,
  });
  const runtimeNames = runtimeImports(pointed, used);
  return `${[
    ...importLines(
      { source, runtime, positionRuntime, played: json.play !== undefined },
      { names: runtimeNames, dealt: dealing.length > 0, ropes: ropes !== null },
    ),
    "",
    "/** The space's units, for `describedSpace`: the description's. */",
    `export const units: readonly string[] = ${JSON.stringify(d.space.units)};`,
    "",
    ...planningTypes(d, layers, sizes, moves),
    ...stepsBlock(steps, [], null, stepVoice),
    ...planned,
    ...dealing,
    ...bounded,
    ...claimsText(ids, claims, witnesses),
    ...viewsBlock(viewNames, views, env),
    ...selectionBlocks(selects),
    ...pointed,
    ...positionPlayBlock(json, d, moves, settings, turning),
    ...weighed,
    ...rulesFunction(inner),
  ].join("\n")}\n`;
}

/** The sizes a formula reads by name: not the grid's sides, which it reads as
 * `w` and `h`. */
function boardSizes(
  d: PlanningApplied["json"],
  grid: NonNullable<PlanningApplied["json"]["space"]["grid"]> | null,
  summed: boolean,
): Set<string> {
  const side = (n: string): boolean =>
    n === "w" ||
    n === "h" ||
    (!summed && (isName(grid?.w ?? null, n) || isName(grid?.h ?? null, n)));
  return new Set(Object.keys(d.sizes).filter((n) => grid === null || !side(n)));
}

/** What a formula reads of each layer of `d`'s position. A tangle is the
 * rope board's alone: no formula reads it. */
const layerSorts = (d: PlanningApplied["json"]): Map<string, LayerSort> =>
  new Map(
    Object.entries(d.position)
      .filter(([, layer]) => layer.over !== "tangle")
      .map(([l, layer]) => [
        l,
        {
          over:
            layer.over === "faces" ? "face" : layer.over === "board" ? "board" : "cell",
          carried: layer.carried === true,
          open: isOpen(layer),
        },
      ]),
  );

/** The environment a planning game's formulas compile in, as its description
 * starts it. */
function planningEnv(
  json: PlanningJson,
  d: PlanningApplied["json"],
  used: Set<string>,
): Env {
  const relations = Object.keys(d.space.relations ?? {});
  const tables = Object.entries(d.space.tables ?? {});
  const grid = d.space.grid ?? null;
  const elemOf = (s: "cell" | "face" | "num"): Sort =>
    s === "num" ? { k: "num" } : { k: "elem", e: s };
  // A grid whose sides are sums of sizes names no size as its own.
  const summed =
    grid !== null && [grid.w, grid.h].some((side) => !(sumTerms(side)?.length === 1));
  return {
    defs: definitionsOf(json.game, d.define ?? {}),
    breaks: { of: new Map(), sorts: new Map() },
    clues: new Map(),
    regions: new Set(),
    boxes: null,
    boxesDealt: false,
    diagonals: false,
    cellDomain: false,
    numerals: false,
    edgeMark: null,
    edgeMarkSort: "edge",
    relation: null,
    tiling: false,
    cellMark: null,
    sizes: { names: boardSizes(d, grid, summed), read: new Set() },
    used,
    concluding: false,
    answer: null,
    position: layerSorts(d),
    carrying: null,
    tables: new Map(
      tables.map(([t, { of, to }]) => [t, { of: of.map(elemOf), to: elemOf(to) }]),
    ),
    geometry: grid !== null,
    faces: d.space.faces ?? null,
    answerSort: "cell",
    memo: false,
    scratch: null,
    readsClues: { yes: false },
    hoist: null,
    epoch: null,
    prelude: null,
    relations: new Set(relations),
    squares: null,
    supposed: [],
    kept: null,
  };
}

/** The module's header and imports: the runtime names it calls, the rules'
 * types, the rope board's rules where it has one, and the type of its
 * `play` where it states one. */
function importLines(
  {
    source,
    runtime,
    positionRuntime,
    played,
  }: {
    readonly source: string;
    readonly runtime: string;
    readonly positionRuntime: string;
    readonly played: boolean;
  },
  {
    names,
    dealt,
    ropes,
  }: {
    readonly names: readonly string[];
    readonly dealt: boolean;
    readonly ropes: boolean;
  },
): string[] {
  const ropesModule = besideRuntime(positionRuntime, "position/hooked-ropes/layers.ts");
  return [
    HEADER(source),
    "",
    `import { ${names.join(", ")} } from "${runtime}";`,
    `import type { PositionRules${dealt ? ", RelationDeal" : ""} } from "${positionRuntime}";`,
    ...(ropes ? [`import { ropesLaid } from "${ropesModule}";`] : []),
    ...(played
      ? [
          `import type { PositionPlay } from "${besideRuntime(positionRuntime, "position/play.ts")}";`,
        ]
      : []),
  ];
}

/** The path of engine module `module` (from the engine's directory), seen
 * from where `positionRuntime`, the engine's `position/position-runtime.ts`,
 * is. */
function besideRuntime(positionRuntime: string, module: string): string {
  const at = /position\/position-runtime\.ts$/;
  if (!at.test(positionRuntime))
    throw new Error(`describe: ${positionRuntime} is not the position runtime`);
  return positionRuntime.replace(at, module);
}

/** The layers of a board of hooked ropes, as its ID's `ropes` segment names
 * them, or `null` on a board of none. Refused where a layer `over: tangle`
 * is no such segment's tangle. */
function ropesOf(
  d: PlanningApplied["json"],
): { readonly pegs: string; readonly tangle: string } | null {
  const segments = (d.id ?? []).flatMap((s) => ("ropes" in s ? [s] : []));
  if (segments.length > 1)
    throw new CompileError("id: a board has one segment of ropes");
  for (const [l, layer] of Object.entries(d.position))
    if (layer.over === "tangle" && segments[0]?.tangle !== l)
      throw new CompileError(`position: ${l} is over tangle, and no ropes in the id`);
  const [s] = segments;
  return s === undefined ? null : { pegs: s.ropes, tangle: s.tangle };
}

/** `rules`' `deadEnd`, by the claims `ids` names, and the cells each holds
 * of. */
const deadEndLines = (ids: readonly string[]): string[] =>
  ids.length === 0
    ? [
        "  // The description states no claim: nothing is a proved dead end.",
        "  const deadEnd = (_p: Position): DeadEndId | null => null;",
      ]
    : [
        "  const holds = claims(sp, cl, variations);",
        "  function deadEnd(p: Position): DeadEndId | null {",
        "    for (const id of deadEnds) if (holds[id](p)) return id;",
        "    return null;",
        "  }",
        "  const at = claimWitnesses(sp, cl, variations);",
      ];

/** The body of `rules`: each move's functions, the finished and lost tests,
 * the dead-end claims, and the rules they make, with a rope laid after each
 * move on a board of hooked ropes. */
function rulesBody(
  moves: readonly CompiledMove[],
  finished: readonly string[],
  lost: readonly string[],
  {
    ids,
    loses,
    called,
    ropes,
  }: {
    readonly ids: readonly string[];
    readonly loses: boolean;
    readonly called: boolean;
    readonly ropes: ReturnType<typeof ropesOf>;
  },
): string[] {
  const dispatch = (fn: "Legal" | "Play", args: string): string[] =>
    moves.map(
      (m) => `        case ${JSON.stringify(m.name)}: return ${m.name}${fn}(${args});`,
    );
  return [
    ...moves.flatMap((m) => [...m.enumerate, "", ...m.legal, "", ...m.play, ""]),
    ...finished,
    "",
    ...lost,
    "",
    ...deadEndLines(ids),
    "",
    ropes === null
      ? "  return {"
      : `  return ropesLaid<Position, Move, DeadEndId>(sp.w, ${JSON.stringify(ropes.pegs)}, ${JSON.stringify(ropes.tangle)}, {`,
    "    moves: (p, only, keep) => {",
    "      const into: Move[] = [];",
    ...(loses ? ["      if (lost(p)) return into;"] : []),
    ...moves.map(
      (m) =>
        `      if (only === undefined || only === "${m.name}") ${m.name}Moves(p, into);`,
    ),
    "      return keep === undefined ? into : into.filter(keep);",
    "    },",
    "    legal: (p, m) => {",
    ...(loses ? ["      if (lost(p)) return false;"] : []),
    "      switch (m.move) {",
    ...dispatch("Legal", "p, m"),
    "      }",
    "    },",
    "    play: (p, m) => {",
    "      switch (m.move) {",
    ...dispatch("Play", "p, m"),
    "      }",
    "    },",
    ...positionTests(moves),
    "    deadEnd,",
    ids.length === 0
      ? "    witnesses: () => [],"
      : "    witnesses: (id, p) => at[id](p),",
    !called
      ? "    callouts: () => ({ w: 0, stated: [], found: [] }),"
      : "    callouts: (p) => ({ w: sp.w, stated: CALLOUTS, found: callouts(p, sp, cl, variations) }),",
    ropes === null ? "  };" : "  });",
  ];
}

/** The types of a planning game's module: its layers, a position, what it
 * deals and a move. */
function planningTypes(
  d: PlanningApplied["json"],
  layers: readonly string[],
  sizes: readonly string[],
  moves: readonly CompiledMove[],
): string[] {
  const relations = Object.keys(d.space.relations ?? {});
  const tables = Object.entries(d.space.tables ?? {});
  return [
    "/** The position's layers, in the description's order. */",
    `export const layers = ${JSON.stringify(layers)} as const;`,
    "",
    "/** A position: a value a cell in each layer. */",
    "export type Position = {",
    ...layers.map(
      (l) =>
        `  readonly ${l}: ${isOpen(d.position[l]) ? "Float64Array" : "Int32Array"};`,
    ),
    "};",
    "",
    ...(sizes.length + relations.length + tables.length === 0
      ? [
          "/** The board deals nothing the rules read beyond its grid. */",
          "export type Dealt = Readonly<Record<string, never>>;",
        ]
      : [
          "/** What the rules read that the grid does not give: sizes,",
          " * relations, a set of cells for each cell, and tables, an element",
          " * (`-1` for none) for each of their arguments, outermost first. */",
          "export interface Dealt {",
          ...sizes.map((n) => `  readonly ${n}: number;`),
          ...relations.map((r) => `  readonly ${r}: readonly (readonly number[])[];`),
          ...tables.map(([t, { of }]) => `  readonly ${t}: ${tableType(of.length)};`),
          "}",
        ]),
    "",
    ...moves.flatMap((m) => [m.type, ""]),
    "/** A move: its name and its binding. */",
    `export type Move = ${moves.map((m) => `${capitalized(m.name)}Move`).join(" | ")};`,
    "",
  ];
}

/** The dead-end claims as a module states them: their ids in the order
 * `deadEnd` tries them, each claim alone, and the cells each holds of. */
function claimsText(
  ids: readonly string[],
  claims: readonly string[],
  witnesses: readonly string[],
): string[] {
  const claimText = claims.join("\n");
  const witnessText = witnesses.join("\n");
  return [
    "/** The description's dead-end claims, by id. */",
    `export type DeadEndId = ${ids.length === 0 ? "never" : ids.join(" | ")};`,
    "",
    "/** The claims in the order `deadEnd` tries them, the description's. */",
    `export const deadEnds: readonly DeadEndId[] = [${ids.join(", ")}];`,
    "",
    "/** Each claim alone, as the dead-end checker reads it: `deadEnd` answers",
    " * only the first that holds. */",
    `export function claims(${param("sp", claimText)}: GridSpace, ${param("cl", claimText)}: Dealt, ${param("variations", claimText)}: readonly string[]): Readonly<Record<DeadEndId, (p: Position) => boolean>> {`,
    "  return {",
    ...claims,
    "  };",
    "}",
    "",
    "/** The cells each claim holds of, as a banner outlines them: none where the",
    " * claim does not hold, or names no cell. */",
    `export function claimWitnesses(${param("sp", witnessText)}: GridSpace, ${param("cl", witnessText)}: Dealt, ${param("variations", witnessText)}: readonly string[]): Readonly<Record<DeadEndId, (p: Position) => number[]>> {`,
    "  return {",
    ...witnesses,
    "  };",
    "}",
    "",
  ];
}
