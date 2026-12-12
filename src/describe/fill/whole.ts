/**
 * What a click and an edit write, from the description's `play:`: each
 * button's cycle (`play.click` by button), on a board of buttons or of
 * numbers, and a dealt part played whole (`play.whole`), whose other squares
 * an edit writes by `wholeOthers` (`engine/fill/edit.ts`).
 */

import { compileExpr } from "../compile-expr.ts";
import {
  CompileError,
  type Env,
  expect,
  NUM,
  Out,
  type Val,
} from "../compile-sorts.ts";
import type { DescriptionJson, PlayJson } from "../description.ts";
import type { Expr } from "../expr.ts";
import { parse } from "../expr.ts";
import { answerEnv } from "./emit.ts";

/** Cycles by button are a board of numbers', whose press otherwise
 * selects: it goes round them outside notes alone, so its other uses of a
 * press are refused beside them. A board of buttons cycles its two values
 * (`cycle`). */
export function checkClick(p: PlayJson): void {
  if (p.buttonOrder !== undefined && p.numbers !== undefined)
    throw new CompileError(
      "play buttonOrder: the two buttons of a board of buttons, and play has `numbers`",
    );
  if (typeof p.click !== "object") return;
  if (p.numbers !== undefined) {
    for (const key of ["select", "carry", "along"] as const)
      if (p[key] !== undefined)
        throw new CompileError(
          `play click: a press goes round a cycle, and ${key} takes it`,
        );
    if (p.numbers.features !== undefined)
      throw new CompileError(
        "play click: a press goes round a cycle, and features take it",
      );
    for (const v of [...p.click.primary, ...p.click.secondary])
      if (!Number.isInteger(v) || v < 1)
        throw new CompileError(`play click: ${v} is no value a square holds`);
    const { strike } = p.click;
    if (strike !== undefined && p.click[strike.button].at(-1) !== strike.value)
      throw new CompileError(
        `play click strike: ${strike.value} is not the last value ${strike.button} goes round`,
      );
    return;
  }
  throw new CompileError(
    "play click: cycles by button are a board of numbers', whose press goes round them outside notes",
  );
}

/** A part played whole is a dealt partition's, whose parts the board holds. */
export function checkWhole(json: DescriptionJson, whole: PlayJson["whole"]): void {
  if (whole !== undefined && json.space.regions?.[whole.part] !== "dealt")
    throw new CompileError(`play whole: ${whole.part} is no dealt partition`);
}

/**
 * `wholeOthers(d)`: what the other squares of a part played whole hold once
 * one holds `d`, from `play.whole.others`, a formula of `d` alone. Nothing
 * where no part is.
 */
export function wholeOthersOf(
  others: string | null,
  env: Env,
  measured: (e: Expr) => Expr,
): string[] {
  if (others === null) return [];
  const scratch: string[] = [];
  const out = new Out(1);
  const v = compileExpr(
    measured(parse(others)),
    new Map<string, Val>([["d", { code: "d", sort: NUM }]]),
    answerEnv(env, { yes: false }, scratch),
    out,
  );
  expect(v, "num", "play whole others");
  return [
    "",
    "/** What a part played whole's other squares hold once one holds `d`. */",
    "export function wholeOthers(d: number): number {",
    ...scratch.map((s) => `  ${s}`),
    ...out.text(),
    `  return ${v.code};`,
    "}",
  ];
}
