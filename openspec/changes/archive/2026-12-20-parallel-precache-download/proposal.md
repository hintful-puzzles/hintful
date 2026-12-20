# Proposal

## Why

The offline download (first install and every update) fetches its files one at
a time, because Workbox's precache install awaits each entry before starting the
next. An update is mostly many small files (every game's page changes when the
shared bundle's name does), so on a phone each one costs a full round trip
before any bytes flow. The owner asked for the download to be faster, on the
condition that an update can never leave an existing installation broken, and
that a plain one-at-a-time download remains as a fallback.

## What Changes

- The service worker prefetches the install's files six at a time, in manifest
  order, requesting exactly the URL and cache mode Workbox's install will use.
  The download meter counts their bytes as they stream.
- When Workbox's install reaches a file whose prefetch succeeded, its request is
  made with `cache: "force-cache"`, so it is answered from the browser's HTTP
  cache instead of the network. Every precache URL is content-addressed (a
  hashed name, or Workbox's `__WB_REVISION__` parameter), so the copy found
  under that URL is the right one.
- A prefetch that failed, or a copy the HTTP cache no longer holds, leaves
  Workbox to fetch that file from the network exactly as it does today.
- Workbox still writes every entry into the precache under its own keys, and
  an install that fails still leaves the installed worker and its cache in
  place. Nothing about what is stored or served changes.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-shell`: gains a requirement that the offline download fetches files
  concurrently, with a bounded number in flight, and falls back per file to
  the plain download, never storing anything Workbox did not verify.

## Impact

- `src/sw.ts` (prefetch pool, a `requestWillFetch` plugin); the pure parts
  (the pool's ordering and the per-file decision) in a module beside
  `src/services/precache-plan.ts` so they test without a worker.
- `docs/testing.md` § "Watching an offline update" gains how to see the
  fallback.
- No change to the save format, preferences, shared links or what the precache
  holds. Prior art: Workbox issue #2528 (unbounded parallel precaching hit
  Chrome's `net::ERR_INSUFFICIENT_RESOURCES`; Workbox chose one at a time, also
  to leave bandwidth to the page); the bound of six follows the reporter's
  suggested hardcoded limit and the browser's per-host connection count.
