import { describe, expect, it } from "vitest";
import { runBounded } from "./bounded-pool.ts";

/** A job whose resolution the test controls, recording when each started. */
function controlled() {
  const started: number[] = [];
  const finish = new Map<number, (ok: boolean) => void>();
  const fail = new Map<number, (error: Error) => void>();
  const job = (item: number) =>
    new Promise<boolean>((resolve, reject) => {
      started.push(item);
      finish.set(item, resolve);
      fail.set(item, reject);
    });
  return { started, finish, fail, job };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("runBounded", () => {
  it("starts jobs in order, never more than the limit at once", async () => {
    const { started, finish, job } = controlled();
    runBounded([1, 2, 3, 4, 5], 2, job);
    expect(started).toEqual([1, 2]);
    finish.get(2)?.(true);
    await tick();
    expect(started).toEqual([1, 2, 3]);
    finish.get(1)?.(true);
    await tick();
    expect(started).toEqual([1, 2, 3, 4]);
  });

  it("gives each item its own outcome, and false for a job that threw", async () => {
    const { finish, fail, job } = controlled();
    const outcomes = runBounded([1, 2, 3], 3, job);
    finish.get(1)?.(true);
    finish.get(2)?.(false);
    fail.get(3)?.(new Error("network"));
    expect(await outcomes.get(1)).toBe(true);
    expect(await outcomes.get(2)).toBe(false);
    expect(await outcomes.get(3)).toBe(false);
  });

  it("goes on after a failure, so one bad file does not stall the rest", async () => {
    const { started, fail, job } = controlled();
    runBounded([1, 2], 1, job);
    fail.get(1)?.(new Error("network"));
    await tick();
    expect(started).toEqual([1, 2]);
  });
});
