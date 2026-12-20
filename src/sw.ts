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
import {
  type InstallPlan,
  InstallProgress,
  planInstall,
} from "./services/precache-plan.ts";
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
// the files whose URL or revision changed. Workbox runs every manifest entry
// through the plugin below, a cache hit included, so `InstallProgress` skips
// what the plan did not ask for rather than counting it as downloaded.
//

interface Sizes {
  sizes: Map<string, number>;
  raw: Map<string, number> | null;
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
    const { sizes, raw } = (await response.json()) as {
      sizes: Record<string, number>;
      raw?: Record<string, number>;
    };
    const byUrl = (record: Record<string, number>) =>
      new Map(Object.entries(record).map(([url, size]) => [absoluteUrl(url), size]));
    return { sizes: byUrl(sizes), raw: raw ? byUrl(raw) : null };
  } catch {
    return null; // progress falls back to a file count
  }
}

function absoluteUrl(url: string) {
  return new URL(url, self.registration.scope).href;
}

let progress: InstallProgress | null = null;
let planned: Promise<void> = Promise.resolve();

// Registered before precacheAndRoute's own install listener, so it reads the
// cache before that listener has stored anything into it. Were a file stored
// first, it would be treated as already cached: left out of the figure, which
// is then a little short, never wrong about what the player must wait for.
self.addEventListener("install", (event) => {
  planned = (async () => {
    const cache = await caches.open(cacheNames.precache);
    const cached = new Set((await cache.keys()).map((request) => request.url));
    const sizes = await loadSizes();
    const plan: InstallPlan = planInstall({
      urls: manifest.map((entry) =>
        absoluteUrl(typeof entry === "string" ? entry : entry.url),
      ),
      sizes: sizes?.sizes ?? null,
      rawSizes: sizes?.raw ?? null,
      isCached: (url) => {
        const key = getCacheKeyForURL(url);
        return key !== undefined && cached.has(new URL(key, self.location.href).href);
      },
    });
    progress = new InstallProgress(plan);
    sendMessageToClients(
      { type: "PRECACHE_START", version: APP_VERSION, ...progress.snapshot() },
      event,
    );
    prefetched = prefetch([...plan.pending], event);
  })();
  event.waitUntil(planned);
});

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
// and never an older copy of the page. Workbox alone writes the precache, and
// a failed or evicted prefetch leaves Workbox to fetch the network as it would
// have anyway.
//
// One at a time is Workbox's choice after unbounded parallel precaching ran
// Chrome out of resources (GoogleChrome/workbox#2528); a bound of six is the
// browser's own per-host connection count.
//

const PREFETCH_LIMIT = 6;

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
    // The cache mode Workbox's install uses for the entry.
    const cache: RequestCache = revisions.get(url) ? "reload" : "default";
    const response = await fetch(precacheKey(url), {
      cache,
      credentials: "same-origin",
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      return false;
    }
    let received = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return true;
      received += value.byteLength;
      reportReceived(url, received, event);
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
  if (!response.body) return response;
  let received = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      received += chunk.byteLength;
      reportReceived(url, received, event);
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
  requestWillFetch: async ({ event, request }) => {
    if (event.type !== "install") return request;
    await planned;
    if (!(await prefetched.get(request.url))) return request;
    return new Request(precacheKey(request.url), {
      cache: "force-cache",
      credentials: request.credentials,
      integrity: request.integrity,
    });
  },
  fetchDidSucceed: async ({ event, request, response }) => {
    if (event.type !== "install" || !response.ok) return response;
    await planned;
    return countingResponse(response, planUrl(request), event);
  },
  handlerDidComplete: async ({ event, request, error }) => {
    if (event.type !== "install") return;
    await planned;
    const message = progress?.finish(planUrl(request));
    if (!message) return;

    sendMessageToClients(
      {
        type: "PRECACHE_PROGRESS",
        version: APP_VERSION,
        url: request.url,
        ...message,
        success: !error,
      },
      event,
    );
    if (progress?.complete) {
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
