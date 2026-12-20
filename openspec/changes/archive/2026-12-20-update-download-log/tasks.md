## 1. The record

- [x] 1.1 `src/services/install-log.ts`: the record's shape, the recorder the worker writes through (to the `install-log` cache, at most once a second and at once when the download ends), and the text the page shows. Tested: a hung file reads as waiting with its bytes, an unended download as stopped.
- [x] 1.2 `src/sw.ts` records the plan, the rebuild, each file and the end.

## 2. The stall limit

- [x] 2.1 The early fetch and Workbox's fetch are each abandoned after 30 s with nothing received; a stalled early fetch falls back to Workbox's fetch.

## 3. The page

- [x] 3.1 Preferences > Advanced: "download log", shown as text, refreshed while a download runs, with "copy".
- [x] 3.2 `help/install.md` says where the log is.

## 4. The digests

- [x] 4.1 Each file's digest is written to `precache-size.json`, not the manifest; the worker reads it there for the rebuild. The Group help page links over `https`.

## 5. Check

- [x] 5.1 In Chrome, an update over a server that stalls one file: the log shows it waiting, the retry, then the failure and "try again"; the installed version still plays; an ordinary update's log reads well.
- [x] 5.2 In Chrome, over a server that alters every page it serves: an update to the live build's worker fails within 0.1 s; to this build's, it installs.
