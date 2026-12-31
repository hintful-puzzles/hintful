/**
 * A probed clue kind (`clues.<kind>.probed`): what the compiled module says of
 * it, and what a board must be to hold one (`engine/fill/probe/probe.ts`).
 */

import { CompileError, moduleJson } from "../compile-sorts.ts";
import type { Description, DescriptionJson } from "../description.ts";
import { segmentNames } from "./id-checks.ts";
import { probedKinds } from "./probed-kinds.ts";

type Refuse = (why: string) => never;
type Stated = NonNullable<NonNullable<DescriptionJson["clues"]>[string]["probed"]>;
type ClueKind = NonNullable<ReturnType<Description["clueKinds"]["get"]>>;

/** `probed`, the probed kind as the engine plays it; nothing where the
 * description states none. */
export function probedOf(json: DescriptionJson, d: Description): string[] {
  const [kind, ...more] = probedKinds(json);
  if (kind === undefined) {
    if (json.play?.check !== undefined)
      throw new CompileError("play check: no clue is probed to show a wrong one");
    return [];
  }
  const refuse = (why: string): never => {
    throw new CompileError(`clue ${kind}: probed, ${why}`);
  };
  if (more.length > 0) refuse(`and so is ${more[0]}: a board probes one kind`);
  if (json.freedom.kind !== "query") refuse("and freedom is not query");
  if (json.id?.some((seg) => "held" in seg) !== true)
    refuse("and no id holds the answer it reveals");
  if (json.id?.some((seg) => segmentNames(seg).includes(kind)))
    refuse("and id writes it");
  const clue = d.clueKinds.get(kind);
  const stated = json.clues?.[kind].probed ?? refuse("with nothing stated");
  if (json.play?.check !== undefined && stated.row !== undefined)
    refuse("by rows, which takes no check");
  if (clue?.at === "board") return probedByRows(json, kind, clue, stated, refuse);
  return probedAtSquare(json, d, kind, clue ?? null, stated, refuse);
}

/** A kind at the board, probed by rows: a row is written whole and scored,
 * and the status line says what it broke. */
function probedByRows(
  json: DescriptionJson,
  kind: string,
  clue: ClueKind,
  stated: Stated,
  refuse: Refuse,
): string[] {
  const { row, limit, does } = stated;
  if (row === undefined || limit === undefined)
    refuse("at the board, with no row and limit");
  if (json.sizes[limit as string] === undefined) refuse(`and ${limit} is no size`);
  if (Object.values(json.marks ?? {}).some((m) => m.full === true))
    refuse("by rows, whose notes are dealt full, and `full` would place a value");
  if (json.play?.hintNotes !== undefined)
    refuse("by rows, whose notes are dealt full, so no square has none");
  const { says, dug, twins, opens, floods, chords, trap } = stated;
  if ([says, dug, twins, opens, floods, chords, trap].some((x) => x !== undefined))
    refuse("at the board, which takes rows and no more");
  const fields = [...clue.fields.keys()].filter((f) => f !== row);
  const { called, refused, blank, tallies, suggests, places } = stated;
  checkRowScore(clue, stated, fields, refuse);
  if (blank !== undefined && json.variations?.[blank] === undefined)
    refuse(`blank under ${blank}, which is no variation`);
  if (called === undefined) refuse("at the board, with no called");
  checkRowWords(json, refused, refuse);
  return probedLines({
    kind,
    does,
    row,
    limit,
    fields,
    called,
    refused,
    blank,
    tallies,
    suggests,
    places,
  });
}

/** How a row is scored: by its one field at cells (`places`), or by the
 * fit a row's words suggest. */
function checkRowScore(
  clue: ClueKind,
  stated: Stated,
  fields: readonly string[],
  refuse: Refuse,
): void {
  const { tallies, suggests, places } = stated;
  if (places !== undefined) {
    const by = clue.fields.get(places);
    if (by === undefined || by.at !== "cell" || by.list || fields.length !== 1)
      refuse(`scored by place, and ${places} is not its one field at cells`);
    if (tallies === true) refuse("scored by place, which its hint lists no rows by");
  }
  if (suggests === undefined) refuse("at the board, with no suggests");
  // Rows of words are counted always, and may suggest one that cannot win.
  const { fits, split } = suggests as { fits?: unknown; split?: unknown };
  if (
    places === undefined
      ? fits === undefined || split !== undefined
      : split === undefined || fits !== undefined
  )
    refuse(
      places === undefined
        ? "with suggests needing fits, and no split"
        : "scored by place, with suggests needing split, and no fits",
    );
}

/** What a row may break, and so what the status line must say of it: each
 * rule's words in `refused`, and no words for what is no rule. */
function checkRowWords(
  json: DescriptionJson,
  refused: Stated["refused"],
  refuse: Refuse,
): void {
  // A variation's rule is named under it, as a violation names it.
  const rules = [
    ...Object.keys(json.rules ?? {}),
    ...Object.entries(json.variations ?? {}).flatMap(([name, v]) =>
      Object.keys(v.add?.rules ?? {}).map((r) => `${name}.${r}`),
    ),
  ];
  const units = json.space?.units ?? [];
  if (units.length > 0) refuse("by rows, on a board with units");
  // A rule with breach labels says its words by them, which name what broke it.
  const unsaid = rules.filter(
    (r) => refused?.[r] === undefined && json.breaches?.[r] === undefined,
  );
  if (unsaid.length > 0) refuse(`with no words in refused for ${unsaid[0]}`);
  const unstated = Object.keys(refused ?? {}).filter((r) => !rules.includes(r));
  if (unstated.length > 0) refuse(`refused says ${unstated[0]}, which is no rule`);
}

/** A number at a slot or a cell, probed a square at a time. */
function probedAtSquare(
  json: DescriptionJson,
  d: Description,
  kind: string,
  clue: ClueKind | null,
  stated: Stated,
  refuse: Refuse,
): string[] {
  const byRows = [
    stated.row,
    stated.limit,
    stated.called,
    stated.refused,
    stated.blank,
    stated.tallies,
    stated.suggests,
    stated.places,
  ];
  if (byRows.some((x) => x !== undefined))
    refuse("by rows, which only a kind at the board is");
  if ((clue?.at !== "slot" && clue?.at !== "cell") || clue.per || clue.list)
    refuse("which only a number at a slot or a cell is, or a clue at the board");
  if (json.play?.done?.[kind] !== undefined)
    refuse("and marked done, which it cannot be");
  if (json.play?.numbers !== undefined || d.answerSort !== "cell")
    refuse("on a board whose squares are not clicked, which alone takes a probe");
  const { does, twins, says, dug, opens, floods, chords, trap } = stated;
  if (clue?.at === "cell") checkCellProbe(json, stated, refuse);
  else checkSlotProbe(json, stated, refuse);
  return probedLines({ kind, does, says, dug, twins, opens, floods, chords, trap });
}

/** A number at a cell opens what is under it: `opens` the primary value
 * and `play.blank` the other, with a trap and what is dug. */
function checkCellProbe(json: DescriptionJson, stated: Stated, refuse: Refuse): void {
  const { twins, says, dug, opens, chords, trap } = stated;
  const { primary, blank, check } = json.play ?? {};
  if (opens === undefined || opens !== primary)
    refuse("at a cell, and opens is not play.primary");
  if (blank === undefined || blank === opens)
    refuse("at a cell, and play.blank is not the other value");
  if (chords !== undefined && json.play?.secondary !== blank)
    refuse("chords, and play.secondary does not mark the other value");
  if (says !== undefined || twins !== undefined || check !== undefined)
    refuse("at a cell, which takes no says, twins or check");
  if (dug === undefined) refuse("at a cell, with no dug");
  if (trap === undefined) refuse("at a cell, with no trap");
}

/** A number at a slot says what is there, and opens nothing. */
function checkSlotProbe(json: DescriptionJson, stated: Stated, refuse: Refuse): void {
  const { says, dug, opens, floods, chords, trap } = stated;
  if (says === undefined) refuse("at a slot, with no says");
  if (
    opens !== undefined ||
    floods !== undefined ||
    chords !== undefined ||
    dug !== undefined ||
    trap !== undefined
  )
    refuse("at a slot, which opens nothing");
  if ((says?.check !== undefined) !== (json.play?.check !== undefined))
    refuse("and says.check is for a checked board, which states it");
}

const probedLines = (probed: object): string[] => [
  "",
  "/** The clue kind the player uncovers a clue at a time (`fill/probe.ts`). */",
  `export const probed = ${moduleJson(probed)} as const;`,
];
