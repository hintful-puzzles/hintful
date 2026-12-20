import { describe, expect, it } from "vitest";
import {
  applyPrecacheMessage,
  InstallProgress,
  NO_DOWNLOAD,
  percentOf,
  planInstall,
} from "./precache-plan.ts";

const urls = ["https://x/a.js", "https://x/b.png", "https://x/c.html"];
const sizes = new Map([
  ["https://x/a.js", 800],
  ["https://x/b.png", 150],
  ["https://x/c.html", 50],
]);
// Uncompressed, as a response body streams.
const rawSizes = new Map([
  ["https://x/a.js", 4000],
  ["https://x/b.png", 150],
  ["https://x/c.html", 200],
]);

describe("planInstall", () => {
  it("plans every file on a first install", () => {
    const plan = planInstall({ urls, sizes, rawSizes, isCached: () => false });
    expect([...plan.pending]).toEqual(urls);
    expect(plan.totalBytes).toBe(1000);
  });

  it("plans only what the cache lacks on an update", () => {
    const plan = planInstall({
      urls,
      sizes,
      rawSizes,
      isCached: (u) => u !== "https://x/b.png",
    });
    expect([...plan.pending]).toEqual(["https://x/b.png"]);
    expect(plan.totalBytes).toBe(150);
  });

  it("plans nothing when everything is cached", () => {
    const plan = planInstall({ urls, sizes, rawSizes, isCached: () => true });
    expect(plan.pending.size).toBe(0);
    expect(plan.totalBytes).toBe(0);
  });

  it("falls back to file counts when the sizes could not be read", () => {
    const plan = planInstall({
      urls,
      sizes: null,
      rawSizes: null,
      isCached: () => false,
    });
    expect(plan.pending.size).toBe(3);
    expect(plan.totalBytes).toBe(0);
  });

  it("weighs a file the sizes do not list at nothing, and still counts it", () => {
    // The real manifest has a file the build's size pass never sees.
    const partial = new Map([["https://x/a.js", 800]]);
    const plan = planInstall({ urls, sizes: partial, rawSizes, isCached: () => false });
    expect(plan.pending.size).toBe(3);
    expect(plan.totalBytes).toBe(800);
    const progress = new InstallProgress(plan);
    expect(progress.finish("https://x/b.png")).toMatchObject({ count: 1, bytes: 0 });
    expect(progress.finish("https://x/a.js")).toMatchObject({ count: 2, bytes: 800 });
  });
});

describe("InstallProgress", () => {
  it("accumulates bytes and reaches completion exactly when the last file ends", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: () => false }),
    );
    expect(progress.finish("https://x/a.js")).toEqual({
      count: 1,
      total: 3,
      bytes: 800,
      totalBytes: 1000,
    });
    expect(progress.complete).toBe(false);
    progress.finish("https://x/b.png");
    expect(progress.complete).toBe(false);
    expect(progress.finish("https://x/c.html")).toMatchObject({
      count: 3,
      bytes: 1000,
    });
    expect(progress.complete).toBe(true);
  });

  it("ignores a file already cached, so an update's figure is its own", () => {
    const plan = planInstall({
      urls,
      sizes,
      rawSizes,
      isCached: (u) => u !== "https://x/c.html",
    });
    const progress = new InstallProgress(plan);
    expect(progress.finish("https://x/a.js")).toBeNull();
    expect(progress.finish("https://x/c.html")).toEqual({
      count: 1,
      total: 1,
      bytes: 50,
      totalBytes: 50,
    });
    expect(progress.complete).toBe(true);
  });

  it("counts a file once however often it reports", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: () => false }),
    );
    progress.finish("https://x/a.js");
    expect(progress.finish("https://x/a.js")).toMatchObject({ count: 1, bytes: 800 });
  });

  it("credits a file in flight by the share of its raw bytes that arrived", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: () => false }),
    );
    // A quarter of a.js's 4000 raw bytes is a quarter of its 800 gzipped.
    expect(progress.receive("https://x/a.js", 1000)).toEqual({
      count: 0,
      total: 3,
      bytes: 200,
      totalBytes: 1000,
    });
    expect(progress.receive("https://x/a.js", 3000)).toMatchObject({ bytes: 600 });
    // Landing tops the file up to its whole size, never past it.
    expect(progress.finish("https://x/a.js")).toMatchObject({ count: 1, bytes: 800 });
    expect(progress.receive("https://x/a.js", 4000)).toBeNull();
    expect(progress.snapshot().bytes).toBe(800);
  });

  it("never credits a file past its size or backwards", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: () => false }),
    );
    expect(progress.receive("https://x/c.html", 999)).toMatchObject({ bytes: 50 });
    expect(progress.receive("https://x/c.html", 100)).toBeNull();
    expect(progress.finish("https://x/c.html")).toMatchObject({ bytes: 50 });
  });

  it("credits a file without a raw size only when it lands", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes: null, isCached: () => false }),
    );
    expect(progress.receive("https://x/a.js", 2000)).toBeNull();
    expect(progress.finish("https://x/a.js")).toMatchObject({ bytes: 800 });
  });

  it("ignores bytes of a file the plan did not ask for", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: (u) => u === "https://x/a.js" }),
    );
    expect(progress.receive("https://x/a.js", 2000)).toBeNull();
  });

  it("is complete at once when there is nothing to fetch", () => {
    const progress = new InstallProgress(
      planInstall({ urls, sizes, rawSizes, isCached: () => true }),
    );
    expect(progress.complete).toBe(true);
  });
});

describe("a page that joins mid-install", () => {
  const plan = planInstall({
    urls,
    sizes,
    rawSizes,
    isCached: (u) => u === "https://x/c.html",
  });

  it("is told the whole plan by a snapshot taken before any file lands", () => {
    expect(new InstallProgress(plan).snapshot()).toEqual({
      count: 0,
      total: 2,
      bytes: 0,
      totalBytes: 950,
    });
  });

  it("learns the total, percent and version from one progress message, no start needed", () => {
    // What the worker answers a PRECACHE_QUERY with, after one file landed.
    const progress = new InstallProgress(plan);
    progress.finish("https://x/a.js");
    const state = applyPrecacheMessage(NO_DOWNLOAD, {
      type: "PRECACHE_PROGRESS",
      version: "20261112.abc1234",
      ...progress.snapshot(),
    });
    expect(state).toMatchObject({
      progress: 84,
      bytes: { done: 800, total: 950 },
      pendingVersion: "20261112.abc1234",
    });
  });

  it("shows no size, only a file-count percent, when the sizes were unreadable", () => {
    const unsized = new InstallProgress(
      planInstall({ urls, sizes: null, rawSizes: null, isCached: () => false }),
    );
    unsized.finish("https://x/a.js");
    expect(
      applyPrecacheMessage(NO_DOWNLOAD, {
        type: "PRECACHE_PROGRESS",
        version: null,
        ...unsized.snapshot(),
      }),
    ).toMatchObject({ progress: 33, bytes: null });
  });

  it("keeps the version and reports the bytes fetched once the download completes", () => {
    const started = applyPrecacheMessage(NO_DOWNLOAD, {
      type: "PRECACHE_START",
      version: "v2",
      ...new InstallProgress(plan).snapshot(),
    });
    expect(applyPrecacheMessage(started, { type: "PRECACHE_COMPLETE" })).toEqual({
      progress: null,
      bytes: null,
      pendingVersion: "v2",
      downloadedBytes: 950,
    });
  });

  it("forgets the last download's total when the next one starts", () => {
    const done = { ...NO_DOWNLOAD, downloadedBytes: 950, pendingVersion: "v1" };
    expect(
      applyPrecacheMessage(done, {
        type: "PRECACHE_START",
        version: "v2",
        ...new InstallProgress(plan).snapshot(),
      }),
    ).toMatchObject({ downloadedBytes: null, pendingVersion: "v2" });
  });
});

describe("percentOf", () => {
  it("is by bytes when sizes are known", () => {
    expect(percentOf({ count: 1, total: 3, bytes: 800, totalBytes: 1000 })).toBe(80);
  });
  it("is by files when they are not", () => {
    expect(percentOf({ count: 1, total: 4, bytes: 0, totalBytes: 0 })).toBe(25);
  });
  it("never passes 100 or divides by zero", () => {
    expect(percentOf({ count: 5, total: 3, bytes: 0, totalBytes: 0 })).toBe(100);
    expect(percentOf({ count: 0, total: 0, bytes: 0, totalBytes: 0 })).toBe(0);
  });
});
