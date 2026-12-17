import { darkValue } from "../engine/color/color-token.ts";
import { HINT_REFERENCE_COLORS } from "../engine/color/colors.ts";
import type { Scheme } from "../engine/contract/color-word.ts";
import type { MarkRole } from "../engine/contract/hint-words.ts";
import type { Color } from "../engine/contract/types.ts";

/** The color a reference's marks and words take. */
export interface ReferenceColor {
  /** As the canvas overlay and CSS take it. */
  readonly hex: string;
  /** Whether it is the color of the ink its marks are drawn in, as its role's
   * first is. */
  readonly inkOwn: boolean;
}

/** A color's value in `scheme`, as the canvas overlay and CSS take it. */
function hexIn(c: Color, scheme: Scheme): string {
  const v = scheme === "dark" ? (darkValue(c) ?? c) : c;
  return `#${v
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** The color of each reference of a hint's words in `scheme`, from its role's
 * (`HINT_REFERENCE_COLORS`; the owner, 2026-10-19: "I can't imagine any
 * situation when we'd not want the colors to be distinct"). `null` for a
 * reference that names no marks. References that name the same marks
 * ("here" … "this") share one. Told by the marks named
 * (`EngineCore.hintReferenceNames`), never by the pixels measured: a zoomed
 * canvas shows some of the marks, and a color must not change as the board is
 * panned. */
export function referenceColors(
  names: readonly string[],
  roles: readonly MarkRole[],
  scheme: Scheme,
): readonly (ReferenceColor | null)[] {
  const colors: (ReferenceColor | null)[] = [];
  const taken: Partial<Record<MarkRole, number>> = {};
  names.forEach((name, i) => {
    const same = names.indexOf(name);
    const role = roles[i] ?? "outline";
    const pool = HINT_REFERENCE_COLORS[role];
    const next = taken[role] ?? 0;
    if (!name) colors.push(null);
    else if (same < i) colors.push(colors[same]);
    else {
      const at = next % pool.length;
      colors.push({ hex: hexIn(pool[at], scheme), inkOwn: at === 0 });
      taken[role] = next + 1;
    }
  });
  return colors;
}
