/**
 * What a board's rules carry on from the lines a hint's step draws
 * (`play.carries`): the step draws those too, so the player is not asked for
 * one step a square of something that is the rules and no deduction.
 *
 * Only what the step itself opens is carried, by a line it draws or a cross.
 * A line a carrying technique offered before the firing follows from the board
 * as it stood, and stays a step of the ladder's.
 */

import type { CellMarks } from "../../solve/cell-marks.ts";
import { PLACE } from "../../solve/describe-runtime.ts";
import { admits, type Caps, type LadderEntry } from "../../solve/ladder-runtime.ts";

/** The open elements `facts` draws a line on. */
function linesOf(m: CellMarks, facts: readonly number[], line: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < facts.length; i += 3)
    if (facts[i] === PLACE && facts[i + 2] === line && m.grid[facts[i + 1]] === 0)
      out.push(facts[i + 1]);
  return out;
}

/**
 * The carrying techniques of one walk, `ids` in the order the sentence says
 * them. Call it before a firing is taken; it returns the carrying of that
 * firing, to run after it, which draws on the marks and gives each
 * technique's lines.
 */
export function carrier(
  m: CellMarks,
  entries: readonly LadderEntry[],
  caps: Caps,
  ids: readonly string[],
  line: number,
): () => () => ReadonlyMap<string, readonly number[]> {
  const carrying = ids.flatMap((id) => {
    const entry = entries.find((e) => e.id === id);
    return entry !== undefined && admits(entry, caps) ? [entry] : [];
  });
  const offered = (entry: LadderEntry) => {
    const got = entry.run.firings(m);
    return got === "contradiction" ? [] : got;
  };
  return () => {
    const before = new Set(
      carrying.flatMap((e) => offered(e).flatMap((f) => linesOf(m, f.facts, line))),
    );
    return () => {
      const drawn = new Map<string, number[]>();
      // A carried line may carry on in turn, so go round until none is new.
      for (let more = true; more; ) {
        more = false;
        for (const entry of carrying) {
          const f = offered(entry).find((x) =>
            linesOf(m, x.facts, line).some((e) => !before.has(e)),
          );
          if (f === undefined) continue;
          const lines = linesOf(m, f.facts, line);
          drawn.set(entry.id, [...(drawn.get(entry.id) ?? []), ...lines]);
          m.applyFacts(f.facts, (i) => f.reasons[i / 3]);
          more = true;
        }
      }
      return drawn;
    };
  };
}
