## Next

1.1. The approach is design.md § "Decisions", which the owner approved for
building on 2026-12-20. The measurement builds and `compare.py` were
session scratch and are gone: rebuild a pair as design.md § "Measurement"
says to check the result.

## 1. Build

- [ ] 1.1 Worker output: `minifyInternalExports: false`, and chunk names from their modules' paths; the build fails when two files share a name less their hash.
- [ ] 1.2 The manifest transform writes each entry's `integrity` (sha384).

## 2. Service worker

- [ ] 2.1 A `PrecacheStrategy` subclass rebuilds a pending file from its cached predecessor and stores it only when its digest matches; otherwise it defers to Workbox. Tested on a pair of built fixtures: a rename-only file is rebuilt, a changed one is fetched, a corrupted cache entry is fetched.
- [ ] 2.2 The install plan and the download meter count only the files fetched.

## 3. Check

- [ ] 3.1 In Chrome, an offline update between two builds made as in `docs/testing.md` § "Watching an offline update": the bytes fetched match the measurement, the app plays offline after it, and an update whose rebuild is refused (a planted wrong digest) still completes by downloading.
- [ ] 3.2 Install time on a 6x-throttled CPU, recorded here; decide from it whether the rebuild needs to yield.
- [ ] 3.3 Whether `openspec/specs/` states what an update downloads; add the requirement if it should.
