/**
 * The record of what the offline downloads did, which Preferences shows and a
 * player can copy into a report.
 *
 * The service worker writes it into a cache of its own, so it outlives a
 * worker stopped partway (the app closed during a download) and the page can
 * read it without the worker. Only the latest few downloads are kept.
 */

/** The cache the record lives in, apart from the precache. */
const INSTALL_LOG_CACHE = "install-log";
/** Its one entry's path, under the worker's scope. */
const INSTALL_LOG_PATH = "install-log.json";
/** Downloads kept, the latest last. */
const KEPT = 3;
/** The longest the stored record lags the worker's own. */
const WRITE_INTERVAL = 1000;

export type FileOutcome = "fetched" | "failed" | "stalled";

export interface FileRecord {
  /** The file's path under the scope. */
  path: string;
  /** Milliseconds from the download's start. */
  start: number;
  end: number | null;
  /** Uncompressed bytes received so far. */
  received: number;
  /** Uncompressed bytes the file has, when known. */
  size: number | null;
  outcome: FileOutcome | null;
  /** Which fetch: the early one, or Workbox's. */
  by: "early" | "workbox";
}

export interface DownloadRecord {
  /** The build being downloaded. */
  version: string;
  update: boolean;
  /** Wall-clock milliseconds when it began. */
  began: number;
  /** Milliseconds from `began` of the record's last write. */
  written: number;
  agent: string;
  /** What happened, besides the files, in order. */
  notes: { at: number; text: string }[];
  files: FileRecord[];
  end: { at: number; outcome: "complete" | "failed" } | null;
}

/** Where the worker writes and the page reads. */
export interface LogStore {
  read(): Promise<DownloadRecord[]>;
  write(records: DownloadRecord[]): Promise<void>;
}

/** The store in the Cache Storage of `scope`. */
export function cacheLogStore(scope: string): LogStore {
  const key = new URL(INSTALL_LOG_PATH, scope).href;
  return {
    async read() {
      const response = await (await caches.open(INSTALL_LOG_CACHE)).match(key);
      if (!response) return [];
      const records: unknown = await response.json();
      return Array.isArray(records) ? (records as DownloadRecord[]) : [];
    },
    async write(records) {
      const cache = await caches.open(INSTALL_LOG_CACHE);
      await cache.put(key, new Response(JSON.stringify(records)));
    },
  };
}

/**
 * Builds one download's record and stores it, at most once a second while it
 * runs and at once when it ends. A store that fails loses the record, never
 * the download.
 */
export class DownloadRecorder {
  private readonly record: DownloadRecord;
  private readonly earlier: Promise<DownloadRecord[]>;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly store: LogStore,
    begin: { version: string; update: boolean; agent: string },
    private readonly now: () => number = Date.now,
  ) {
    this.record = {
      ...begin,
      began: now(),
      written: 0,
      notes: [],
      files: [],
      end: null,
    };
    this.earlier = store.read().catch(() => []);
    this.flushSoon();
  }

  private at(): number {
    return this.now() - this.record.began;
  }

  note(text: string): void {
    this.record.notes.push({ at: this.at(), text });
    this.flushSoon();
  }

  /** A fetch of `path` begins; a file fetched again gets a second entry. */
  fileStart(path: string, by: FileRecord["by"], size: number | null): void {
    this.record.files.push({
      path,
      start: this.at(),
      end: null,
      received: 0,
      size,
      outcome: null,
      by,
    });
    this.flushSoon();
  }

  fileReceived(path: string, received: number): void {
    const file = this.open(path);
    if (file) file.received = received;
    this.flushSoon();
  }

  fileEnd(path: string, outcome: FileOutcome): void {
    const file = this.open(path);
    if (!file) return;
    file.end = this.at();
    file.outcome = outcome;
    this.flushSoon();
  }

  end(outcome: "complete" | "failed"): Promise<void> {
    if (this.record.end) return this.writing;
    this.record.end = { at: this.at(), outcome };
    return this.flush();
  }

  private open(path: string): FileRecord | null {
    return (
      this.record.files.findLast((file) => file.path === path && file.end === null) ??
      null
    );
  }

  private flushSoon(): void {
    this.timer ??= setTimeout(() => void this.flush(), WRITE_INTERVAL);
  }

  /** Stores the record now, after any write already under way. */
  flush(): Promise<void> {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.writing = this.writing.then(async () => {
      this.record.written = this.at();
      const earlier = (await this.earlier).filter(
        (record) => record.began !== this.record.began,
      );
      await this.store.write([...earlier, this.record].slice(-KEPT)).catch(() => {});
    });
    return this.writing;
  }
}

/** A fetched file taking this long gets a line of its own. */
const SLOW = 1000;

/** "1 file", "2 files". */
export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function kilobytes(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`;
}

function clock(epochMs: number): string {
  return new Date(epochMs).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

/**
 * The records as text a player can paste into a report, the latest first.
 * `now` places an unended download: still running if written in the last
 * few seconds, else stopped without finishing.
 */
export function formatDownloadLog(
  records: readonly DownloadRecord[],
  now: number,
): string {
  if (records.length === 0) return "No offline download has been recorded.";
  return [...records]
    .reverse()
    .map((record) => formatRecord(record, now))
    .join("\n\n");
}

function formatRecord(record: DownloadRecord, now: number): string {
  const running = record.end === null && now - (record.began + record.written) < 5000;
  const events: { at: number; text: string }[] = [...record.notes];
  for (const file of record.files) {
    const event = fileEvent(file, record, running, now);
    if (event) events.push(event);
  }
  events.sort((a, b) => a.at - b.at);
  const fetched = record.files.filter((file) => file.outcome === "fetched");
  const bytes = fetched.reduce((sum, file) => sum + file.received, 0);
  return [
    `${record.update ? "Update" : "Download"} of ${record.version}, begun ${clock(record.began)}`,
    record.agent,
    ...events.map((event) => `+${seconds(event.at)} ${event.text}`),
    `fetched ${count(fetched.length, "file")}, ${kilobytes(bytes)} unpacked (those taking ${seconds(SLOW)} or more are listed)`,
    ending(record, running, now),
  ].join("\n");
}

/** A file's line, or null for a fetched file too quick to be worth one. */
function fileEvent(
  file: FileRecord,
  record: DownloadRecord,
  running: boolean,
  now: number,
): { at: number; text: string } | null {
  const via = file.by === "early" ? "" : " (Workbox)";
  const total = file.size === null ? "" : ` of ${kilobytes(file.size)}`;
  if (file.end === null) {
    const waited = running
      ? now - record.began - file.start
      : record.written - file.start;
    return {
      at: file.start,
      text: `${running ? "waiting for" : "was waiting for"} ${file.path}${via}: ${kilobytes(file.received)}${total} after ${seconds(waited)}`,
    };
  }
  const took = seconds(file.end - file.start);
  if (file.outcome === "fetched") {
    if (file.end - file.start < SLOW) return null;
    return {
      at: file.end,
      text: `fetched ${file.path}${via}, ${kilobytes(file.received)} in ${took}`,
    };
  }
  const how = file.outcome === "stalled" ? "stalled" : "failed";
  return {
    at: file.end,
    text: `${how}: ${file.path}${via}, ${kilobytes(file.received)}${total} after ${took}`,
  };
}

function ending(record: DownloadRecord, running: boolean, now: number): string {
  if (record.end) {
    const what =
      record.end.outcome === "complete"
        ? "complete"
        : "failed: the installed version is kept";
    return `+${seconds(record.end.at)} ${what}`;
  }
  if (running) return `still running (${seconds(now - record.began)} so far)`;
  return `+${seconds(record.written)} stopped without finishing (the app was closed, or the browser stopped it)`;
}
