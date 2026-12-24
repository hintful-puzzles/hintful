import { describe, expect, it } from "vitest";
import { BucketQueue } from "./bucket-queue.ts";

describe("BucketQueue", () => {
  it("gives the least priority first, the newest of equals, one pushed below what was taken included", () => {
    const queue = new BucketQueue<string>();
    queue.push(3, "three");
    queue.push(1, "one");
    queue.push(1, "newer one");
    expect(queue.pop()).toBe("newer one");
    expect(queue.pop()).toBe("one");
    expect(queue.pop()).toBe("three");
    queue.push(0, "zero");
    expect(queue.pop()).toBe("zero");
    expect(queue.pop()).toBeNull();
  });
});
