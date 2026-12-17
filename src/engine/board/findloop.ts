/**
 * Loop/bridge finding in undirected graphs (upstream `findloop.c`): Tarjan's
 * bridge-finding algorithm, in the non-recursive doubly-linked-list variant
 * credited to
 * https://mathstodon.xyz/@abacabadabacaba@infosec.exchange/113113280480134188.
 *
 * A bridge is an edge whose removal would disconnect its component; an edge
 * is part of a loop exactly when it is *not* a bridge. Deterministic and
 * RNG-free.
 */

/** Vertex counts on the two sides of a bridge edge. */
export interface BridgeSplit {
  /** Vertices on `u`'s side of the bridge (including `u`). */
  uVertices: number;
  /** Vertices on `v`'s side of the bridge (including `v`). */
  vVertices: number;
}

export interface FindLoopResult {
  /** True iff the graph contains at least one loop. */
  anyLoop: boolean;
  /** Is the edge `u`–`v` (which must be a real edge of the graph) part of
   * some loop — i.e. not a bridge? */
  isLoopEdge(u: number, v: number): boolean;
  /** If the edge `u`–`v` is a bridge, the vertex counts on either side;
   * `null` when it is a loop edge. */
  isBridge(u: number, v: number): BridgeSplit | null;
}

/** The DFS forest, one entry per vertex in each array: upstream's
 * `struct findloopstate`, with the work list it is built over. */
interface Forest {
  readonly depth: Int32Array;
  readonly shallowestReachable: Int32Array;
  readonly subtreeSize: Int32Array;
  readonly parent: Int32Array;
  /** The vertex that reported this one as its neighbor twice running, when
   * scheduling it: the graph has two edges between them. */
  readonly twiceFrom: Int32Array;
  readonly componentRoot: Int32Array;
  readonly prev: Int32Array;
  readonly next: Int32Array;
  anyLoop: boolean;
}

function newForest(nvertices: number): Forest {
  const f: Forest = {
    depth: new Int32Array(nvertices).fill(-1),
    shallowestReachable: new Int32Array(nvertices).fill(nvertices),
    subtreeSize: new Int32Array(nvertices).fill(1),
    parent: new Int32Array(nvertices).fill(-1),
    twiceFrom: new Int32Array(nvertices).fill(-1),
    componentRoot: new Int32Array(nvertices),
    prev: new Int32Array(nvertices),
    next: new Int32Array(nvertices),
    anyLoop: false,
  };
  for (let i = 0; i < nvertices; i++) {
    f.componentRoot[i] = i;
    f.prev[i] = i - 1;
    f.next[i] = i === nvertices - 1 ? -1 : i + 1;
  }
  return f;
}

/** Move `w` out of the list and back in immediately before `v`. */
function relinkBefore({ prev, next }: Forest, w: number, v: number): void {
  if (prev[w] >= 0) next[prev[w]] = next[w];
  if (next[w] >= 0) prev[next[w]] = prev[w];
  prev[w] = prev[v];
  next[w] = v;
  if (prev[v] >= 0) next[prev[v]] = w;
  prev[v] = w;
}

function enter(f: Forest, u: number): void {
  const { depth, parent, componentRoot } = f;
  if (parent[u] < 0) {
    depth[u] = 0;
    componentRoot[u] = u;
    return;
  }
  depth[u] = depth[parent[u]] + 1;
  componentRoot[u] = componentRoot[parent[u]];
  // Two edges to the parent are a loop of the two, so the one the DFS came
  // down is no bridge.
  if (f.twiceFrom[u] === parent[u]) f.shallowestReachable[u] = depth[parent[u]];
}

/** Schedule visits to `u`'s neighbors, and then back to `u`; the next vertex
 * to visit. */
function scheduleFrom(f: Forest, u: number, neighbors: Iterable<number>): number {
  const { depth, parent, shallowestReachable } = f;
  let v = u;
  for (const w of neighbors) {
    if (w === parent[u]) continue;
    if (depth[w] >= 0) {
      // Back-edge to an ancestor: part of a loop.
      shallowestReachable[u] = Math.min(shallowestReachable[u], depth[w]);
      f.anyLoop = true;
    } else if (parent[w] === u) {
      // A second edge to a neighbor this vertex has just scheduled.
      // Scheduling it again would link it to itself in the list, and the walk
      // would never end.
      f.twiceFrom[w] = u;
      f.anyLoop = true;
    } else {
      parent[w] = u;
      // Schedule the neighbor immediately before the next node to visit, and
      // make it the next node to visit.
      relinkBefore(f, w, v);
      v = w;
    }
  }
  return v;
}

/** Fold `u`'s finished subtree into its parent's. */
function fold({ parent, subtreeSize, shallowestReachable }: Forest, u: number): void {
  if (parent[u] < 0) return;
  subtreeSize[parent[u]] += subtreeSize[u];
  shallowestReachable[parent[u]] = Math.min(
    shallowestReachable[parent[u]],
    shallowestReachable[u],
  );
}

/**
 * Run the bridge-finding DFS over an undirected graph with vertices
 * `0 … nvertices−1`. `neighbors(v)` yields every vertex adjacent to `v`
 * (each edge must be reported from both endpoints, as upstream).
 */
export function findLoops(
  nvertices: number,
  neighbors: (vertex: number) => Iterable<number>,
): FindLoopResult {
  const f = newForest(nvertices);
  // The DFS visits each node twice — once on the way down (schedule the
  // children just before it in the list, note back-edges), once on the way
  // back up (fold subtree stats into the parent). The doubly-linked list
  // is the work queue; moving an already-listed child lets the same vertex
  // be re-scheduled at a deeper position without duplication.
  let v = nvertices > 0 ? 0 : -1;
  while (v !== -1) {
    const u = v;
    if (f.depth[u] < 0) {
      enter(f, u);
      v = scheduleFrom(f, u, neighbors(u));
    } else {
      fold(f, u);
      v = f.next[u];
    }
  }
  const { depth, shallowestReachable, subtreeSize, parent, componentRoot } = f;
  const { anyLoop } = f;

  // In the DFS forest every edge is parent→child or child→ancestor. A
  // parent→child edge is a bridge iff nothing in the child's subtree
  // reaches an ancestor of the child.
  const isBridgeOneWay = (u: number, w: number): BridgeSplit | null => {
    if (parent[u] !== w) return null;
    if (shallowestReachable[u] < depth[u]) return null;
    const r = componentRoot[u];
    return {
      uVertices: subtreeSize[u],
      vVertices: subtreeSize[r] - subtreeSize[u],
    };
  };

  return {
    anyLoop,
    isLoopEdge(u: number, w: number): boolean {
      if (parent[u] === w && shallowestReachable[u] >= depth[u]) return false;
      if (parent[w] === u && shallowestReachable[w] >= depth[w]) return false;
      return true;
    },
    isBridge(u: number, w: number): BridgeSplit | null {
      const forward = isBridgeOneWay(u, w);
      if (forward) return forward;
      const backward = isBridgeOneWay(w, u);
      if (backward) {
        return { uVertices: backward.vVertices, vVertices: backward.uVertices };
      }
      return null;
    },
  };
}
