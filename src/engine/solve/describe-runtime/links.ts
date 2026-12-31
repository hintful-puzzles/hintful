/** The groups of points the marks link, kept over the marks with a sum of
 * a term over each group (`describe-runtime.ts`). */

import type { GridSpace } from "../../board/space/space.ts";
import { nextWalk } from "../../board/space/space-kept.ts";
import { keptCheck, keptReadChecked } from "./checks.ts";
import type { Marks } from "./marks.ts";
import { mergeSorted } from "./sets.ts";

/**
 * A sum over a group of points of what `term` gives each, kept at the
 * group's root: added together as two groups join, and moved by the change
 * in a point's term as a placement touches it. A term reads the marks only
 * at the squares round its point, so a placement changes only its own
 * square's points' terms.
 */
export type LinkTerm<C> = (b: Marks, sp: GridSpace, cl: C, q: number) => number;

interface LinkSum {
  term: unknown;
  cl: unknown;
  at: (q: number) => number;
  /** Each point's term, and each root's sum. */
  value: Float64Array;
  sum: Float64Array;
}

/** The groups of points a set of marks' diagonals join, as a union-find, as
 * far as the marks' log has been read in one epoch of them. */
class LinkGroups {
  private read: number;
  private readonly parent: Int32Array;
  readonly size: Int32Array;
  /** The diagonal each square was joined at, 0 for none. */
  private readonly joined: Int8Array;
  /** Every group's points by its root, once listed. */
  private members: Map<number, number[]> | null = null;
  /** The sums kept over the groups. */
  readonly sums: LinkSum[] = [];

  /** Joined afresh from `b`'s grid. */
  constructor(
    readonly sp: GridSpace,
    private readonly b: Marks,
    private readonly epoch: number,
  ) {
    this.read = b.log.length;
    const n = sp.points.length;
    this.parent = Int32Array.from({ length: n }, (_, i) => i);
    this.size = new Int32Array(n).fill(1);
    this.joined = new Int8Array(sp.cells.length);
    for (const c of sp.cells) this.join(c);
  }

  root(i: number): number {
    const { parent } = this;
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }

  /** Join square `c`'s points as its diagonal does, merging the groups' lists
   * and sums into the larger group's. False where the square was joined at
   * the other diagonal, which the marks have taken back. */
  private join(c: number): boolean {
    const raw = this.b.grid[c];
    const v = raw === 1 || raw === 2 ? raw : 0;
    const was = this.joined[c];
    if (v === was) return true;
    if (was !== 0) return false;
    this.joined[c] = v;
    const ps = this.sp.cellPoints[c];
    let p = this.root(v === 1 ? ps[0] : ps[1]);
    let q = this.root(v === 1 ? ps[3] : ps[2]);
    if (p === q) return true;
    if (this.size[p] > this.size[q]) [p, q] = [q, p];
    this.parent[p] = q;
    this.size[q] += this.size[p];
    // A list handed out stays as it was, since a technique may place while it
    // reads one, so the joined group's is a new list, in point order as a
    // listing from scratch gives it.
    const { members } = this;
    if (members !== null) {
      members.set(q, mergeSorted(members.get(q) ?? [], members.get(p) ?? []));
      members.delete(p);
    }
    for (const s of this.sums) s.sum[q] += s.sum[p];
    return true;
  }

  /** Move each kept sum by the change in the terms of square `c`'s points. */
  private touch(c: number): void {
    for (const s of this.sums)
      for (const q of this.sp.cellPoints[c]) {
        const now = s.at(q);
        s.sum[this.root(q)] += now - s.value[q];
        s.value[q] = now;
      }
  }

  /** Read the cells placed since the groups were last read, as the
   * hand-written solver kept them: a placement joins at most two groups.
   * False where the groups are of another space or epoch, or a square has
   * lost or changed its diagonal. */
  catchUp(sp: GridSpace): boolean {
    const { log } = this.b;
    if (sp !== this.sp || this.b.epoch !== this.epoch) return false;
    for (; this.read < log.length; this.read++) {
      const c = log[this.read];
      if (!this.join(c)) return false;
      this.touch(c);
    }
    return true;
  }

  of(k: number): readonly number[] {
    if (this.members === null) {
      this.members = new Map();
      for (const p of this.sp.points) {
        const r = this.root(p);
        const group = this.members.get(r);
        if (group === undefined) this.members.set(r, [p]);
        else group.push(p);
      }
    }
    return this.members.get(this.root(k)) ?? [];
  }
}

/** The key {@link LinkGroups} is kept under in `Marks.kept`. */
const LINKS = Symbol("links");

/** The groups of points the diagonals `b` holds join, up to date. */
function linkGroups(sp: GridSpace, b: Marks): LinkGroups {
  let groups = b.kept.get(LINKS) as LinkGroups | undefined;
  if (groups === undefined || !groups.catchUp(sp)) {
    groups = new LinkGroups(sp, b, b.epoch);
    b.kept.set(LINKS, groups);
  }
  if (keptCheck) checkLinked(groups, b);
  return groups;
}

/** {@link linked} on the marks' own values, outside any supposition: the
 * groups are kept up to date a placement, not walked each read. */
export function linkedOf(sp: GridSpace, b: Marks, k: number): readonly number[] {
  if (k < 0) return [];
  return linkGroups(sp, b).of(k);
}

/** The sum of `term` over {@link linkedOf}`(k)`, kept as the groups are
 * (0 where `k` is no point). */
export function linkedSum<C>(
  sp: GridSpace,
  b: Marks,
  cl: C,
  term: LinkTerm<C>,
  k: number,
): number {
  if (k < 0) return 0;
  const groups = linkGroups(sp, b);
  let s = groups.sums.find((x) => x.term === term && x.cl === cl);
  if (s === undefined) {
    const n = sp.points.length;
    const at = (q: number): number => term(b, sp, cl, q);
    s = { term, cl, at, value: new Float64Array(n), sum: new Float64Array(n) };
    for (const q of sp.points) {
      s.value[q] = at(q);
      s.sum[groups.root(q)] += s.value[q];
    }
    groups.sums.push(s);
  }
  return s.sum[groups.root(k)];
}

/** Whether `q` is in {@link linkedOf}`(k)`. */
export function linkedWith(sp: GridSpace, b: Marks, q: number, k: number): boolean {
  if (k < 0 || q < 0) return false;
  const groups = linkGroups(sp, b);
  return groups.root(q) === groups.root(k);
}

/**
 * The groups of points the diagonals `value` reads join, for reading one
 * grid many times (an answer check): `of(k)` is {@link linked}`(k)`, each
 * group listed once it is read.
 */
export function pointGroups(
  sp: GridSpace,
  value: (c: number) => number,
): { of(k: number): readonly number[] } {
  const parent = Int32Array.from(sp.points, (_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (const c of sp.cells) {
    const v = value(c);
    if (v !== 1 && v !== 2) continue;
    const ps = sp.cellPoints[c];
    parent[root(v === 1 ? ps[0] : ps[1])] = root(v === 1 ? ps[3] : ps[2]);
  }
  let members: Map<number, number[]> | null = null;
  return {
    of(k) {
      if (k < 0) return [];
      if (members === null) {
        members = new Map();
        for (const p of sp.points) {
          const r = root(p);
          const group = members.get(r);
          if (group === undefined) members.set(r, [p]);
          else group.push(p);
        }
      }
      return members.get(root(k)) ?? [];
    },
  };
}

/**
 * `linked(k)`: `k` and the points joined to it by the diagonals the cells
 * hold, in reading order. `value` reads a cell's value, `-1` where it has
 * none.
 */
export function linked(
  sp: GridSpace,
  value: (c: number) => number,
  k: number,
): readonly number[] {
  if (k < 0) return [];
  const walk = nextWalk(sp.kept.pointWalk, sp.points.length);
  const met = sp.kept.pointWalk.reached;
  const out = [k];
  met[k] = walk;
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    for (const c of sp.pointCells[p]) {
      const v = value(c);
      const at = sp.cellPoints[c].indexOf(p);
      if (v !== (at === 0 || at === 3 ? 1 : 2)) continue;
      const q = sp.cellPoints[c][3 - at];
      if (met[q] === walk) continue;
      met[q] = walk;
      out.push(q);
    }
  }
  return out.length > 1 ? out.sort((a, b) => a - b) : out;
}

/** The linked groups and their sums, against the marks' groups made afresh. */
function checkLinked(groups: LinkGroups, b: Marks): void {
  const { sp } = groups;
  const fresh = pointGroups(sp, (c) => b.value(c));
  for (const p of sp.points) {
    const want = fresh.of(p);
    for (const q of want)
      if (groups.root(q) !== groups.root(p))
        throw new Error(`kept linked groups: point ${q} is not with ${p}`);
    if (groups.size[groups.root(p)] !== want.length)
      throw new Error(`kept linked groups: point ${p}'s group is not [${want}]`);
    if (want[0] !== p) continue;
    for (const s of groups.sums) {
      const sum = want.reduce((t, q) => t + s.at(q), 0);
      if (s.sum[groups.root(p)] !== sum)
        throw new Error(
          `kept linked sum: point ${p}'s group sums ${s.sum[groups.root(p)]}, not ${sum}`,
        );
    }
  }
  keptReadChecked();
}
