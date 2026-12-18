/**
 * The words of a description as a tree: a clause is literal words and slots,
 * and a slot's words are clauses of their own. `engine/hint/stated-clauses.ts`
 * says what each slot means and parses the notation; {@link printClause}
 * writes it, which is what a compiled module holds.
 */

/** One piece of a clause: literal words, or a slot. */
export type Piece =
  | { text: string }
  | {
      /** The word or term; with a role, the term a reference is over, or `""`
       * for the role's own marks. */
      name: string;
      role: string | null;
      /** A reference's forms: one, or one and several. */
      words: Piece[][] | null;
      /** Set on a reference whose words claim what the board does not show:
       * one fact, or one of each element (`hint-words.ts`'s `Derived`). */
      derived?: "fact" | "each";
    };

export type Clause = Piece[];

/** A slot as the notation writes it. The forms of a count are told from a
 * reference's by having no role of their own in the text. */
function printSlot(p: Extract<Piece, { name: string }>): string {
  const head = [
    p.derived === undefined ? "" : p.derived === "each" ? "derived each" : "derived",
    p.role === null || p.role === "count" ? "" : p.role,
    p.name,
  ]
    .filter((w) => w !== "")
    .join(" ");
  if (p.words === null) return `{${head}}`;
  return `{${head}: ${p.words.map(printClause).join(" | ").trim()}}`;
}

export const printClause = (clause: readonly Piece[]): string =>
  clause.map((p) => ("text" in p ? p.text : printSlot(p))).join("");

const isPiece = (p: unknown): boolean => {
  if (typeof p !== "object" || p === null) return false;
  if ("text" in p) return typeof p.text === "string";
  return "name" in p && "role" in p && "words" in p;
};

/** Whether `x` is a parsed clause, told by its shape. */
export const isClause = (x: unknown): x is Clause =>
  Array.isArray(x) && x.length > 0 && x.every(isPiece);
