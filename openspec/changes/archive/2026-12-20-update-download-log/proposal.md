## Why

On 2026-12-20 the owner's phone, running the installed app, stopped an
offline update at 1%, and at 2% after a reopen, with no error. Nothing in the
app could say why, and finding out took a USB cable and Chrome's developer
pages, which a player does not have. The owner asked for the logs to be in
the app itself, for themself and for players who are not technical.

The owner then recorded the failure in Chrome on the same phone, and its
network log (`chrome://net-export`) showed the cause. The live host,
Cloudflare, rewrites an `http://` link in a page to `https://` (its Automatic
HTTPS Rewrites), so the Group help page, which links Wikipedia over `http`,
reaches the browser with other bytes than the build wrote. Since the
previous change each manifest entry carries the file's digest as its
`integrity`, and Workbox checks every fetch against it, so every install
failed on that one page, retried, and failed again. A digest check against
`hintful-puzzles.pages.dev`, which does not rewrite, had passed; the app is
served from `hintful.click`, which does.

Two more things were missing. Nothing records what a download did, so a hang
leaves no trace. And no download has a time limit: a file whose transfer
stalls holds the install, one file at a time, without end, and the meter
freezes rather than saying the update failed.

## What Changes

- The service worker records each offline download: what it planned, what it
  rebuilt from the cache, and each file's start, bytes and outcome. The
  record is kept in its own cache, so it outlives a worker stopped partway.
- Preferences > Advanced shows the latest downloads' log, refreshed while a
  download runs, with a button that copies it to paste into a report.
- A file that receives nothing for 30 seconds is abandoned. A stalled early
  fetch is retried by Workbox's own fetch; a stalled second fetch fails the
  update, which Preferences reports with its "try again".
- The help page on offline use says where the log is.
- Each file's digest moves from the precache manifest to
  `precache-size.json`, so it is checked only on a file rebuilt from the
  cache, as it was meant to be, and a host that alters a page in passing no
  longer fails every install. The Group help page links Wikipedia over
  `https`.

## Capabilities

### Modified Capabilities

- `app-shell`: the download log, and the stall limit on each file.
- `build-pipeline`: where each file's digest is written.

## Impact

- `src/sw.ts`, a new `src/services/install-log.ts`, `src/services/pwa.ts`,
  `src/dialogs/settings-dialog.ts`, `help/install.md`.
- `vite-plugins/precache-size.ts` writes the digests;
  `vite-plugins/precache-integrity.ts` becomes `precache-names.ts`, which
  keeps only the check that names are distinct.
- A new cache, `install-log`, holding one small JSON file. No save, preference
  or link format changes.
