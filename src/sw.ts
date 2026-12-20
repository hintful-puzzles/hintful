/// <reference lib="webworker" />
import type { WorkboxPlugin } from "workbox-core";
import { cacheNames } from "workbox-core";
import {
  addPlugins,
  cleanupOutdatedCaches,
  getCacheKeyForURL,
  precacheAndRoute,
} from "workbox-precaching";
import { runBounded } from "./services/bounded-pool.ts";
import { cacheLogStore, count, DownloadRecorder } from "./services/install-log.ts";
import {
  type InstallPlan,
  InstallProgress,
  planInstall,
} from "./services/precache-plan.ts";
import { rebuildFromCache } from "./services/precache-rebuild.ts";
import { APP_VERSION } from "./utils/app-version.ts";

declare let self: ServiceWorkerGlobalScope;

const manifest = self.__WB_MANIFEST;

//
// Message handlers
//

self.addEventListener("message", (event) => {
  switch (event.data?.type) {
    case "SKIP_WAITING":
      event.waitUntil(self.skipWaiting());
      break;
    case "PRECACHE_QUERY":
      // A page that opened mid-install missed the start: tell it where we are.
      event.waitUntil(
        (async () => {
          await planned;
          if (!progress || progress.complete) return;
          event.source?.postMessage({
            type: "PRECACHE_PROGRESS",
            version: APP_VERSION,
            ...progress.snapshot(),
          });
        })(),
      );
      break;
  }
});

// Messages go out one after another: each send awaits a client lookup, and a
// progress message overtaking PRECACHE_COMPLETE would show the download as
// running again.
let outbox: Promise<void> = Promise.resolve();

function sendMessageToClients(message: unknown, event: ExtendableEvent) {
  outbox = outbox.then(async () => {
    const clients = await self.clients.matchAll({
      includeUncontrolled: true,
      type: "window",
    });
    for (const client of clients) {
      client.postMessage(message);
    }
  });
  event.waitUntil(outbox);
}

//
// Installation progress reporting
//
// Progress is in bytes (`vite-plugins/precache-size.ts` writes each file's
// size) over the files this install has to fetch. On an update that is only
// the files whose URL or revision changed, less those rebuilt from the cache.
// Workbox runs every manifest entry through the plugin below, a cache hit
// included, so `InstallProgress` skips what the plan did not ask for rather
// than counting it as downloaded.
//

interface Sizes {
  sizes: Map<string, number>;
  raw: Map<string, number> | null;
  /** Each file's digest, which a rebuilt file must match. */
  digests: Map<string, string>;
}

async function loadSizes(): Promise<Sizes | null> {
  try {
    const response = await fetch(
      new URL("precache-size.json", self.registration.scope),
      {
        cache: "no-cache",
      },
    );
    if (!response.ok) return null;
    const { sizes, raw, digests } = (await response.json()) as {
      sizes: Record<string, number>;
      raw?: Record<string, number>;
      digests?: Record<string, string>;
    };
    const byUrl = <T>(record: Record<string, T>) =>
      new Map(Object.entries(record).map(([url, value]) => [absoluteUrl(url), value]));
    return {
      sizes: byUrl(sizes),
      raw: raw ? byUrl(raw) : null,
      digests: byUrl(digests ?? {}),
    };
  } catch {
    return null; // progress falls back to a file count
  }
}

function absoluteUrl(url: string) {
  return new URL(url, self.registration.scope).href;
}

let progress: InstallProgress | null = null;
let planned: Promise<void> = Promise.resolve();

//
// The download's record
//
// What each install did, for Preferences to show and a player to copy into a
// report (`src/services/install-log.ts`). A path is recorded under the scope.
//

let recorder: DownloadRecorder | null = null;
/** Uncompressed bytes by absolute URL, from `precache-size.json`. */
let rawSizes: ReadonlyMap<string, number> = new Map();

function logPath(url: string): string {
  const scope = self.registration.scope;
  return url.startsWith(scope) ? url.slice(scope.length) : url;
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

// The rebuild only saves bytes: should it fail, the files are downloaded.
// A file it stored before failing is verified, and Workbox finds it.
async function rebuildRecorded(
  cache: Cache,
  cachedKeys: string[],
  pending: string[],
  digests: ReadonlyMap<string, string>,
): Promise<Set<string>> {
  const start = Date.now();
  const found = await rebuildIntoCache(cache, cachedKeys, pending, digests).catch(
    (error: unknown) => {
      recorder?.note(
        `rebuild from the cache failed, so its files are fetched: ${errorText(error)}`,
      );
      return new Set<string>();
    },
  );
  recorder?.note(
    `${count(cachedKeys.length, "file")} held; ${found.size} rebuilt from them in ${((Date.now() - start) / 1000).toFixed(1)} s`,
  );
  return found;
}

// Registered before precacheAndRoute's own install listener, so it reads the
// cache before that listener has stored anything into it. Were a file stored
// first, it would be treated as already cached: left out of the figure, which
// is then a little short, never wrong about what the player must wait for.
self.addEventListener("install", (event) => {
  planned = (async () => {
    recorder = new DownloadRecorder(cacheLogStore(self.registration.scope), {
      version: APP_VERSION,
      update: self.registration.active !== null,
      agent: navigator.userAgent,
    });
    const cache = await caches.open(cacheNames.precache);
    const cachedKeys = (await cache.keys()).map((request) => request.url);
    const cached = new Set(cachedKeys);
    const urls = manifestUrls;
    const isCached = (url: string) => cached.has(precacheKey(url));
    const sizes = await loadSizes();
    rawSizes = sizes?.raw ?? new Map();
    rebuilt = await rebuildRecorded(
      cache,
      cachedKeys,
      urls.filter((url) => !isCached(url)),
      sizes?.digests ?? new Map(),
    );
    const plan: InstallPlan = planInstall({
      urls,
      sizes: sizes?.sizes ?? null,
      rawSizes: sizes?.raw ?? null,
      isCached: (url) => isCached(url) || rebuilt.has(url),
    });
    progress = new InstallProgress(plan);
    recorder.note(
      `to fetch: ${count(plan.pending.size, "file")}` +
        (sizes
          ? `, ${(plan.totalBytes / 1000).toFixed(1)} kB gzipped`
          : ", sizes unknown"),
    );
    if (plan.pending.size === 0) void recorder.end("complete");
    sendMessageToClients(
      { type: "PRECACHE_START", version: APP_VERSION, ...progress.snapshot() },
      event,
    );
    prefetched = prefetch([...plan.pending], event);
  })();
  event.waitUntil(planned);
});

//
// Rebuilding from the cache
//
// Most of an update's files differ from the copy already cached only in the
// hashed names they cite (`src/services/precache-rebuild.ts`). Each one that
// rebuilds to its digest (from precache-size.json) is stored under its precache key before
// Workbox asks for it, and the plugin below hands Workbox that copy, so it
// neither fetches the file nor stores it again. Workbox still owns the cache:
// its activation removes the predecessors as it removes any outdated file.
//

/** The files this install rebuilt from the cache, by plain URL. */
let rebuilt = new Set<string>();

/** Every file of this build, by absolute URL. */
const manifestUrls = manifest.map((entry) =>
  absoluteUrl(typeof entry === "string" ? entry : entry.url),
);

async function rebuildIntoCache(
  cache: Cache,
  cachedKeys: string[],
  pending: string[],
  digests: ReadonlyMap<string, string>,
): Promise<Set<string>> {
  const found = await rebuildFromCache({
    pending: pending.map((url) => ({ url, integrity: digests.get(url) ?? null })),
    cached: cachedKeys,
    current: manifestUrls,
    read: async (key) => {
      const response = await cache.match(key);
      return response ? new Uint8Array(await response.arrayBuffer()) : null;
    },
  });
  for (const [url, { bytes, from }] of found) {
    const predecessor = await cache.match(from);
    if (!predecessor) {
      found.delete(url);
      continue;
    }
    // The predecessor's headers serve the file as before: its type, and the
    // page's security headers. Those naming its old body go.
    const headers = new Headers(predecessor.headers);
    for (const stale of ["content-length", "etag", "last-modified"]) {
      headers.delete(stale);
    }
    await predecessor.body?.cancel();
    await cache.put(precacheKey(url), new Response(bytes, { headers }));
  }
  return new Set(found.keys());
}

function planUrl(request: Request) {
  const url = new URL(request.url);
  url.search = "";
  return url.href;
}

/** At most one progress message per this many milliseconds while bytes stream. */
const STREAM_REPORT_INTERVAL = 100;
let lastStreamReport = 0;

/** Credits `received` bytes of `url`, telling pages now and then. */
function reportReceived(url: string, received: number, event: ExtendableEvent) {
  const message = progress?.receive(url, received);
  const now = Date.now();
  if (!message || now - lastStreamReport < STREAM_REPORT_INTERVAL) return;
  lastStreamReport = now;
  sendMessageToClients(
    { type: "PRECACHE_PROGRESS", version: APP_VERSION, ...message },
    event,
  );
}

//
// Concurrent download
//
// Workbox's install fetches one file at a time, so an update of many small
// files is a queue of round trips. This prefetches each file, at most
// PREFETCH_LIMIT at once and in manifest order, which leaves its response in
// the browser's HTTP cache; the plugin below then points Workbox's request for
// a prefetched file at that response.
//
// Both fetch the file's precache key, not its plain URL: the key is
// content-addressed (a hashed name, or Workbox's revision parameter, which the
// host ignores), so whatever the HTTP cache holds under it is this revision
// and never an older copy of the page. Workbox alone stores what is fetched,
// and a failed or evicted prefetch leaves Workbox to fetch the network as it
// would have anyway.
//
// Neither fetch may wait without end: one that receives nothing for
// STALL_LIMIT is abandoned. A stalled prefetch leaves the file to Workbox's
// fetch, and a stalled Workbox fetch fails the install, which the page reports
// with a way to try again. Without the limit a transfer the network stopped
// sending held the install, which takes its files one at a time, for good.
//
// One at a time is Workbox's choice after unbounded parallel precaching ran
// Chrome out of resources (GoogleChrome/workbox#2528); a bound of six is the
// browser's own per-host connection count.
//

const PREFETCH_LIMIT = 6;

const STALL_LIMIT = 30_000;

interface StallGuard {
  readonly signal: AbortSignal;
  /** Something arrived: the wait starts again. */
  poke(): void;
  stop(): void;
}

/** Aborts its signal, after calling `onStall`, once STALL_LIMIT passes with no poke. */
function stallGuard(onStall: () => void): StallGuard {
  const controller = new AbortController();
  const fire = () => {
    onStall();
    controller.abort(new Error(`nothing received for ${STALL_LIMIT / 1000} s`));
  };
  let timer = setTimeout(fire, STALL_LIMIT);
  return {
    signal: controller.signal,
    poke() {
      clearTimeout(timer);
      timer = setTimeout(fire, STALL_LIMIT);
    },
    stop() {
      clearTimeout(timer);
    },
  };
}

/** The guard on each file Workbox fetches from the network, by plain URL. */
const workboxGuards = new Map<string, StallGuard>();

const revisions = new Map(
  manifest.map((entry) =>
    typeof entry === "string"
      ? [absoluteUrl(entry), null]
      : [absoluteUrl(entry.url), entry.revision ?? null],
  ),
);

/** Whether each pending file's prefetch succeeded, by its plain URL. */
let prefetched = new Map<string, Promise<boolean>>();

/** A manifest file's precache key: its URL, with Workbox's revision if any. */
function precacheKey(url: string): string {
  return new URL(getCacheKeyForURL(url) ?? url, self.location.href).href;
}

function prefetch(urls: string[], event: ExtendableEvent) {
  return runBounded(urls, PREFETCH_LIMIT, async (url) => {
    const path = logPath(url);
    recorder?.fileStart(path, "early", rawSizes.get(url) ?? null);
    const guard = stallGuard(() => recorder?.fileEnd(path, "stalled"));
    try {
      // The cache mode Workbox's install uses for the entry.
      const cache: RequestCache = revisions.get(url) ? "reload" : "default";
      const response = await fetch(precacheKey(url), {
        cache,
        credentials: "same-origin",
        signal: guard.signal,
      });
      if (!response.ok || !response.body) {
        recorder?.note(`${path}: HTTP ${response.status}`);
        await response.body?.cancel();
        recorder?.fileEnd(path, "failed");
        return false;
      }
      let received = 0;
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          recorder?.fileEnd(path, "fetched");
          return true;
        }
        guard.poke();
        received += value.byteLength;
        recorder?.fileReceived(path, received);
        reportReceived(url, received, event);
      }
    } catch (error) {
      if (!guard.signal.aborted) recorder?.note(`${path}: ${errorText(error)}`);
      recorder?.fileEnd(path, "failed"); // a stall has already ended it
      return false;
    } finally {
      guard.stop();
    }
  });
}

/**
 * The response with its body counted as it streams into the cache. The copy
 * also drops `redirected`, as Workbox's own copy of a redirected response does.
 */
function countingResponse(
  response: Response,
  url: string,
  event: ExtendableEvent,
): Response {
  const guard = workboxGuards.get(url);
  if (!response.body) {
    guard?.stop();
    if (guard) recorder?.fileEnd(logPath(url), "fetched");
    return response;
  }
  let received = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      received += chunk.byteLength;
      if (guard) {
        guard.poke();
        recorder?.fileReceived(logPath(url), received);
      }
      reportReceived(url, received, event);
    },
    flush() {
      if (!guard) return;
      guard.stop();
      recorder?.fileEnd(logPath(url), "fetched");
    },
  });
  return new Response(response.body.pipeThrough(counter), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

// Custom plugin to track file precaching progress.
// fetchDidSucceed sees each response before it is cached, and
// handlerDidComplete runs when the caching handler for a request is completed.
const progressPlugin: WorkboxPlugin = {
  // Answers a prefetched file from the HTTP cache, under its precache key.
  // `force-cache` still goes to the network on a miss. Workbox stores the
  // response under the key it chose, whatever URL fetched it.
  // Any other request goes to the network, under a stall guard.
  requestWillFetch: async ({ event, request }) => {
    if (event.type !== "install") return request;
    await planned;
    if (!(await prefetched.get(request.url))) {
      const url = planUrl(request);
      const path = logPath(url);
      const guard = stallGuard(() => recorder?.fileEnd(path, "stalled"));
      workboxGuards.set(url, guard);
      recorder?.fileStart(path, "workbox", rawSizes.get(url) ?? null);
      return new Request(request, { signal: guard.signal });
    }
    return new Request(precacheKey(request.url), {
      cache: "force-cache",
      credentials: request.credentials,
      integrity: request.integrity,
    });
  },
  fetchDidSucceed: async ({ event, request, response }) => {
    if (event.type !== "install") return response;
    await planned;
    if (!response.ok) {
      recorder?.note(`${logPath(planUrl(request))}: HTTP ${response.status}`);
      return response;
    }
    return countingResponse(response, planUrl(request), event);
  },
  // Workbox looks in the cache before fetching, which during the install is a
  // miss for every pending file; a rebuilt one is there by the time planning
  // ends.
  cachedResponseWillBeUsed: async ({ event, request, cachedResponse }) => {
    if (cachedResponse || event?.type !== "install") return cachedResponse;
    await planned;
    if (!rebuilt.has(planUrl(request))) return cachedResponse;
    return (await caches.open(cacheNames.precache)).match(request);
  },
  // Workbox hands a failed fetch's error to this hook only: handlerDidComplete
  // gets no response for it, and an error only from a `waitUntil` promise.
  handlerDidError: async ({ event, request, error }) => {
    if (event.type !== "install") return undefined;
    await planned;
    recorder?.note(`${logPath(planUrl(request))}: ${errorText(error)}`);
    return undefined;
  },
  handlerDidComplete: async ({ event, request, response, error }) => {
    if (event.type !== "install") return;
    await planned;
    const url = planUrl(request);
    workboxGuards.get(url)?.stop();
    const failed = error !== undefined || response === undefined;
    if (failed) {
      recorder?.fileEnd(logPath(url), "failed"); // unless a stall ended it
      if (error) recorder?.note(`${logPath(url)}: ${errorText(error)}`);
      // Workbox's install still waits on this handler, so the event is live.
      event.waitUntil(recorder?.end("failed") ?? Promise.resolve());
    }
    const message = progress?.finish(url);
    if (!message) return;

    sendMessageToClients(
      {
        type: "PRECACHE_PROGRESS",
        version: APP_VERSION,
        url: request.url,
        ...message,
        success: !failed,
      },
      event,
    );
    if (progress?.complete && !failed) {
      event.waitUntil(recorder?.end("complete") ?? Promise.resolve());
      sendMessageToClients({ type: "PRECACHE_COMPLETE" }, event);
    }
  },
};

//
// Caching
//

cleanupOutdatedCaches();
addPlugins([progressPlugin]);
precacheAndRoute(manifest, {
  // All URL parameters are handled locally:
  ignoreURLParametersMatching: [/.*/],
});
