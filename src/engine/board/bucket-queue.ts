/**
 * A priority queue whose priorities are small whole numbers, lowest first: a
 * list for each priority, so taking the least costs no comparison. Among
 * equals the newest comes first, which in a best-first search goes on from
 * where it just was.
 */
export class BucketQueue<T> {
  private readonly buckets: T[][] = [];
  /** No priority below this one holds an item. */
  private least = 0;

  /** Adds `item` at `priority`, which may be less than one already taken. */
  push(priority: number, item: T): void {
    const bucket = this.buckets[priority];
    if (bucket === undefined) this.buckets[priority] = [item];
    else bucket.push(item);
    if (priority < this.least) this.least = priority;
  }

  /** Takes the newest item of the least priority, `null` where none is left. */
  pop(): T | null {
    for (; this.least < this.buckets.length; this.least++) {
      const bucket = this.buckets[this.least];
      if (bucket !== undefined && bucket.length > 0) return bucket.pop() as T;
    }
    return null;
  }
}
