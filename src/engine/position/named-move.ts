/**
 * A move of a planning game, made and read by the names its description gives
 * it. The compiled module knows a move's binders as fields; the engine is told
 * their names, so it makes and reads every move through here.
 */

/** A move of a planning game's module, which names what it does. */
export type NamedMove = { readonly move: string };

/** Binder `name` of `m`: a cell, a way, a distance. Throws where `m` has none,
 * so a name misspelled or read off another move is an error, and never a move
 * refused with no reason given. */
export function binderOf(m: object, name: string): number {
  const value = (m as Readonly<Record<string, unknown>>)[name];
  if (typeof value === "number") return value;
  throw new Error(`position: no binder ${name} in ${JSON.stringify(m)}`);
}

/** The move `move` with its `binders`, by name. */
export const namedMove = <M extends NamedMove>(
  move: string,
  binders: Readonly<Record<string, number>>,
): M =>
  // `M` is the compiled module's own union, which names held in variables
  // cannot be checked against here. The compiler holds what a description says
  // of a move to that move's binders.
  ({ move, ...binders }) as unknown as M;
