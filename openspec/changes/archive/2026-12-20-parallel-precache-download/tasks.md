# Tasks

## Next

Nothing: done, archived with its last commit.

## 1. Prefetch

- [x] 1.1 `runBounded` in `src/services/bounded-pool.ts`, with tests for order, the bound (seen failing with the bound planted off by one) and a failing job.
- [x] 1.2 `src/sw.ts` prefetches the pending files' precache keys with Workbox's cache mode, counting their bodies into the progress.
- [x] 1.3 A `requestWillFetch` plugin points Workbox's request at the precache key with `force-cache` only when that file's prefetch was `ok`.

## 2. Verify

- [x] 2.1 Chrome, throttled server with the host's cache headers: first install 17.5 s (was about 70 s), update 7.7 s; every path requested once; the meter steady and never backwards.
- [x] 2.2 Fallback: each path's first request refused; every path requested twice, the update completed, and a game dealt and rendered offline after it.
- [x] 2.3 An update whose worker failed on every request: the install was dropped, the installed version played offline. The page showed "downloading" forever; `pwa.ts` now reads a worker going redundant from "installing" as a failed install (`update-failed`, "couldn’t download the update (try again)"), and "try again" completed the update once the server recovered.
- [x] 2.4 `docs/testing.md` § "Watching an offline update": watching the fallback and a failed update.
