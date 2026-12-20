import { describe, expect, it } from "vitest";
import {
  type DownloadRecord,
  DownloadRecorder,
  formatDownloadLog,
  type LogStore,
} from "./install-log.ts";

function memoryStore(initial: DownloadRecord[] = []): LogStore & {
  records: DownloadRecord[];
} {
  const store = {
    records: initial,
    read: async () => structuredClone(store.records),
    write: async (records: DownloadRecord[]) => {
      store.records = structuredClone(records);
    },
  };
  return store;
}

const BEGIN = { version: "20261220.abcdef0", update: true, agent: "Test agent" };

describe("DownloadRecorder", () => {
  it("records a file still in flight as waiting, with what has arrived", async () => {
    let now = 1_000_000;
    const store = memoryStore();
    const recorder = new DownloadRecorder(store, BEGIN, () => now);
    recorder.note("to fetch: 2 files");
    recorder.fileStart("assets/a.js", "early", 4000);
    now += 1500;
    recorder.fileReceived("assets/a.js", 4000);
    recorder.fileEnd("assets/a.js", "fetched");
    recorder.fileStart("assets/b.js", "early", 90_000);
    now += 200;
    recorder.fileReceived("assets/b.js", 12_000);
    await recorder.flush();

    now += 47_000;
    const text = formatDownloadLog(store.records, now);
    expect(text).toContain("Update of 20261220.abcdef0");
    expect(text).toContain("+1.5 s fetched assets/a.js, 4.0 kB in 1.5 s");
    expect(text).toContain("fetched 1 file, 4.0 kB unpacked");
    // Written 47 s ago and never ended: the worker has stopped.
    expect(text).toContain(
      "was waiting for assets/b.js: 12.0 kB of 90.0 kB after 0.2 s",
    );
    expect(text).toContain("stopped without finishing");
  });

  it("shows a running download's wait growing", async () => {
    let now = 0;
    const store = memoryStore();
    const recorder = new DownloadRecorder(store, BEGIN, () => now);
    recorder.fileStart("assets/b.js", "workbox", null);
    now = 40_000;
    await recorder.flush();
    now = 41_000;
    const text = formatDownloadLog(store.records, now);
    expect(text).toContain("waiting for assets/b.js (Workbox): 0.0 kB after 41.0 s");
    expect(text).toContain("still running");
  });

  it("names a stalled file and the failure, and keeps the latest three downloads", async () => {
    const store = memoryStore();
    for (let i = 0; i < 4; i++) {
      let now = i * 100_000;
      const recorder = new DownloadRecorder(
        store,
        { ...BEGIN, version: `v${i}` },
        () => now,
      );
      recorder.fileStart("assets/b.js", "workbox", null);
      now += 30_000;
      recorder.fileEnd("assets/b.js", "stalled");
      await recorder.end("failed");
    }
    expect(store.records.map((record) => record.version)).toEqual(["v1", "v2", "v3"]);
    const text = formatDownloadLog(store.records, 1e9);
    expect(text.indexOf("v3")).toBeLessThan(text.indexOf("v1")); // latest first
    expect(text).toContain("stalled: assets/b.js (Workbox), 0.0 kB after 30.0 s");
    expect(text).toContain("failed: the installed version is kept");
  });

  it("says when nothing was recorded", () => {
    expect(formatDownloadLog([], 0)).toBe("No offline download has been recorded.");
  });
});
