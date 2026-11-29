/**
 * How far a board whose pieces may be alike is from finished: the least its
 * pieces travel round the edges to show it, like pieces matched to the places
 * they are wanted in.
 *
 * Each board is matched afresh. A matching made once is the least for its own
 * board alone, so on others it calls moves that make the board worse
 * progress, and the plan loops.
 */

/**
 * The least total cost of matching `k` rows to `k` columns, whose costs are
 * `cost` by row: the Hungarian algorithm, as a search for shortest augmenting
 * paths (Jonker and Volgenant's form). `most` is the largest `k`. A search
 * asks it of each board it meets, so what it works in is made once.
 */
export function makeMatcher(most: number): (cost: Int32Array, k: number) => number {
  // Column 0 is where each row's search starts, so rows and columns are
  // numbered from 1, and no row is 0.
  const rowDual = new Float64Array(most + 1);
  const columnDual = new Float64Array(most + 1);
  const rowOf = new Int32Array(most + 1);
  const cameFrom = new Int32Array(most + 1);
  const slack = new Float64Array(most + 1);
  const done = new Uint8Array(most + 1);

  return (cost, k) => {
    rowDual.fill(0);
    columnDual.fill(0);
    rowOf.fill(0);
    for (let row = 1; row <= k; row++) {
      rowOf[0] = row;
      let column = 0;
      slack.fill(Number.POSITIVE_INFINITY);
      done.fill(0);
      do {
        done[column] = 1;
        const from = rowOf[column];
        let delta = Number.POSITIVE_INFINITY;
        let next = 0;
        for (let j = 1; j <= k; j++) {
          if (done[j] === 1) continue;
          const reduced =
            cost[(from - 1) * k + (j - 1)] - rowDual[from] - columnDual[j];
          if (reduced < slack[j]) {
            slack[j] = reduced;
            cameFrom[j] = column;
          }
          if (slack[j] < delta) {
            delta = slack[j];
            next = j;
          }
        }
        for (let j = 0; j <= k; j++) {
          if (done[j] === 1) {
            rowDual[rowOf[j]] += delta;
            columnDual[j] -= delta;
          } else slack[j] -= delta;
        }
        column = next;
      } while (rowOf[column] !== 0);
      while (column !== 0) {
        const before = cameFrom[column];
        rowOf[column] = rowOf[before];
        column = before;
      }
    }
    let total = 0;
    for (let j = 1; j <= k; j++) total += cost[(rowOf[j] - 1) * k + (j - 1)];
    return total;
  };
}

/** The distance of a board that holds the pieces of `goal` from it, where
 * `travel` is how far each cell is from each other, by the one and then the
 * other. */
export function likeTravel(
  goal: ArrayLike<number>,
  travel: Int32Array,
): (board: Int32Array) => number {
  const size = goal.length;
  const wanted: number[][] = [];
  for (let c = 0; c < size; c++) {
    wanted[goal[c]] ??= [];
    wanted[goal[c]].push(c);
  }
  const kinds = wanted.flatMap((places, piece) => [{ piece, places }]);
  const most = Math.max(...kinds.map(({ places }) => places.length));
  const held = new Int32Array(wanted.length * size);
  const count = new Int32Array(wanted.length);
  const cost = new Int32Array(most * most);
  const match = makeMatcher(most);

  return (board) => {
    count.fill(0);
    for (let c = 0; c < size; c++) {
      const piece = board[c];
      held[piece * size + count[piece]++] = c;
    }
    let total = 0;
    for (const { piece, places } of kinds) {
      const k = places.length;
      const at = piece * size;
      // Both are in the cells' order, so like pieces all in place are the same
      // list, and most are.
      let settled = true;
      for (let i = 0; settled && i < k; i++) settled = held[at + i] === places[i];
      if (settled) continue;
      if (k === 1) {
        total += travel[held[at] * size + places[0]];
        continue;
      }
      for (let i = 0; i < k; i++)
        for (let j = 0; j < k; j++)
          cost[i * k + j] = travel[held[at + i] * size + places[j]];
      total += match(cost, k);
    }
    return total;
  };
}
