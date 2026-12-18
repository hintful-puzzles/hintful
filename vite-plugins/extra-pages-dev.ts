/** What `extra-pages.ts` does in a server: finds the page a URL names, renders
 * it on request, and reloads it when a file it was rendered from changes. */

import fs from "node:fs";
import type { ServerResponse } from "node:http";
import path from "node:path";
import {
  type Connect,
  createFilter,
  type MinimalPluginContextWithoutEnvironment,
  type PreviewServer,
  type ResolvedConfig,
  type ViteDevServer,
} from "vite";
import {
  cleanUrl,
  defaultTransform,
  type ExtraPagesSet,
  makeAbsolutePath,
  renderPage,
  type Transform,
  type TransformData,
  type VirtualPagesSet,
} from "./extra-pages-render.ts";

/** What a pathname resolves to in a dev pages set: its source file or virtual
 * data. */
interface ResolvedPage {
  sourceFile?: string;
  data?: TransformData;
  resolvedPathname?: string;
}

/** A page a dev pages set serves, and the set. */
interface ManagedPage {
  pagesSet: DevPagesSet;
  resolved: ResolvedPage;
}

// Dev server helper
interface DevPagesSet {
  transforms?: Transform[];
  entryPoint: boolean;

  // For ExtraPagesSet:
  sources?: ExtraPagesSet["sources"];
  resolve?: ExtraPagesSet["resolve"];
  sourceExts?: string[];
  matchesSource?: (id: string) => boolean;

  // For VirtualPagesSet:
  virtualPages?: Map<string, TransformData>;
}

// Extract file extensions from globs. Handles:
//   **/*.md => ['.md']  (simple extension)
//   *.{md,html} => ['.md', '.html']  (brace extensions with leading dot)
//   README{.md,.rst,} => ['.md', '.rst', '']  (brace extensions with internal dots)
//   READ{ME,IT} => error
function extractGlobExtensions(patterns: string | readonly string[]): string[] {
  const exts = new Set<string>();
  for (const pattern of Array.isArray(patterns) ? patterns : [patterns]) {
    // Simple trailing extension like *.md
    const simple = pattern.match(/(\.\w+)$/);
    if (simple) {
      exts.add(simple[1]);
      continue;
    }

    // Trailing brace group like *.{md,html} or README{.md,.rst,}
    const brace = pattern.match(/(\.?)\{([^}]+)}$/);
    if (brace) {
      const outerDot = brace[1] ?? "";
      const parts = brace[2].split(",");
      for (const part of parts) {
        const ext = `${outerDot}${part}`;
        if (/^\.\w+$/.test(ext) || ext === "") {
          exts.add(ext);
        } else {
          throw new Error(
            `Unable to determine extensions for ${pattern}: invalid extension '${ext}'`,
          );
        }
      }
      continue;
    }
    throw new Error(`Unable to determine extensions for ${pattern}`);
  }
  return [...exts];
}

// Return the virtual page a pathname names, with clean URLs and index routing.
function resolveVirtualUrl(
  pathname: string,
  virtualPages: Map<string, TransformData>,
): ResolvedPage | null {
  if (virtualPages.has(pathname)) {
    return {
      data: virtualPages.get(pathname),
      resolvedPathname: pathname,
    };
  }
  // Clean URLs: /foo -> foo.html
  if (pathname !== "" && !pathname.endsWith("/") && !/\.[^.]+$/.test(pathname)) {
    const withHtml = `${pathname}.html`;
    if (virtualPages.has(withHtml)) {
      return {
        data: virtualPages.get(withHtml),
        resolvedPathname: withHtml,
      };
    }
  }
  // Index routing: /foo/ -> foo/index.html, or / -> index.html
  if (pathname.endsWith("/") || pathname === "") {
    const withIndex = `${pathname}index.html`;
    if (virtualPages.has(withIndex)) {
      return {
        data: virtualPages.get(withIndex),
        resolvedPathname: withIndex,
      };
    }
  }
  return null;
}

function isViteMagicUrl(url: URL) {
  if (url.pathname.includes("@vite")) return true;
  const viteMagicParams = ["import", "raw", "inline", "url", "v", "t"];
  return viteMagicParams.some((param) => url.searchParams.has(param));
}

/** What a server reads of the plugin. */
export interface DevState {
  readonly debug: boolean;
  config: Readonly<ResolvedConfig>;
  devPagesSets: DevPagesSet[];
}

export function constructDevPagesSet(
  pagesSet: ExtraPagesSet | VirtualPagesSet,
): DevPagesSet {
  if ("virtualPages" in pagesSet) {
    const virtualPages = new Map<string, TransformData>();
    for (const { urlPathname, data } of pagesSet.virtualPages) {
      virtualPages.set(urlPathname, data ?? {});
    }
    return {
      transforms: pagesSet.transforms,
      entryPoint: pagesSet.entryPoint ?? true,
      virtualPages,
    };
  } else {
    const sourceExts = extractGlobExtensions(pagesSet.sources);
    if (sourceExts.length < 1) {
      throw new Error(`Unable to extract extensions from glob ${pagesSet.sources}`);
    }
    const matchesSource = createFilter(pagesSet.sources, [], { resolve: false });
    return {
      transforms: pagesSet.transforms,
      entryPoint: pagesSet.entryPoint ?? true,
      sources: pagesSet.sources,
      resolve: pagesSet.resolve,
      sourceExts,
      matchesSource,
    };
  }
}

// Return resolved source file or virtual data for a pathname, if one matches.
// pathname must be relative to base (no leading '/').
function resolveUrl(
  root: string,
  pathname: string,
  pagesSet: DevPagesSet,
): ResolvedPage | null {
  if (pagesSet.virtualPages) return resolveVirtualUrl(pathname, pagesSet.virtualPages);
  return resolveSourceUrl(root, pathname, pagesSet);
}

// Return the source file a pathname names in a pages set of sources, if one
// matches and exists.
function resolveSourceUrl(
  root: string,
  pathname: string,
  pagesSet: DevPagesSet,
): ResolvedPage | null {
  // First, reverse resolve (url -> path) if configured; else keep as-is
  let sourcePathRel: string;
  if (pagesSet.resolve) {
    if (!pathname.startsWith(pagesSet.resolve.url)) {
      // Not in this pages set
      return null;
    }
    sourcePathRel = pagesSet.resolve.path + pathname.slice(pagesSet.resolve.url.length);
  } else {
    sourcePathRel = pathname;
  }

  // Remove any .html extension and handle index routing before testing
  // pagesSet.sourceExts. We only remove .html, not arbitrary extensions,
  // because the build output of this plugin is html only.
  if (sourcePathRel.endsWith(".html")) {
    sourcePathRel = sourcePathRel.slice(0, -5);
  } else if (sourcePathRel.endsWith("/") || sourcePathRel === "") {
    // Index routing
    sourcePathRel = `${sourcePathRel}index`;
  }

  // Try each possible extension looking for a match
  for (const ext of pagesSet.sourceExts ?? []) {
    // Verify that the constructed source file path would match the glob...
    const possiblePath = `${sourcePathRel}${ext}`;
    if (pagesSet.matchesSource?.(possiblePath)) {
      // ... and that it exists
      const sourceFile = makeAbsolutePath(root, possiblePath);
      if (fs.existsSync(sourceFile) && fs.statSync(sourceFile).isFile()) {
        // Canonical URL for physical files always ends in .html
        let resolvedPathname = sourcePathRel;
        if (pagesSet.resolve) {
          // Restore URL prefix: replace resolve.path with resolve.url
          resolvedPathname =
            pagesSet.resolve.url + sourcePathRel.slice(pagesSet.resolve.path.length);
        }
        resolvedPathname += ".html";
        return { sourceFile, resolvedPathname };
      }
    }
  }
  return null; // no matches
}

function findManagedPage(st: DevState, pathname: string): ManagedPage | null {
  for (const pagesSet of st.devPagesSets) {
    const resolved = resolveUrl(st.config.root, pathname, pagesSet);
    if (resolved) {
      return { pagesSet, resolved };
    }
  }
  return null;
}

function isSourceFile(st: DevState, pathname: string) {
  for (const pagesSet of st.devPagesSets) {
    if (pagesSet.matchesSource?.(pathname)) {
      return true;
    }
  }
  return false;
}

/** Tracks the files each served page was rendered from, and reloads those
 * pages when one changes; returns how a page names such a file. */
export function watchDependencies(
  st: DevState,
  devServer: ViteDevServer,
): (sourceFile: string, urlPathname: string) => void {
  // Track dependencies: map from source/template file -> set of url pathnames that depend on it
  const fileDependencies = new Map<string, Set<string>>();
  const addDependency = (sourceFile: string, urlPathname: string) => {
    const absPath = makeAbsolutePath(st.config.root, sourceFile);
    let dependencies = fileDependencies.get(absPath);
    if (!dependencies) {
      dependencies = new Set();
      fileDependencies.set(absPath, dependencies);
      devServer.watcher.add(absPath);
    }
    dependencies.add(urlPathname);
  };

  // Watch for changes to dependency files and trigger HMR
  devServer.watcher.on("change", (changedFile) => {
    const dependentPages = fileDependencies.get(changedFile);
    if (dependentPages && dependentPages.size > 0) {
      if (st.debug) {
        st.config.logger.info(
          `${changedFile} changed, reloading pages: ${[...dependentPages].join(", ")}`,
          { timestamp: true },
        );
      }
      // Trigger HMR for all pages that depend on this file
      for (const urlPathname of dependentPages) {
        devServer.hot.send({
          type: "full-reload",
          path: urlPathname,
        });
      }
    }
  });
  return addDependency;
}

/** What a server's middleware reads as it serves: the plugin's state, the
 * server, and the folders a page file may be served from. */
interface Serving {
  readonly st: DevState;
  readonly server: ViteDevServer | PreviewServer;
  readonly isDev: boolean;
  readonly base: string;
  readonly servableDirs: readonly string[];
  readonly addDependency?: (sourceFile: string, urlPathname: string) => void;
}

export function createMiddleware(
  st: DevState,
  server: ViteDevServer | PreviewServer,
  isDev: boolean,
  addDependency?: (sourceFile: string, urlPathname: string) => void,
): Connect.NextHandleFunction {
  const { config } = st;
  const sv: Serving = {
    st,
    server,
    isDev,
    base: config.base ?? "/",
    servableDirs: isDev ? [config.publicDir, config.root] : [config.build.outDir],
    addDependency,
  };

  return (req, res, next) => {
    if (!req.url) {
      return next();
    }
    const url = new URL(req.url, "http://origin-unused");
    if (isViteMagicUrl(url)) {
      // Don't process vite internals or requests for ?raw, etc.
      return next();
    }

    const originalReqUrl = req.url;
    let pathname = url.pathname;
    if (pathname.startsWith(sv.base)) {
      pathname = pathname.slice(sv.base.length);
    }

    // Don't serve source files that are part of an extra pages set.
    if (isDev && isSourceFile(st, pathname)) {
      res.statusCode = 404;
      res.end();
      return;
    }

    const managed = findManagedPage(st, pathname);
    const canonical = canonicalOf(sv, pathname, managed);
    const isPage = managed || (canonical && checkFileExists(sv, canonical));
    if (!isPage || !canonical) return next();
    if (redirectedToClean(sv, pathname, url, { req, res })) return;

    if (canonical !== pathname) {
      const newUrl = new URL(req.url, "http://origin-unused");
      newUrl.pathname = sv.base + canonical;
      req.url = newUrl.pathname + newUrl.search + newUrl.hash;

      // If we're in preview, let Vite serve the rewritten URL from dist
      if (!isDev) {
        return next();
      }
    }

    if (isDev && managed) {
      renderManaged(sv, managed, { pathname, originalReqUrl }, { req, res });
      return;
    }
    next();
  };
}

function checkFileExists({ servableDirs }: Serving, pathname: string): boolean {
  const rel = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  for (const dir of servableDirs) {
    const resolved = path.join(dir, rel);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return true;
    }
  }
  return false;
}

/** The page file `pathname` is served from: a managed page's own, an `.html`
 * path as it is, or the clean form's `.html` or `index.html` where that file
 * exists; null where none is. */
function canonicalOf(
  sv: Serving,
  pathname: string,
  managed: ManagedPage | null,
): string | null {
  if (managed) return managed.resolved.resolvedPathname ?? pathname;
  if (pathname.endsWith(".html")) return pathname;
  const html = `${pathname.replace(/\/$/, "") || "/index"}.html`;
  return checkFileExists(sv, html) ? html : null;
}

/** A request and the response it is answered with. */
interface Exchange {
  readonly req: Connect.IncomingMessage;
  readonly res: ServerResponse;
}

/** Redirect /foo.html to its clean form /foo; whether it did. */
function redirectedToClean(
  { base }: Serving,
  pathname: string,
  url: URL,
  { req, res }: Exchange,
): boolean {
  const cleaned = cleanUrl(pathname);
  if (cleaned === pathname) return false;
  const targetPath = base + cleaned;
  if (targetPath === url.pathname) return false;
  const newUrl = new URL(String(req.url), "http://origin-unused");
  newUrl.pathname = targetPath;
  res.statusCode = 308;
  res.setHeader("Location", newUrl.pathname + newUrl.search + newUrl.hash);
  res.end();
  return true;
}

/** Vite's transformIndexHtml, added to the end of each pipeline in dev for
 * env substitution, HMR, etc. */
function transformIndexHtmlOf({ isDev, server }: Serving): Transform {
  return async (data) => {
    if (!isDev) {
      return data;
    }
    const devServer = server as ViteDevServer;
    return {
      ...data,
      html: await devServer.transformIndexHtml(
        String(data.urlPathname),
        String(data.html),
        data.originalUrl ? String(data.originalUrl) : undefined,
      ),
    };
  };
}

/** A surrogate plugin context, for rendering outside hooks. */
function pluginContextProxyOf(
  config: Readonly<ResolvedConfig>,
): MinimalPluginContextWithoutEnvironment {
  return {
    info: (msg: string) => config.logger.info(msg, { timestamp: true }),
    warn: (msg: string) => config.logger.warn(msg, { timestamp: true }),
    error: (msg: string) => config.logger.error(msg, { timestamp: true }),
  } as unknown as MinimalPluginContextWithoutEnvironment;
}

/** In dev, render managed page `managed` on the fly. */
function renderManaged(
  sv: Serving,
  managed: ManagedPage,
  {
    pathname,
    originalReqUrl,
  }: { readonly pathname: string; readonly originalReqUrl: string },
  { req, res }: Exchange,
): void {
  const { config, debug } = sv.st;
  const { data, sourceFile, resolvedPathname } = managed.resolved;
  const urlPathname = resolvedPathname ?? pathname;
  if (debug) {
    config.logger.info(
      `responding to ${req.url} with ${sourceFile ?? "virtual page"} (${urlPathname})`,
      { timestamp: true },
    );
  }
  const transforms = managed.pagesSet.transforms
    ? [...managed.pagesSet.transforms]
    : [defaultTransform];
  if (managed.pagesSet.entryPoint) {
    transforms.push(transformIndexHtmlOf(sv));
  }
  renderPage(
    pathname,
    transforms,
    pluginContextProxyOf(config),
    { ...data, originalUrl: originalReqUrl },
    sourceFile,
    (watchFile) => sv.addDependency?.(watchFile, pathname),
  )
    .then((html) => {
      if (managed.pagesSet.entryPoint) {
        res.setHeader("Content-Type", "text/html");
      }
      res.statusCode = 200;
      res.end(html);
    })
    .catch((err) => {
      res.statusCode = 500;
      res.end(`Error rendering page: ${err}`);
      config.logger.error(`error rendering ${urlPathname}: ${err}`, {
        timestamp: true,
      });
    });
}
