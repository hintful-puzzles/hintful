/**
 * A page that is gone after an update. A puzzle renamed or merged into another
 * while its page was open (Skein, now a ruleset of Mikado) has no page in the new build, so the reload an
 * update makes landed on the host's bare not-found page, which leaves an
 * installed app with no address bar to leave by. The not-found page sends a
 * tab an update just reloaded home; any other missing page stays a plain
 * not-found.
 */

import { describe, expect, it } from "vitest";
import notFoundHtml from "../../public/404.html?raw";
import { markUpdateReload, UPDATE_RELOAD_KEY } from "./update-reload.ts";

/** A session storage held in a map. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

/** The not-found page's own script, run in a tab with `storage` at `now`:
 * where it sends the tab, or null where it stays. */
function notFoundPageIn(storage: Storage, now: number): string | null {
  const scripts = [...notFoundHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1],
  );
  let sent: string | null = null;
  const location = {
    replace: (url: string) => {
      sent = url;
    },
  };
  const clock = { now: () => now };
  for (const script of scripts)
    new Function("sessionStorage", "location", "Date", script)(
      storage,
      location,
      clock,
    );
  return sent;
}

describe("the not-found page", () => {
  it("sends home a tab an update has just reloaded", () => {
    const storage = memoryStorage();
    markUpdateReload(storage, 1_000_000);
    expect(notFoundPageIn(storage, 1_002_000)).toBe("/");
    expect(storage.getItem(UPDATE_RELOAD_KEY)).toBeNull();
  });

  it("stays a plain not-found for a missing page no update reloaded", () => {
    expect(notFoundPageIn(memoryStorage(), 1_000_000)).toBeNull();
  });

  it("stays a plain not-found long after an update's reload", () => {
    const storage = memoryStorage();
    markUpdateReload(storage, 1_000_000);
    expect(notFoundPageIn(storage, 1_000_000 + 10 * 60_000)).toBeNull();
  });
});
