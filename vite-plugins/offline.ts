/**
 * The offline app's build: the service worker, what it precaches, and the
 * checks on both. `scripts/offline-smoke.ts` starts its reach here, so a
 * change to how the offline download is built is a change it guards.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Preset } from "@vite-pwa/assets-generator/config";
import type { PluginOption } from "vite";
import { type ManifestOptions, VitePWA } from "vite-plugin-pwa";
import { precacheCoverage } from "./precache-coverage.ts";
import { uniquePrecacheNames } from "./precache-names.ts";
import { precacheSizes } from "./precache-size.ts";

/**
 * Files the service worker deliberately does not precache: the 404 page, and
 * the unsupported-browser page, which exists precisely for a browser that
 * cannot run the app (and therefore cannot install the worker).
 *
 * Shared between Workbox's `globIgnores` and the `precache-coverage` plugin, so
 * "deliberately excluded" has one definition. The plugin fails the build for
 * anything else that is emitted and not precached — which is how the
 * self-hosted fonts were caught shipping outside the offline cache.
 */
const PRECACHE_IGNORES = ["404.html", "**/unsupported*.{html,css,js}"];

/** Under the mark on a phone, whose icon is a filled shape: the app's navy, on
 * which the mark's amber stands out. */
const ON_NAVY = { fit: "contain", background: "#1f3f73" } as const;

/** The icons an installed app shows, each the mark with a margin, which is a
 * share of the icon. The maskable one's keeps the whole mark inside the circle
 * a phone may cut (0.4 of the width from the middle). */
const LOOKS = {
  transparent: {
    sizes: [64, 192, 512],
    favicons: [[48, "favicon.ico"]],
    padding: 0.05,
  },
  maskable: { sizes: [512], padding: 0.31, resizeOptions: ON_NAVY },
  apple: { sizes: [180], padding: 0.18, resizeOptions: ON_NAVY },
} satisfies Preset;

/** The mark every icon is drawn from. */
const MARK = "public/favicon.svg";

const ICON_NAMES = {
  transparent: "pwa",
  maskable: "maskable-icon",
  apple: "apple-touch-icon",
} as const;

/** What the icons look like, as a few letters of their names. Chrome's newer
 * rule for an installed app's icon is that a new picture is one at a new
 * address, so an icon redrawn under its old name would never reach a phone. */
const LOOK_ID = createHash("sha256")
  .update(readFileSync(MARK))
  .update(JSON.stringify(LOOKS))
  .digest("hex")
  .slice(0, 8);

const ICONS: Preset = {
  ...LOOKS,
  assetName: (type, { width, height }) =>
    `${ICON_NAMES[type]}-${width}x${height}-${LOOK_ID}.png`,
};

/** The service worker's plugins, given the web app manifest's fields. */
export function offlinePlugins(manifest: Partial<ManifestOptions>): PluginOption[] {
  return [
    VitePWA({
      injectRegister: null, // registered in main.ts
      manifest,
      registerType: "prompt",
      pwaAssets: {
        image: MARK,
        preset: ICONS,
      },
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectManifest: {
        // enableWorkboxModulesLogs: true, // see workbox logging in production
        globIgnores: PRECACHE_IGNORES,
        // Include all help files, icons, fonts, etc., and every chunk of the
        // game worker: it loads a game's chunk only when the game is opened,
        // and offline that chunk must already be cached.
        //
        // `woff2` is here because the app self-hosts IBM Plex (see
        // `src/css/fonts.css`) precisely so that offline is the same as
        // online. Without the extension the faces build and ship but are not
        // precached, so the first offline visit renders in the fallback stack
        // — a silent, cosmetic-looking failure of the whole reason they are
        // not loaded from Google Fonts. `vite-plugins/precache-coverage.ts`
        // holds the pattern to the asset types the build actually emits.
        // `ico` is the tab icon, which the guard found was also outside the
        // cache — a second, older gap of the same kind.
        globPatterns: ["**/*.{css,html,ico,js,json,png,svg,woff2}"],
        // Workbox leaves a file past this out of the offline cache, and the
        // build fails rather than ship that. It is no size budget: when a file
        // outgrows the limit the limit is raised.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        manifestTransforms: [uniquePrecacheNames(), precacheSizes("dist")],
      },
    }),
    // After VitePWA, because it reads the sw.js that plugin writes. It is
    // handed the *same* globIgnores array, so the files Workbox deliberately
    // skips and the files this check skips cannot drift apart.
    precacheCoverage({ globIgnores: PRECACHE_IGNORES }),
  ];
}
