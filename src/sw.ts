/// <reference lib="webworker" />
import type { WorkboxPlugin } from "workbox-core";
import { cacheNames } from "workbox-core";
import {
  addPlugins,
  cleanupOutdatedCaches,
  getCacheKeyForURL,
  precacheAndRoute,
} from "workbox-precaching";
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
      const message = progress?.receive(url, received);
      const now = Date.now();
      if (!message || now - lastStreamReport < STREAM_REPORT_INTERVAL) return;
      lastStreamReport = now;
      sendMessageToClients(
        { type: "PRECACHE_PROGRESS", version: APP_VERSION, ...message },
        event,
      );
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
