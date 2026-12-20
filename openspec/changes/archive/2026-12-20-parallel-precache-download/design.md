# Design

## Context

`PrecacheController.install` (workbox-precaching 7.4) loops over the manifest,
building `new Request(url, { cache: mode, credentials: "same-origin" })` per
entry, with `mode` `"reload"` for a revisioned entry and `"default"` for a
hashed one, and awaits each before the next. Measured on 2026-12-20 against a
build: 316 entries, 144 revisioned (140 of them game pages), and an update of
84 files, 1.4 MB gzipped. Hosting headers: `/assets/*` immutable for a year;
everything else `max-age=60, must-revalidate` (stored by the HTTP cache).

## Goals / Non-Goals

**Goals:** overlap the install's round trips; keep the precache's contents and
keys exactly Workbox's; make every failure of the new path fall back to the old.

**Non-Goals:** splitting the game worker (a separate change); changing which
files are precached; a configurable concurrency.

## Decisions

- **Warm the HTTP cache, then let Workbox read it.** The prefetch requests the
  file's precache key (its URL with Workbox's `__WB_REVISION__` parameter when
  it has a revision) with Workbox's cache mode, and drains the body, which
  stores the response in the HTTP cache. A `requestWillFetch` plugin then
  points Workbox's request at the same key with `cache: "force-cache"`, only
  when that file's prefetch returned `ok`. Workbox's own request is for the
  plain URL (the revision lives only in its cache key, checked in
  `createCacheKey.js`), and an HTTP-cache entry under a plain page URL could
  be an older page whose assets are no longer precached; under the key it can
  only be this revision. The host ignores the query. A miss goes to the
  network. Workbox stores under `params.cacheKey`, not the request's URL. Alternatives rejected: replacing
  the strategy's fetch or `_handleInstall` (private Workbox API, and it would
  move the cache write out of Workbox); swapping the body in
  `fetchDidSucceed` (Workbox would already have downloaded it again).
- **Six in flight, in manifest order.** Workbox awaits entry *i* before *i+1*;
  fetching in the same order means its next file is always among those in
  flight. Six is the browser's per-host HTTP/1.1 connection count and the
  bounded batch Workbox issue #2528 suggested.
- **Progress counts the prefetch.** The prefetch's body is counted through
  `InstallProgress.receive`; Workbox's own response is still counted the same
  way, which is harmless because a file's credit never passes its size.
- **No kill switch beyond the fallback.** Every path out of the prefetch
  (rejection, non-`ok`, eviction) leaves Workbox's request unchanged or makes
  it fetch the network; there is no state in which a prefetch's result is
  stored by us.

## Risks / Trade-offs

- **Bandwidth taken from the page** (Workbox's main reason for one at a time):
  on an update the page is served from the precache, so little competes; a
  first install runs after the window's `load`.
- **A file downloaded twice** when the HTTP cache drops the prefetched copy, or
  stores none (`no-store`): slower, never wrong.
- **Browsers without the HTTP cache shared with the worker's fetches**: same
  as above, a double download.
