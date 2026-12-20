## Context

Found on 2026-12-20, to re-check before relying on:

- Hashed files under `/assets/` are served `immutable`, and a hashed name is
  what keeps a page from ever loading files of two builds: the safety the
  owner's condition rests on, and online play's caching. Both stay as they are.
- Rollup and Rolldown cascade hashes on purpose: a chunk's bytes contain the
  names of the chunks it imports, so its name must change with theirs
  (rollupjs.org/migration, Rollup 3).
- The standard way to break the cascade is indirection through an import map
  (Vite 8.1's experimental `build.chunkImportMap`, on Rolldown's). No browser
  supports import maps inside a worker (whatwg/html#10858, open and stalled),
  and the cascade that matters is the worker's.
- Compression Dictionary Transport (RFC 9842) would shrink renamed files on the
  wire for every visitor, but ships in Chromium only, and Cloudflare passes
  dictionaries through without computing deltas: it would need a Worker in
  front of the static assets. Whether a service worker's `fetch()` sends
  `Available-Dictionary` is undocumented.
- Workbox 7.4.1's `PrecacheStrategy._handle` (the documented place a custom
  strategy implements) checks the cache before it fetches, and its manifest
  entries take an SRI `integrity`.
- Prior art for delta updates in a service worker (sw-delta, delta-cache-browser,
  Scott Logic 2019) needs a server that computes diffs. None found that rebuilds
  a file from its cached copy by renaming the names it cites.

## Measurement (2026-12-20)

Builds of HEAD and of HEAD with one real engine commit reverted, gzipped bytes
an update fetches (`compare.py` in that session: a file costs nothing when its
previous copy, with every hashed name it cites mapped to its new name, equals
the new file):

| Change | Today | Rebuilt from cache | Rebuilt, export names kept |
|---|---|---|---|
| `6c2a5fc52` (a fix in engine code) | 1.53 MB | 0.20 MB | 0.21 MB |
| `8ee6c0f81` (an engine feature, new exports) | 1.52 MB | 0.96 MB, 73 files | 0.52 MB, 5 files |

The whole download is 2.32 MB; keeping export names adds 0.01 MB to it.

## Decisions

- **Rebuild in the service worker, verify, else download.** For each file an
  install must fetch, find the cached file of the same name less its hash,
  replace in its text every hashed name of the old build with the new build's
  name for the same file, and store the result if its digest equals the
  manifest's `integrity`; otherwise fetch it as now. A file is stored only with
  the bytes the network would have given, so a wrong guess costs a download,
  never a broken installation. Done in a subclass of Workbox's
  `PrecacheStrategy` overriding `_handle`, so Workbox still owns the cache and
  its cleanup.
- **The digest is the manifest's `integrity`** (sha384, written by the
  manifest transform), so downloaded files are checked too.
- **Names less their hash are unique.** The rename map is from a name less
  its hash to the new hashed name; two chunks named `game` make every chunk
  citing either unrebuildable. The worker build names each chunk from its
  modules' paths, and the build fails on a duplicate.
- **`minifyInternalExports: false` in the worker build.** Rolldown hands out
  minified export names in order, so a new export renames the rest and changes
  every importer's text (rolldown.rs `OutputOptions.minifyInternalExports`).
- **The meter counts only what is fetched.** The install's plan learns which
  files were rebuilt before it reports a size.
- **Not taken:** fixed file names with revisions (gives up `immutable` and the
  no-mixed-builds guarantee for every visitor without a service worker);
  import maps (not in workers); compression dictionaries (Chromium only, a
  Worker in front of the host, and unconfirmed for a service worker's fetch).

## Risks / Trade-offs

- **CPU on an old phone at install:** reading the cached build (about 6 MB
  raw), replacing names and hashing each candidate. Measure on a throttled
  CPU; it runs in the service worker, off the page.
- **The rename is a text replacement** of exact hashed file names, which are
  long and random enough not to occur by accident; the digest check makes a
  false match harmless anyway.
