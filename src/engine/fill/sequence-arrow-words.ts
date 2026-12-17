/**
 * What a numbered-path step says of the arrows: an arrow's line, the premises
 * a square is near or too far from, and the missing numbers that point at it.
 */

import type { Sentence } from "../contract/hint-words.ts";
import { NARRATION_LIMIT } from "../contract/wording-rules.ts";
import { NOWHERE } from "./sequence.ts";
import type { RuledOut } from "./sequence-arrows.ts";
import {
  lineKind,
  lineSquares,
  type PathRead,
  type Premise,
} from "./sequence-premises.ts";
import type { SequenceSteps, SequenceVoice } from "./sequence-words.ts";

type Steps = SequenceSteps<number>;

/** An arrow's line as a step's terms and marks name it: its shape, the arrow
 * outlined and the line striped; none where `arrow` is `NOWHERE`. */
export function lineOf(b: PathRead, arrow: number) {
  return arrow === NOWHERE
    ? { shape: "row" as const, arrow: [], line: [] }
    : {
        shape: lineKind(b.f, arrow),
        arrow: [arrow],
        line: lineSquares(b.f, arrow),
      };
}

/** A premise as a sentence names it: a placed number, or a missing one's arrow
 * and its striped line. */
function targetOf(b: PathRead, p: Premise): Steps["tooFar"]["terms"]["to"] {
  if (p.arrow === null)
    return {
      step: "nearPlaced",
      said: { terms: { m: p.m }, marks: { outline: { at: [p.cell] } } },
    };
  const { shape, arrow, line } = lineOf(b, p.arrow);
  return {
    step: "nearLine",
    said: {
      terms: { m: p.m, shape },
      marks: { outline: { arrow }, stripes: { line } },
    },
  };
}

/** "a step of 11's row and 13's row and 3 steps of 20": the premises, those of
 * one distance sharing it. */
export function nearClauses(
  b: PathRead,
  ps: readonly Premise[],
): Steps["lines"]["terms"]["near"] {
  const groups: { d: number; ps: Premise[] }[] = [];
  for (const p of [...ps].sort((x, y) => x.d - y.d)) {
    const g = groups.at(-1);
    if (g && g.d === p.d) g.ps.push(p);
    else groups.push({ d: p.d, ps: [p] });
  }
  return groups.map((g) => ({
    step: "near",
    said: { terms: { d: g.d, targets: g.ps.map((p) => targetOf(b, p)) } },
  }));
}

/** A missing number that could stand on a square, by its outlined arrow
 * (`NOWHERE` where it has none). */
const pointerClause = (
  m: number,
  arrow: number,
): Steps["pointers"]["terms"]["all"][number] =>
  arrow === NOWHERE
    ? { step: "loose", said: { terms: { m } } }
    : {
        step: "pointer",
        said: { terms: { m }, marks: { outline: { arrow: [arrow] } } },
      };

/** The sentence a pointers firing says: of the missing numbers, only `n` and
 * those of `ruledOut` can stand at `at` (their arrows point there, or they
 * have none), and each of `ruledOut` is too far from what it must be near. As
 * much is named as fits at a glance. */
export function pointersSentence(
  speak: SequenceVoice,
  b: PathRead,
  at: readonly number[],
  n: number,
  ruledOut: readonly RuledOut[],
): Sentence {
  const own = b.arrows[n];
  const out = ruledOut.map((o) => ({
    m: o.m,
    arrow: o.arrowless ? NOWHERE : b.arrows[o.m],
    by: o.by,
  }));
  const all = [...out, { m: n, arrow: own }]
    .sort((x, y) => x.m - y.m)
    .map((o) => pointerClause(o.m, o.arrow));
  const why = (named: boolean): Steps["pointers"]["terms"]["why"] =>
    out.map((o, k) => ({
      step: k === 0 ? "tooFar" : "alsoFar",
      said: {
        terms: {
          who: named
            ? pointerClause(o.m, o.arrow)
            : { step: "named", said: { terms: { m: o.m } } },
          to: targetOf(b, o.by),
        },
      },
    }));
  const say = (form: number, named: boolean) =>
    speak.sentence("pointers", {
      ring: at,
      terms: {
        n,
        rivals: out.length,
        form,
        // A number without an arrow points nowhere, so it "could go" here.
        loose: own === NOWHERE || out.some((o) => o.arrow === NOWHERE),
        all,
        why: why(named),
      },
      marks: {
        outline: {
          own: own === NOWHERE ? [] : [own],
          placed: out.flatMap((o) => (o.by.arrow === null ? [o.by.cell] : [])),
        },
        stripes: {
          lines: out.flatMap((o) =>
            o.by.arrow === null ? [] : lineSquares(b.f, o.by.arrow),
          ),
        },
      },
    });
  for (const [form, named] of [
    [0, false],
    [1, true],
  ] as const) {
    const said = say(form, named);
    if (said.text.length <= NARRATION_LIMIT) return said;
  }
  // Too many to name each reason at a glance: they are drawn instead.
  return say(2, false);
}
