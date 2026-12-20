/**
 * A game names a tier the way its description does (`engine-difficulty`,
 * "Code names a tier by its description's name"). The compiled module's `TIER`
 * holds each tier's index by its name, so a tier the description does not
 * have is a type error; what a type cannot see is a constant that reads one
 * tier under another's name, as Tents' `DIFF_TRICKY` once held its Normal, or
 * an index written as a number. This rule refuses both.
 */
import { gameCode, type Reading, read } from "./tree.ts";

/** `const DIFF_X = rhs;`, typed or not, exported or not. */
const DECLARED = /\bconst (DIFF_[A-Z_]+)\s*(?::[^=]+)?=\s*([^;]+);/g;
/** A tier read off the compiled module, or off `searchTiers`' record. */
const FROM_TIER = /^(?:\w+\.)?TIERS?\.([a-z]+)$/;
/** A tier of another of the description's scales. */
const FROM_SCALE = /^(?:\w+\.)?SCALE\.\w+\.([a-z]+)$/;

/** What is wrong with a constant named `DIFF_<suffix>` holding `rhs`. */
function wrong(suffix: string, rhs: string): string | null {
  if (/^-?\d+$/.test(rhs)) return "an index written as a number: read it from TIER";
  const tier = FROM_TIER.exec(rhs)?.[1];
  if (tier !== undefined && tier.toUpperCase() !== suffix)
    return `holds ${tier} under another name`;
  const scaled = FROM_SCALE.exec(rhs)?.[1];
  if (scaled !== undefined && !suffix.endsWith(scaled.toUpperCase()))
    return `holds ${scaled} under another name`;
  return null;
}

function findings(file: string, text: string): { constant: string; problem: string }[] {
  return [...text.matchAll(DECLARED)].flatMap(([, constant, raw]) => {
    const rhs = raw.trim();
    const why = wrong(constant.slice("DIFF_".length), rhs);
    return why === null
      ? []
      : [{ constant, problem: `${file}: ${constant} = ${rhs}: ${why}` }];
  });
}

/** A game that is its description declares none, so the tree may hold no
 * constant for the pattern to prove itself on. */
function proveShapes(): string[] {
  const planted = [
    "const DIFF_HARD = 2;",
    "export const DIFF_TRICKY = TIER.normal;",
    "const DIFF_SET_EASY: number = SCALE.set.hard;",
    "const DIFF_EASY = TIER.easy;",
  ].join("\n");
  const found = findings("planted", planted).map((f) => f.constant);
  return found.join() === "DIFF_HARD,DIFF_TRICKY,DIFF_SET_EASY"
    ? []
    : [`of the planted constants, refused ${found.join()}`];
}

export function tierConstants(): Reading {
  // A game's own code: its compiled module and the families it plays on.
  const { files } = gameCode();
  const texts = files.map((f) => [f, read(f)] as const);
  return {
    files: files.length,
    matches: texts.flatMap(([, t]) => [...t.matchAll(DECLARED)]).length,
    problems: [
      ...proveShapes(),
      ...texts.flatMap(([f, t]) => findings(f, t).map((x) => x.problem)),
    ],
  };
}
