import crypto from "node:crypto";
import fs from "node:fs";
import * as path from "node:path";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import license from "rollup-plugin-license";
import { visualizer } from "rollup-plugin-visualizer";
import { build, defineConfig, loadEnv, type UserConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import Sitemap from "vite-plugin-sitemap";
import {
  APP_NAME,
  APP_SHORT_NAME,
  APP_TAGLINE,
  REPO_URL,
} from "./src/project-identity.ts";
import { canonicalCoverage } from "./vite-plugins/canonical-coverage.ts";
import { catalogRestart, puzzleCatalog as puzzles } from "./vite-plugins/catalog.ts";
import { withControls } from "./vite-plugins/controls.ts";
import { dependencyNotices } from "./vite-plugins/dependency-notices.ts";
import { describeFirst } from "./vite-plugins/describe.ts";
import { withDescription } from "./vite-plugins/description-page.ts";
import { draftPuzzles } from "./vite-plugins/draft-puzzles.ts";
import {
  type ExtraPagesSet,
  extraPages,
  renderHandlebars,
  renderMarkdown,
  type Transform,
  type VirtualPagesSet,
} from "./vite-plugins/extra-pages.ts";
import { gameCodeLoader } from "./vite-plugins/game-code.ts";
import { withGameLists } from "./vite-plugins/game-lists.ts";
import { withHintMarks } from "./vite-plugins/hint-marks.ts";
import { withNotApplicable } from "./vite-plugins/not-applicable.ts";
import { withNoteControls } from "./vite-plugins/note-controls.ts";
import { optimizePngs } from "./vite-plugins/optimize-png.ts";
import { withPair } from "./vite-plugins/pair.ts";
import { withParameters } from "./vite-plugins/parameters.ts";
import { precacheCoverage } from "./vite-plugins/precache-coverage.ts";
import { precacheIntegrity } from "./vite-plugins/precache-integrity.ts";
import { precacheSizes } from "./vite-plugins/precache-size.ts";
import { releaseClosedServer } from "./vite-plugins/release-closed-server.ts";
import {
  getGitSha,
  headersPage,
  securityHeaders,
} from "./vite-plugins/security-headers.ts";
import { WORKER_OUTPUT } from "./vite-plugins/worker-output.ts";

/**
 * `esbuild.supported` is forwarded by Vite but absent from its type.
 *
 * Vite 8's `ESBuildOptions` narrows esbuild's own transform options and drops
 * `supported`, while the implementation still spreads it into what it hands the
 * transformer — it builds `supported: { ...defaultEsbuildSupported,
 * ...esbuildOptions.supported }` out of `config.esbuild`. So the option set
 * below is live, and the type is merely narrower than the behavior.
 *
 * Declared rather than cast: asserting the whole `esbuild` object would stop
 * checking every *other* key in it, and the gap is one property. If a future
 * Vite declares `supported` itself with a different shape, this conflicts
 * loudly, which is the outcome to want.
 */
declare module "vite" {
  interface ESBuildOptions {
    supported?: Record<string, boolean>;
  }
}

type Env = Record<string, string>;
type PageSet = ExtraPagesSet | VirtualPagesSet;

function defaultAppVersion(env: Record<string, string>): string {
  const dateStr = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const gitSha = getGitSha(env);
  return `${dateStr}.${gitSha ? gitSha.slice(0, 7) : "unknown"}`;
}

// (There was an `insertPuzzleScreenshot` transform here, which floated a
// thumbnail inside each help page's <h1>. It looked for
// `src/assets/icons/<puzzleId>-base.png`, and no puzzle has ever had one — the
// committed snapshot is `-64d8`/`-128d8`, which is what the `?screenshot`
// capture mode produces and what `asset-integrity.test.ts` asserts. So it never
// fired, on any page, and neither did the `img.screenshot` rule it fed.
// Removed rather than repointed: putting a thumbnail on a help page is a
// product decision, not a path fix.)

// Arbitrary metadata to identify own stack frames.
// Used as Sentry.thirdPartyErrorFilterIntegration filterKeys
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

const sentryFilterApplicationId = "code-from-puzzles-web";

/**
 * Pages deliberately absent from `sitemap.xml`: the 404 page and the
 * unsupported-browser page, neither of which is a destination.
 *
 * Shared between the sitemap plugin's `exclude` and `canonical-coverage`'s
 * exemptions, so "not advertised" has one definition. Two copies would let a
 * page be excused by one and demanded by the other.
 */
const NOT_IN_SITEMAP = ["/404", "/unsupported"];

// Build src/preflight.ts for production and return its (public) url.
// (It needs a lower build target than the main bundle, and must be kept
// separate from it by placing in the public dir.)
async function buildProductionPreflightModule() {
  const result = await build({
    configFile: false,
    build: {
      // Public files are not bundled into the main chunk.
      // (Use a subdirectory to avoid clobbering all of public.)
      outDir: "public/preflight",
      rollupOptions: {
        input: {
          preflight: "src/preflight.ts",
        },
        output: {
          entryFileNames: "preflight-[hash].js",
        },
      },
      manifest: false,
      sourcemap: true,
      // To avoid parse errors, syntax must target the earliest browsers
      // that supported <script type="module">. That's Chrome 61 and Safari 11
      // in September 2017.
      target: "es2017",
    },
    publicDir: false,
  });
  if (!("output" in result) || result.output.length !== 2) {
    // result should be a single RollupOutput object containing
    // two output entries: the built chunk and its sourcemap asset
    console.log(result);
    throw new Error("buildProductionPreflightModule unexpected build result");
  }
  const generatedFile = result.output[0].fileName;
  return `/preflight/${generatedFile}`; // url, not file path
}

// Build src/color-scheme-init.ts and return the contents for an inline head script.
async function buildColorSchemeInitScript() {
  const result = await build({
    configFile: false,
    build: {
      lib: {
        entry: "src/color-scheme-init.ts",
        formats: ["iife"],
        name: "colorSchemeInit",
      },
      rollupOptions: {
        output: { strict: false },
      },
      emptyOutDir: false,
      write: false,
      sourcemap: false,
      target: "es2022",
    },
  });
  if (!Array.isArray(result) || result.length !== 1 || result[0].output.length !== 1) {
    // result should be a single-entry RollupOutput[] array containing
    // one output entry: the built iife
    console.log(result);
    throw new Error("buildColorSchemeInitScript unexpected build result");
  }
  return result[0].output[0].code.trim();
}

/**
 * Return the CSP script-src item needed to allow inlineCode by hash.
 * (Should also works for style-src, font-src, etc.)
 */
function cspHashSrc(inlineCode: string) {
  const hash = crypto.createHash("sha256").update(inlineCode).digest("base64");
  return `'sha256-${hash}'`;
}

/**
 * A chrome color from `src/css/theme.css`, read at build time.
 *
 * The PWA manifest's `background_color` (the splash screen) and `theme_color`
 * (the OS status bar) are the light scheme's page ground and rail — the same
 * two decisions the CSS makes, and a player sees them *before* a stylesheet has
 * loaded, so they cannot be expressed as custom properties. Typing them out
 * again is what made them stale: the manifest still carried Web Awesome's stock
 * brand blue long after nothing else in the app did.
 *
 * So they are **derived rather than duplicated-and-checked**. The light value
 * is the definition before `:root.wa-dark`, because a manifest has one pair of
 * colors and no way to express a scheme, and a cold boot shows light.
 *
 * Absence throws: `vite build` is in the commit gate, so a renamed or deleted
 * token fails there rather than shipping a manifest with a hole in it.
 */
function themeColor(token: string): string {
  const source = fs.readFileSync("src/css/theme.css", "utf8");
  // Split on the dark *selector*, brace included — the file's own doc comment
  // names `:root.wa-dark` in prose, and splitting on the bare name cut the
  // light block off above every token in it. Key on the syntax, not the name.
  const lightBlock = source.split(/:root\.wa-dark\s*\{/)[0];
  const value = new RegExp(`${token}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(
    lightBlock,
  )?.[1];
  if (!value) {
    throw new Error(
      `${token} is not defined in the light block of src/css/theme.css; ` +
        "the PWA manifest reads it for the splash screen and status bar",
    );
  }
  return value;
}

/** What every page and header the build writes is made from, read once. */
interface Site {
  readonly env: Env;
  readonly extraScriptSrc: string[];
  /** The canonical base URL, with a trailing slash, where one is set. */
  readonly canonicalBaseUrl: string | null;
  readonly withCanonicalUrl: Transform;
  readonly commonTemplateData: Record<string, unknown>;
}

async function siteOf(command: string, mode: string): Promise<Site> {
  const env = loadEnv(mode, process.cwd());
  const preflightSrc =
    command === "build" ? await buildProductionPreflightModule() : "/src/preflight.ts";

  const noModuleHeadScript = `location.href="/unsupported?f=${encodeURIComponent('<script type="module">')}";`;
  const colorSchemeInitScript = await buildColorSchemeInitScript();
  const extraScriptSrc = [
    cspHashSrc(colorSchemeInitScript),
    cspHashSrc(noModuleHeadScript),
  ];

  let canonicalBaseUrl = env["VITE_CANONICAL_BASE_URL"];
  if (canonicalBaseUrl && !canonicalBaseUrl.endsWith("/")) {
    canonicalBaseUrl += "/";
  }

  /**
   * The canonical URL of a page, **derived from the pathname the pipeline
   * already carries** rather than computed per page set.
   *
   * It used to be computed per set, and only two of the four sets did it — so
   * the 62 help pages went into `sitemap.xml` with no `<link rel="canonical">`
   * at all, while the index and the 57 puzzle pages had one. Nothing could
   * notice: each set was individually correct, and the two that were checked
   * by hand after the domain went live were the two that worked.
   *
   * Deriving it from `urlPathname` means a page set cannot opt out by
   * omission, and a page set added later gets it without being told. The forms
   * must match what `vite-plugin-sitemap` advertises, because a canonical that
   * disagrees with the sitemap is worse than none: `index.html` is the base
   * itself, `pegs.html` is `/pegs`, and `help/index.html` is `/help` with no
   * trailing slash.
   */
  const canonicalUrlFor = (urlPathname: unknown): string | null => {
    if (!canonicalBaseUrl) {
      return null;
    }
    const path = String(urlPathname)
      .replace(/\.html$/, "")
      .replace(/(^|\/)index$/, "");
    return new URL(path, canonicalBaseUrl).href;
  };

  const withCanonicalUrl: Transform = (data) => ({
    ...data,
    canonicalUrl: canonicalUrlFor(data.urlPathname),
  });
  const analytics_html = env["VITE_ANALYTICS_BLOCK"];
  const commonTemplateData = {
    appName: APP_NAME,
    tagline: APP_TAGLINE,
    repoUrl: REPO_URL,
    // How many puzzles the app actually ships, for the pages that say so.
    // Counted from the catalog rather than written out, because it was written
    // out — "Fifty-seven" appeared in the front page's intro and again in its
    // meta description, and the 58th game would have left both of them lying
    // in a place nobody re-reads.
    puzzleCount: Object.keys(puzzles).length,
    preflightSrc,
    analytics_html,
    colorSchemeInitScript,
    noModuleHeadScript,
  };
  return {
    env,
    extraScriptSrc,
    canonicalBaseUrl: canonicalBaseUrl ?? null,
    withCanonicalUrl,
    commonTemplateData,
  };
}

const createSentryVitePlugin = () =>
  sentryVitePlugin({
    applicationKey: sentryFilterApplicationId,

    // We're not currently uploading sourcemaps or notifying releases from here,
    // and we use a different mechanism to include the release id in the code.
    sourcemaps: { disable: true },
    release: { create: false, inject: false, deploy: false, finalize: false },
  });

/** The front page and a page for each puzzle. */
function playPages({ withCanonicalUrl, commonTemplateData }: Site): PageSet[] {
  return [
    {
      virtualPages: [{ urlPathname: "index.html", data: { ...commonTemplateData } }],
      transforms: [
        withCanonicalUrl,
        renderHandlebars({ file: "templates/index.html.hbs" }),
      ],
    },
    {
      virtualPages: Object.entries(puzzles).map(([id, puzzleData]) => {
        let iconUrl: string | null = `src/assets/icons/${id}-64d8.png`;
        if (!fs.existsSync(iconUrl)) {
          iconUrl = null;
        }
        return {
          urlPathname: `${id}.html`,
          data: {
            ...commonTemplateData,
            puzzle: {
              id,
              isOriginal: puzzleData.collection === "original",
              ...puzzleData,
            },
            iconUrl,
          },
        };
      }),
      transforms: [
        withCanonicalUrl,
        renderHandlebars({ file: "templates/puzzle.html.hbs" }),
      ],
    },
  ];
}

/** The help pages: our own, and one per puzzle from its description. */
function helpPages({ withCanonicalUrl, commonTemplateData }: Site): PageSet[] {
  return [
    {
      // Our own help pages, served at /help/...
      sources: "help/*.md",
      transforms: [
        withGameLists,
        renderMarkdown({
          html: true, // allow HTML tags in markdown
          linkify: true,
          typographer: true,
        }),
        (data) => ({ ...commonTemplateData, ...data }),
        withCanonicalUrl,
        renderHandlebars({ file: "help/_template.html.hbs" }),
      ],
    },
    {
      // The per-puzzle help pages, one per cataloged game, served at
      // /help/<puzzleId>.html and rendered from the game's description.
      virtualPages: Object.entries(puzzles).map(([gameId, { name }]) => ({
        urlPathname: `help/${gameId}.html`,
        data: { gameId, gameName: name },
      })),
      transforms: [
        withDescription,
        (data) => ({ ...commonTemplateData, ...data }),
        withControls,
        withNoteControls,
        withHintMarks,
        withParameters,
        withPair,
        withNotApplicable,
        renderMarkdown({
          html: true, // allow HTML tags in markdown
          linkify: true,
          typographer: true,
        }),
        withCanonicalUrl,
        renderHandlebars({ file: "help/_game.html.hbs" }),
      ],
    },
  ];
}

function pwaPlugin(env: Env) {
  return VitePWA({
    injectRegister: null, // registered in main.ts
    manifest: {
      name: env["VITE_APP_NAME"] || APP_NAME,
      short_name: APP_SHORT_NAME,
      // Read out of the stylesheet rather than typed here; see themeColor.
      background_color: themeColor("--app-color-ground"),
      theme_color: themeColor("--app-color-rail"),
    },
    registerType: "prompt",
    pwaAssets: {
      image: "public/favicon.svg",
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
      manifestTransforms: [precacheSizes("dist"), precacheIntegrity("dist")],
    },
  });
}

/** sitemap.xml and robots.txt are SEO deploy artifacts that require the
 * canonical URL; without it the plugin crashes (it calls
 * hostname.endsWith on undefined) and its output would be meaningless
 * anyway. Only register it when VITE_CANONICAL_BASE_URL is set. */
function sitemapPlugin(canonicalBaseUrl: string | null) {
  return canonicalBaseUrl
    ? Sitemap({
        // readable: true, // formatted XML
        hostname: canonicalBaseUrl.replace(/\/$/, ""),
        changefreq: "weekly",
        generateRobotsTxt: true,
        // The plugin emits `/help` for `help/index.html`, while Cloudflare
        // serves a folder index WITH a trailing slash and 308s `/help` to
        // `/help/` — which is also what the app's own header links to and
        // what the canonical says. The two forms denote one resource, and
        // the plugin normalizes a trailing slash away (0.8.2, the current
        // release), so `exclude` + `dynamicRoutes` cannot express it. The
        // agreement check in `canonical-coverage` compares resources
        // rather than strings instead, which is the correct comparison
        // rather than a loosened one.
        exclude: NOT_IN_SITEMAP,
      })
    : undefined;
}

function plugins(site: Site) {
  return [
    describeFirst(),
    visualizer({
      filename: "dist-stats.html",
      gzipSize: true,
      brotliSize: true,
      title: "Puzzles Bundle Analysis",
    }),
    license({
      thirdParty: {
        output: {
          file: path.join(import.meta.dirname, "dist", "dependencies-app.json"),
          // Attribution is derived from each package, and the build fails
          // rather than ship an unfilled license template or an uncredited
          // package. See vite-plugins/dependency-notices.ts.
          template: dependencyNotices,
        },
      },
    }),
    releaseClosedServer(),
    catalogRestart(),
    gameCodeLoader(),
    draftPuzzles(),
    extraPages({
      // debug: true,
      pages: [
        ...playPages(site),
        ...helpPages(site),
        headersPage(site.env, site.extraScriptSrc),
      ],
    }),
    optimizePngs(),
    pwaPlugin(site.env),
    // After VitePWA, because it reads the sw.js that plugin writes. It is
    // handed the *same* globIgnores array, so the files Workbox deliberately
    // skips and the files this check skips cannot drift apart.
    precacheCoverage({ globIgnores: PRECACHE_IGNORES }),
    // Holds `sitemap.xml` and every page's `<link rel="canonical">` to each
    // other. Inert without VITE_CANONICAL_BASE_URL, since neither exists
    // then; live in CI, which is the build that reaches players.
    canonicalCoverage({ excluded: NOT_IN_SITEMAP }),
    createSentryVitePlugin(), // Must be last plugin
    sitemapPlugin(site.canonicalBaseUrl),
  ];
}

/** How the game worker is built. A module worker can split into chunks, so
 * each loads only its own game's (`src/puzzle/worker/worker.ts`); `iife`
 * would inline them all. */
const WORKER: UserConfig["worker"] = {
  format: "es",
  plugins: () => [createSentryVitePlugin()],
  rolldownOptions: { output: WORKER_OUTPUT },
};

export default defineConfig(async ({ command, mode }) => {
  const site = await siteOf(command, mode);
  const { env, extraScriptSrc } = site;
  return {
    appType: "mpa",
    optimizeDeps: {
      // The pages are generated from templates, so the dependency scan finds
      // no page to start from and discovers each page's dependencies only when
      // it is first opened. The re-bundle that follows loads a second copy of
      // Lit beside the first, and Web Awesome's elements are defined twice
      // ("the name "wa-button" has already been used"). Name the page scripts
      // the templates load.
      entries: ["src/home-page.ts", "src/puzzle-page.ts"],
    },
    build: {
      rollupOptions: {
        input: [
          // See also extraPages plugin below, which adds index, puzzle and help page inputs
          "unsupported.html",
        ],
        output: {
          manualChunks: (id) => {
            if (id.includes("node_modules/@sentry")) {
              return "sentry";
            }
          },
        },
      },
      sourcemap: true,
      target: "es2022",
    },
    esbuild: {
      supported: {
        // Avoid a Safari bug that breaks the module graph
        // if two modules import a third that uses top-level await.
        // https://bugs.webkit.org/show_bug.cgi?id=242740
        "top-level-await": false,
      },
    },
    define: {
      "import.meta.env.VITE_CANONICAL_BASE_URL": JSON.stringify(
        env["VITE_CANONICAL_BASE_URL"] ?? "",
      ),
      "import.meta.env.VITE_APP_VERSION": JSON.stringify(
        env["VITE_APP_VERSION"] ?? defaultAppVersion(env),
      ),
      "import.meta.env.VITE_SENTRY_FILTER_APPLICATION_ID": JSON.stringify(
        sentryFilterApplicationId,
      ),
    },
    preview: {
      headers: securityHeaders({ env, extraScriptSrc }),
    },
    plugins: plugins(site),
    worker: WORKER,
  } satisfies UserConfig;
});
