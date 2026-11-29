/**
 * What the engine deals a planning game's board from (`deal.relations` and
 * `deal.scramble`, `engine/position/deal.ts`): where each dealt relation's
 * sets come from, and the moves that scramble the finished board.
 */

import { compileExpr } from "./compile-expr.ts";
import { body, param, parsed } from "./compile-position-code.ts";
import type { MoveBinders } from "./compile-position-play.ts";
import { CompileError, type Env, expect, type Sort, show } from "./compile-sorts.ts";
import {
  assignedLayers,
  type PlanningApplied,
  type RelationSourceJson,
} from "./description.ts";
import type { SettingOut } from "./fill/settings.ts";

const CELL: Sort = { k: "elem", e: "cell" };

/** The sources of relation `name` in order, and the ruleset setting that
 * chooses among them: one for each of its choices, under its name. */
function sourcesOf(
  name: string,
  how: NonNullable<NonNullable<PlanningApplied["json"]["deal"]>["relations"]>[string],
  settings: readonly SettingOut[],
): { by: string | null; sources: RelationSourceJson[] } {
  if (how === undefined) throw new CompileError(`deal relations ${name}: no source`);
  if (typeof how === "string" || !("by" in how)) return { by: null, sources: [how] };
  const { by, from } = how;
  const s = settings.find((x) => x.id === by);
  if (s?.kind !== "choice" || s.gives !== "ruleset")
    throw new CompileError(`deal relations ${name}: ${by} gives no ruleset`);
  for (const choice of Object.keys(from))
    if (!s.choices.some((c) => c.name === choice))
      throw new CompileError(`deal relations ${name}: ${by} has no choice ${choice}`);
  return {
    by,
    sources: s.choices.map((c) => {
      if (!Object.hasOwn(from, c.name))
        throw new CompileError(`deal relations ${name}: no source for ${c.name}`);
      return from[c.name];
    }),
  };
}

/**
 * `scramble` and `relations`, or nothing where the description has no
 * `deal.scramble`. Refused where the deal leaves anything the board holds
 * unmade: a relation with no source, a table, or a layer no move assigns.
 */
export function positionDealBlock(
  applied: PlanningApplied,
  moves: readonly MoveBinders[],
  settings: readonly SettingOut[],
  env: Env,
): string[] {
  const { game, deal, position, space } = applied.json;
  const made = deal?.relations ?? {};
  if (deal?.scramble === undefined) {
    if (deal?.relations !== undefined)
      throw new CompileError("deal relations: and no scramble deals the start");
    return [];
  }
  const [[move, odds]] = Object.entries(deal.scramble);
  if (!moves.some((m) => m.name === move))
    throw new CompileError(`deal scramble: no move ${move}`);
  const assigned = assignedLayers(applied);
  for (const layer of Object.keys(position))
    if (!assigned.has(layer))
      throw new CompileError(`deal scramble: ${layer}, which no move assigns`);
  for (const table of Object.keys(space.tables ?? {}))
    throw new CompileError(`deal: nothing makes the table ${table}`);
  const dealt = Object.keys(space.relations ?? {});
  for (const name of dealt)
    if (!Object.hasOwn(made, name))
      throw new CompileError(`deal relations: nothing makes ${name}`);
  for (const name of Object.keys(made))
    if (!dealt.includes(name))
      throw new CompileError(`deal relations: no relation ${name}`);

  // A source is read before there is a board: the grid's geometry alone.
  const bare: Env = {
    ...env,
    position: new Map(),
    relations: new Set(),
    tables: new Map(),
    sizes: { names: new Set(), read: new Set() },
  };
  /** `src` as a function of cell `over` to a set of cells. */
  const cells = (where: string, src: string, over: string): string => {
    const lines = body(bare, 3, (out) => {
      const scope = new Map([[over, { code: `v_${over}`, sort: CELL }]]);
      const v = compileExpr(parsed(game, where, src), scope, bare, out);
      if (v.sort.k !== "set" || v.sort.of.k !== "elem" || v.sort.of.e !== "cell")
        throw new CompileError(`${where}: a set of cells, and this is ${show(v.sort)}`);
      out.emit(`return ${v.code};`);
    });
    return `(${param(`v_${over}`, lines.join("\n"))}: number) => {\n${lines.join("\n")}\n    }`;
  };
  const lines = body(bare, 1, (out) => {
    const entries = Object.entries(made).map(([name, how]) => {
      const { by, sources } = sourcesOf(name, how, settings);
      const where = `deal relations ${name}`;
      const each = sources.map((s) => {
        if (typeof s === "string") return `{ each: ${cells(where, s, "c")} }`;
        const add = compileExpr(
          parsed(game, `${where} add`, s.add),
          new Map(),
          bare,
          out,
        );
        expect(add, "num", `${where} add`);
        return `{
      grow: ${cells(`${where} grow`, s.grow, "c")},
      beside: ${cells(`${where} beside`, s.beside, "d")},
      within: ${cells(`${where} within`, s.within, "c")},
      add: ${add.code},
      distinct: ${s.distinct === true},
    }`;
      });
      return `${name}: { by: ${JSON.stringify(by)}, sources: [${each.join(", ")}] }`;
    });
    out.emit(`return { ${entries.join(", ")} };`);
  });
  return [
    "/** The start the engine deals: its move, played with these odds. */",
    `export const scramble = ${JSON.stringify({ move, odds })} as const;`,
    "",
    "/** How the engine makes each relation the board deals. */",
    `export function relations(${param("sp", lines.join("\n"))}: GridSpace): Readonly<Record<string, RelationDeal>> {`,
    ...lines,
    "}",
    "",
  ];
}
