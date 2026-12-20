## 1. Build

- [x] 1.1 Worker output: `minifyInternalExports: false`, and chunk names from their modules' paths; the build fails when two files share a name less their hash.
- [x] 1.2 The manifest transform writes each entry's `integrity` (sha384).

## 2. Service worker

- [x] 2.1 A rebuild of each pending file from its cached predecessor, stored only when its digest matches, else Workbox fetches it (a `cachedResponseWillBeUsed` hook, not a `PrecacheStrategy` subclass: design.md § "Decisions"). Tested on a pair of built fixtures: a rename-only file is rebuilt, a changed one is fetched, a corrupted cache entry is fetched.
- [x] 2.2 The install plan and the download meter count only the files fetched.

## 3. Check

- [x] 3.1 In Chrome, an offline update between two builds made as in `docs/testing.md` § "Watching an offline update": the bytes fetched match the measurement, the app plays offline after it, and an update whose rebuild is refused (a cached copy altered, which the digest refuses) still completes by downloading. design.md § "Result".
- [x] 3.2 Install time on a 6x-throttled CPU, recorded in design.md § "Result"; the rebuild does not yield.
- [x] 3.3 `openspec/specs/app-shell` said only Workbox writes the precache: amended, and the rebuild and the build's digests added as requirements.
