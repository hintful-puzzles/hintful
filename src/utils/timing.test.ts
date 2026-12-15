import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debounce } from "./timing.ts";

describe("debounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("makes one call, with the latest arguments, when the delay passes", () => {
    const func = vi.fn((n: number) => n);
    const debounced = debounce(func, 250);
    debounced(1);
    debounced(2);
    vi.advanceTimersByTime(249);
    expect(func).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(func).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("flush makes a pending call at once, and the timer then makes none", () => {
    const func = vi.fn((n: number) => n * 10);
    const debounced = debounce(func, 250);
    debounced(1);
    debounced(2);

    expect(debounced.flush()).toBe(20);
    expect(func).toHaveBeenCalledExactlyOnceWith(2);

    vi.advanceTimersByTime(1000);
    expect(func).toHaveBeenCalledOnce();
  });

  it("flush with nothing pending makes no call", () => {
    const func = vi.fn((n: number) => n);
    const debounced = debounce(func, 250);

    expect(debounced.flush()).toBeNull();

    debounced(1);
    vi.advanceTimersByTime(250);
    expect(debounced.flush()).toBeNull();
    expect(func).toHaveBeenCalledOnce();
  });
});
