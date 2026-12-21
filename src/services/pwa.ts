// Progressive Web App utils
import { computed, signal } from "@lit-labs/signals";
import * as Sentry from "@sentry/browser";
import { Workbox, type WorkboxLifecycleEvent } from "workbox-window";
import { settings } from "../store/settings.ts";
import { sleep } from "../utils/timing.ts";
import { cacheLogStore, formatDownloadLog } from "./install-log.ts";
import {
  applyPrecacheMessage,
  type DownloadState,
  NO_DOWNLOAD,
  type PrecacheMessage,
} from "./precache-plan.ts";
import { markUpdateReload } from "./update-reload.ts";

if (typeof window === "undefined") {
  throw new Error("PWAManager must run on main thread");
}

/**
 * True if running as a standalone PWA app (not browser tab)
 */
export const isRunningAsApp = !window.matchMedia("(display-mode: browser)").matches;

/** "1.7 MB", "120 KB": the unit a player's device reports downloads in. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/**
 * Offline status, condensed to a single state for communicating to the user:
 * see the lifecycle below.
 * (Careful you don't confuse PWAManagerStatus with similarly named
 * ServiceWorker.state values, which have very different meanings.)
 */
type PWAManagerStatus =
  | "uninitialized" // PWAManager not initialized
  | "unregistered" // offline use not enabled
  | "registering" // should quickly transition to registered or downloading
  | "registered" // service worker active and everything up to date
  | "downloading" // initial service worker "installing"
  | "download-ready" // initial service worker "installed"
  | "checking-for-updates"
  | "check-failed" // service worker active, but the last update check failed
  | "update-downloading" // updated service worker "installing"
  | "update-failed" // updated service worker failed to install; the active one serves
  | "update-ready" // updated service worker "installed", waiting for activation
  | "installing" // skipWaiting called on updated service worker
  | "reloading" // page is reloading to finalize changes
  | "deleting"
  | "deleted" // will become "unregistered" on reload
  | "error";

// PWAManager status and lifecycle:
//
// Offline use not enabled:
//   status=uninitialized
// pwaManager.initialize()
//   status=unregistered
//
// Offline use enabled (and service worker previously installed):
//   status=uninitialized
// pwaManager.initialize()
//   status=registering
//   status=registered
//
// First install:
//   status=unregistered
// pwaManager.allowOfflineUse = true
//   status=registering
//   status=downloading
//     downloadProgress will advance from 0 to 100
//   status=download-ready
// pwaManager.reloadApp() (*not* called automatically)
//   status=reloading
//   status=registered
//
// Updates - explicit check:
//   status=registered (and up to date)
// pwaManager.checkForUpdates()
//   status=checking-for-updates (if no updates, returns to status=registered
//     with lastChecked set; if the check fails, goes to status=check-failed)
//   status=update-downloading
//     downloadProgress will advance from 0 to 100
//     pendingVersion will be set
//     (if the download fails, goes to status=update-ready when an earlier
//     update is still waiting, else to status=update-failed, from which a
//     check may be made again)
//   status=update-ready
//     pendingVersion will be set
// pwaManager.installUpdate() (called automatically if autoUpdate enabled)
//   status=installing
//   status=reloading
//   status=registered (and up to date)
//
// Updates - implicit check (by browser or on schedule)
//   status=registered
//   status=update-downloading (spontaneous transition)
//   ... continue as in explicit check above
//
// Uninstall:
//   status=registered
// pwaManager.allowOfflineUse = false
//   status=deleting
//   status=deleted
// pwaManager.reloadApp() (*not* called automatically)
//   status=reloading
//   status=unregistered
//
// Any of the above sequences can lead to status=error

class PWAManager {
  private _allowOfflineUse = computed(() => settings.allowOfflineUse ?? isRunningAsApp);
  private _autoUpdate = computed(() => settings.autoUpdate ?? this.allowOfflineUse);
  private _status = signal<PWAManagerStatus>("uninitialized");
  private _download = signal<DownloadState>(NO_DOWNLOAD);
  private _fullDownloadBytes = signal<number | null>(null);
  private _lastChecked = signal<number | null>(null);

  private wb?: Workbox;

  private captureSentryContext() {
    if (import.meta.env.VITE_SENTRY_DSN) {
      Sentry.setTags({
        "pwa.allowOfflineUse": this.allowOfflineUse,
        "pwa.autoUpdate": this.autoUpdate,
        "pwa.isRunningAsApp": isRunningAsApp,
      });
    }
  }

  /**
   * Install the offline service worker if requested.
   * The app should call this from the window.load event.
   */
  async initialize() {
    await settings.loaded;
    this.captureSentryContext();
    if (this.allowOfflineUse) {
      await this.registerSW();
    } else {
      this._status.set("unregistered");
      void this.loadFullDownloadSize();
    }
  }

  /**
   * Sync service worker installation state with settings state.
   * (Call after resetting settings.)
   */
  async reinitialize() {
    await settings.loaded;
    this.captureSentryContext();
    if (this.allowOfflineUse && !this.wb) {
      await this.registerSW();
    } else if (!this.allowOfflineUse && this.wb) {
      await this.unregisterSW();
    }
  }

  /**
   * Whether to register service worker and install offline assets.
   */
  get allowOfflineUse(): boolean {
    return this._allowOfflineUse.get();
  }

  set allowOfflineUse(value: boolean) {
    if (value !== settings.allowOfflineUse) {
      settings.allowOfflineUse = value;
      void this.reinitialize();
    }
  }

  /**
   * Whether to automatically update offline assets to new version when available.
   * (Even when disabled, browser may switch to new version on page load.)
   */
  get autoUpdate(): boolean {
    return this._autoUpdate.get();
  }

  set autoUpdate(value: boolean) {
    settings.autoUpdate = value;
    if (value && this.status === "update-ready") {
      this.installUpdate();
    }
  }

  /**
   * Reactive service worker status.
   */
  get status(): PWAManagerStatus {
    return this._status.get();
  }

  /** Percent of the download's bytes fetched, while one is running. */
  get downloadProgress(): number | null {
    return this._download.get().progress;
  }

  /**
   * Bytes fetched of those this download will fetch, while one is running: an
   * update's total is only what changed. Gzipped sizes, so an estimate of what
   * crosses the network.
   */
  get downloadBytes(): { done: number; total: number } | null {
    return this._download.get().bytes;
  }

  /** Bytes the download that just finished fetched, if it is known. */
  get downloadedBytes(): number | null {
    return this._download.get().downloadedBytes;
  }

  /**
   * The build the downloading (or just downloaded) worker carries, or null
   * until it has said. Meaningful for an update; on a first install it is the
   * build being installed.
   */
  get pendingVersion(): string | null {
    return this._download.get().pendingVersion;
  }

  /**
   * Bytes of the whole offline install, or null until known (and in a build
   * with no precache list). Call `loadFullDownloadSize()` to fetch it.
   */
  get fullDownloadBytes(): number | null {
    return this._fullDownloadBytes.get();
  }

  /**
   * What the latest offline downloads did, as text to show and copy. Read
   * from the record the service worker keeps, so a download the worker never
   * finished is there too.
   */
  async readDownloadLog(): Promise<string> {
    if (!("caches" in window)) return "This browser keeps no offline downloads.";
    const scope = new URL(import.meta.env.BASE_URL, location.href).href;
    return formatDownloadLog(await cacheLogStore(scope).read(), Date.now());
  }

  async loadFullDownloadSize() {
    if (this._fullDownloadBytes.get() !== null) return;
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}precache-size.json`);
      if (!response.ok) return;
      const { bytes } = (await response.json()) as { bytes?: unknown };
      if (typeof bytes === "number" && bytes > 0) this._fullDownloadBytes.set(bytes);
    } catch {
      // Offline, or a dev server with no build: the size is simply not shown.
    }
  }

  /**
   * When an update check last found nothing new, or null if none has this
   * session. "registered" alone says only that a worker is active: the browser
   * checks for a new one on navigation, so an app left open in the background
   * can be days behind.
   */
  get lastChecked(): number | null {
    return this._lastChecked.get();
  }

  /**
   * Activate a pending service worker update.
   * (This will result in a page reload once the update is complete.)
   */
  installUpdate() {
    // Tell the waiting service worker to skip waiting and activate.
    // The 'controlling' event listener will handle the reload when ready.
    if (this.status === "download-ready" || this.status === "update-ready") {
      this._status.set("installing");
    }
    this.wb?.messageSkipWaiting();
  }

  /**
   * Reload page to finalize service worker activation/deletion
   */
  reloadApp() {
    this._status.set("reloading");
    markUpdateReload(sessionStorage, Date.now());
    window.location.reload();
  }

  /**
   * Force an immediate service worker update check.
   *
   * A check that fails or times out (usually from being offline) leaves the
   * installed content working, so it is "check-failed", never "error".
   */
  async checkForUpdate(timeout = 7_500) {
    const settled: readonly PWAManagerStatus[] = [
      "registered",
      "check-failed",
      "update-failed",
    ];
    if (!this.wb || !settled.includes(this.status)) {
      // Some other operation (perhaps another checkForUpdate)
      // is already in progress
      return;
    }
    this._status.set("checking-for-updates");

    let checked = false;
    try {
      checked = await Promise.race([
        this.wb.update().then(() => true),
        sleep(timeout).then(() => false),
      ]);
      await sleep(10); // ensure messages are delivered
    } catch (error) {
      console.warn("PWAManager.checkForUpdate failed:", error);
    }
    if (this._status.get() === "checking-for-updates") {
      // No status change events: either nothing new, or the check never answered
      if (checked) {
        this._lastChecked.set(Date.now());
        this._status.set("registered");
      } else {
        this._status.set("check-failed");
      }
    }
  }

  //
  // Private methods
  //

  private async registerSW() {
    this._status.set("registering");

    // Initialize Workbox
    const base = import.meta.env.BASE_URL;
    this.wb = new Workbox(`${base}sw.js`, { scope: base });

    // Workbox's own events are somewhat unreliable.
    // (See, e.g., https://github.com/GoogleChrome/workbox/issues/3123.)
    // Listen only for "controlling", which is necessary to coordinate
    // cross-tab activation of updated service workers.
    this.wb.addEventListener("controlling", this.handleSWControlling);

    // Get download progress events. Not through Workbox: it drops a message
    // from a worker it does not count as its own, which is every update found
    // more than a minute after registering and every one after the first, so
    // a page left open would show a download with no progress.
    navigator.serviceWorker.addEventListener("message", this.handleSWMessage);

    // Register the service worker
    try {
      const registration = await this.wb.register();
      if (registration) {
        this.observeRegistration(registration);
      } else {
        this._status.set("error"); // ???
      }
    } catch (error) {
      console.error("Service worker registration failed:", error);
      Sentry.captureException(error);
      this._status.set("error");
    }
  }

  private observeRegistration(registration: ServiceWorkerRegistration) {
    // Listen for new workers appearing
    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (newWorker) {
        const isUpdate = Boolean(registration.active);
        this._status.set(isUpdate ? "update-downloading" : "downloading");
        if (!isUpdate) void this.loadFullDownloadSize();
        this.observeWorker(newWorker, isUpdate, registration);
      }
    });

    // Also observe any workers that already exist
    const isUpdate = Boolean(registration.active);
    if (registration.active) {
      this._status.set("registered");
      // (unless superseded by a waiting or installing worker)
    }
    if (registration.waiting) {
      this.observeWorker(registration.waiting, isUpdate, registration);
    }
    if (registration.installing) {
      this.observeWorker(registration.installing, isUpdate, registration);
    }
  }

  private observedWorkers: WeakSet<ServiceWorker> = new WeakSet();

  private observeWorker(
    worker: ServiceWorker,
    isUpdate: boolean,
    registration: ServiceWorkerRegistration,
  ) {
    if (this.observedWorkers.has(worker)) {
      return;
    }
    this.observedWorkers.add(worker);

    let previous: ServiceWorkerState | null = null;
    const handleStateChange = () => {
      const from = previous;
      previous = worker.state;
      this.workerStateChanged(worker, from, isUpdate, registration);
    };

    worker.addEventListener("statechange", handleStateChange);

    // Handle initial state
    handleStateChange();
  }

  private workerStateChanged(
    worker: ServiceWorker,
    from: ServiceWorkerState | null,
    isUpdate: boolean,
    registration: ServiceWorkerRegistration,
  ) {
    switch (worker.state) {
      case "installing":
        this._status.set(isUpdate ? "update-downloading" : "downloading");
        // The worker announces its plan once, perhaps before this page
        // opened: ask for where it stands.
        worker.postMessage({ type: "PRECACHE_QUERY" });
        break;
      case "installed":
        if (isUpdate) {
          // Updated worker has finished installing and is now waiting
          this._status.set("update-ready");
          if (this.autoUpdate) {
            this.installUpdate();
          }
        }
        // otherwise it's the initial install; hold out for "activated"
        break;
      case "activated":
        if (!isUpdate) {
          // initial install has finished activating and is now waiting
          this._status.set("download-ready");
        }
        // otherwise it's an update during skipWaiting;
        // no status change to communicate
        break;
      case "redundant":
        // Straight from "installing", the install failed and the browser
        // dropped the worker; the installed version, if any, is untouched.
        // From any other state it was replaced, as expected.
        if (from === "installing") this.installFailed(isUpdate, registration);
        break;
    }
  }

  private installFailed(isUpdate: boolean, registration: ServiceWorkerRegistration) {
    Sentry.captureMessage(
      isUpdate ? "Offline update failed to download" : "Offline install failed",
      "warning",
    );
    this._download.set(NO_DOWNLOAD);
    if (!isUpdate) {
      this._status.set("error");
    } else if (registration.waiting) {
      // An earlier update is still downloaded and waiting.
      this._status.set("update-ready");
    } else {
      this._status.set("update-failed");
    }
  }

  private handleSWControlling = (event: WorkboxLifecycleEvent) => {
    // Handle controlling event: reload all tabs when new SW takes control in any tab.
    // event.isExternal is true if some other tab is responsible, but we want to pick
    // up the new code everywhere. (We do this even when autoUpdate is false, because
    // the event occurs in response to calling skipWaiting.)
    if (!event.isUpdate) {
      // This event is not sent for first install unless the service worker calls
      // clients.claim() (and ours doesn't)
      console.warn(`Unexpected SW controlling event, isUpdate=${event.isUpdate}`);
    }
    console.log("New service worker ready, reloading page");
    this.reloadApp();
  };

  private handleSWMessage = (event: MessageEvent) => {
    switch (event.data?.type) {
      case "PRECACHE_START":
      case "PRECACHE_PROGRESS":
      case "PRECACHE_COMPLETE":
        // The total is what this install will fetch: all of it on a first
        // install, only the changed files on an update.
        this._download.set(
          applyPrecacheMessage(this._download.get(), event.data as PrecacheMessage),
        );
        break;
    }
  };

  /**
   * Unregister the service worker and remove all caches
   */
  private async unregisterSW() {
    this._status.set("deleting");
    try {
      // Unregister the service worker
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.unregister();

      // Delete all caches created by the service worker
      // (Workbox uses predictable cache names, but safest to just delete all)
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));

      console.log(
        `Unregistered service worker and deleted ${cacheNames.length} cache(s)`,
      );

      // Reset state
      this.wb = undefined;
      this._status.set("deleted");
    } catch (error) {
      console.error("Failed to unregister service worker:", error);
      Sentry.captureException(error);
      this._status.set("error");
    }
  }
}

// Export singleton instance
export const pwaManager = new PWAManager();
