/**
 * A description's errors, and where in its file each part of it was written.
 * Nothing past the loader holds the file's text, so the loader registers each
 * node it hands on (`written`), the compiler blames an error on the node it
 * was reading (`blaming`), and the position is worked out only when asked.
 */

import { type Document, isScalar, type LineCounter, Scalar } from "yaml";

/** A description as it was written. */
export interface Source {
  /** Its path from the repository's root. */
  readonly file: string;
  readonly text: string;
  readonly doc: Document;
  readonly lines: LineCounter;
}

/** A node of a loaded description. */
export interface Origin {
  readonly source: Source;
  /** Where it is in the document as the loader leaves it. */
  readonly path: readonly string[];
}

export interface Position {
  readonly line: number;
  readonly col: number;
}

/**
 * `path`, of a node of the loaded document, as the path it was written at:
 * the loader's rewrites (`load.ts`) add and move nodes. `null` where nothing
 * written answers to it, so that no wrong line is ever named.
 */
function writtenPath(
  { doc }: Source,
  path: readonly string[],
): readonly string[] | null {
  const has = (p: readonly string[]): boolean => doc.getIn(p, true) !== undefined;
  // A technique placed as a kind of rule: all of it is the placement.
  for (let i = 1; i < path.length; i++) {
    const at = path.slice(0, i + 1);
    if (path[i - 1] === "techniques" && doc.hasIn([...at, "kind"])) return at;
  }
  if (has(path)) return path;
  const [head, name, ...rest] = path;
  // A break clause's formula, put in `define`.
  if (head === "define" && has(["breaks", name]))
    return ["breaks", name, "when", ...rest];
  // What `given: [value]` states.
  if ((head === "clues" && name === "given") || (head === "play" && name === "dealt"))
    return has(["given"]) ? ["given"] : null;
  return null;
}

/**
 * Where `offset` of the string `value` is in `source`, the text of the scalar
 * that states it from `start`: its characters that are not spaces, in order,
 * since a folded or quoted scalar changes only its spaces and line breaks.
 * `null` where an escape breaks that.
 */
function within(
  source: string,
  start: number,
  value: string,
  offset: number,
): number | null {
  const before = value.slice(0, offset).replace(/\s/g, "").length;
  let seen = 0;
  let last = start;
  for (let i = start; i < source.length; i++) {
    if (/\s/.test(source[i])) continue;
    if (seen === before) {
      const next = value.slice(offset).trimStart()[0];
      return next === undefined || next === source[i] ? i : null;
    }
    seen++;
    last = i;
  }
  return seen === before ? last + 1 : null;
}

/**
 * The line and column `origin` was written at; with `inside`, of that
 * character of the string it states, where the file states that very string.
 */
export function position(
  { source, path }: Origin,
  inside: { readonly text: string; readonly offset: number } | null = null,
): Position | null {
  const found = writtenPath(source, path);
  if (found === null) return null;
  const node = source.doc.getIn(found, true) as
    | { range?: [number, number, number] }
    | undefined;
  const range = node?.range;
  if (range === undefined) return null;
  let at = range[0];
  if (inside !== null && isScalar(node) && node.value === inside.text) {
    const slice = source.text.slice(0, range[1]);
    const start =
      node.type === Scalar.BLOCK_FOLDED || node.type === Scalar.BLOCK_LITERAL
        ? slice.indexOf("\n", at) + 1
        : node.type === Scalar.QUOTE_DOUBLE || node.type === Scalar.QUOTE_SINGLE
          ? at + 1
          : at;
    at = within(slice, start, inside.text, inside.offset) ?? at;
  }
  const { line, col } = source.lines.linePos(at);
  return { line, col };
}

/**
 * A fault of a description, as its writer can act on it. Its message is what
 * is wrong until the error is placed, and `file:line:col: /path: what` after.
 */
export class SourceError extends Error {
  readonly #what: string;
  #placed = false;

  constructor(what: string) {
    super(what);
    this.#what = what;
  }

  /** Whether something has said where it is. */
  get placed(): boolean {
    return this.#placed;
  }

  #say(message: string): this {
    this.#placed = true;
    this.message = message;
    return this;
  }

  /** At the node `origin`, and with `inside` at that character of its formula. */
  at(
    origin: Origin,
    inside: { readonly text: string; readonly offset: number } | null = null,
  ): this {
    const { file } = origin.source;
    const found = position(origin, inside);
    const where = found === null ? file : `${file}:${found.line}:${found.col}`;
    return this.#say(`${where}: /${origin.path.join("/")}: ${this.#what}`);
  }

  /** At a position the YAML parser gave. */
  atPosition(file: string, { line, col }: Position): this {
    return this.#say(`${file}:${line}:${col}: ${this.#what}`);
  }

  /** In `file`, where nothing nearer has been said. */
  inFile(file: string): this {
    return this.#placed ? this : this.#say(`${file}: ${this.#what}`);
  }
}

/** A description's file does not state a description. */
export class DescriptionError extends SourceError {}

/** A description does not compile. */
export class CompileError extends SourceError {}

/** Several faults of one run. */
export class SourceErrors extends Error {
  readonly errors: readonly SourceError[];
  constructor(errors: readonly SourceError[]) {
    super(errors.map((e) => e.message).join("\n"));
    this.errors = errors;
  }
}

const origins = new WeakMap<object, Origin>();
const texts = new WeakMap<object, string>();

/** `node` was written at `origin`. */
export function written(node: object, origin: Origin): void {
  origins.set(node, origin);
}

/** `tree` was parsed from `text`. */
export function parsedFrom(tree: object, text: string): void {
  texts.set(tree, text);
}

/** The string `tree` was parsed from, after the loader's rewrites. */
export const textOf = (tree: object): string | null => texts.get(tree) ?? null;

export const originOf = (node: object): Origin | null => origins.get(node) ?? null;

/** `to`, made from `from`, was written where it was. */
export function inherit<T extends object>(to: T, from: object): T {
  const origin = origins.get(from);
  if (origin !== undefined && !origins.has(to)) origins.set(to, origin);
  return to;
}

/** Blame `error` on `node`, unless something nearer the fault already has. */
export function blame(error: unknown, node: object): void {
  if (!(error instanceof SourceError) || error.placed) return;
  const origin = originOf(node);
  if (origin !== null) error.at(origin);
}

/** `read()`, its errors blamed on `node`. */
export function blaming<T>(node: object, read: () => T): T {
  try {
    return read();
  } catch (error) {
    blame(error, node);
    throw error;
  }
}

/** Each of `items` as `make` makes it, every one tried: the faults of all of
 * them are thrown together. Any other error is the compiler's own. */
export function gather<T, U>(items: readonly T[], make: (item: T) => U): U[] {
  const out: U[] = [];
  const errors: SourceError[] = [];
  for (const item of items) {
    try {
      out.push(make(item));
    } catch (error) {
      if (error instanceof SourceErrors) errors.push(...error.errors);
      else if (error instanceof SourceError) errors.push(error);
      else throw error;
    }
  }
  throwAll(errors);
  return out;
}

/** Throw what a walk gathered: one fault as itself. */
export function throwAll(errors: readonly SourceError[]): void {
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new SourceErrors(errors);
}
