/** What `extra-pages.ts` does in a build: names the pages, makes the entry
 * pages rollup inputs, and emits the rest as assets. */

import { globSync } from "tinyglobby";
import type { IndexHtmlTransformContext, Rollup } from "vite";
import {
  cleanUrl,
  type ExtraPagesSet,
  makeAbsolutePath,
  renderPage,
  type Transform,
  type TransformData,
  type VirtualPagesSet,
} from "./extra-pages-render.ts";

// Build command helper
export interface BuildPagesSet {
  transforms?: Transform[];
  entryPoint: boolean;

  // requested url.pathname => resolved absolute source path (ExtraPagesSet)
  //                        => initial transform pipeline data (VirtualPagesSet)
  pages: Map<string, { sourceFile?: string; data?: TransformData }>;
}

/** Renders and emits the pages that are not entry points. */
export async function emitAssetPages(
  buildPagesSets: readonly BuildPagesSet[],
  context: Rollup.PluginContext,
): Promise<void> {
  for (const pagesSet of buildPagesSets.filter(({ entryPoint }) => !entryPoint)) {
    for (const [id, page] of pagesSet.pages) {
      const content = await renderPage(
        cleanUrl(id),
        pagesSet.transforms ?? null,
        context,
        page.data,
        page.sourceFile,
        (file) => context.addWatchFile(file),
      );
      context.emitFile({ type: "asset", fileName: id, source: content });
    }
  }
}

export function constructBuildPagesSet(
  root: string,
  pagesSet: ExtraPagesSet | VirtualPagesSet,
): BuildPagesSet {
  const pages = new Map<string, { sourceFile?: string; data?: TransformData }>();

  if ("virtualPages" in pagesSet) {
    for (const { urlPathname, data } of pagesSet.virtualPages) {
      pages.set(urlPathname, { data });
    }
  } else {
    for (const filePath of globSync(pagesSet.sources)) {
      const absFilePath = makeAbsolutePath(root, filePath);
      let urlPath = filePath;
      if (pagesSet.resolve && filePath.startsWith(pagesSet.resolve.path)) {
        urlPath = pagesSet.resolve.url + filePath.slice(pagesSet.resolve.path.length);
      }
      // Switch source extension (e.g., .md) to .html to handle as index page.
      urlPath = urlPath.replace(/\.[^.]+$/, ".html");
      pages.set(urlPath, { sourceFile: absFilePath });
    }
  }

  return {
    transforms: pagesSet.transforms,
    entryPoint: pagesSet.entryPoint ?? true,
    pages,
  };
}

/** Adds the entry-point pages to rollup's inputs. */
export function addEntryPoints(
  buildPagesSets: readonly BuildPagesSet[],
  options: { input?: string | string[] | Record<string, string> },
): void {
  const extraInputs = buildPagesSets
    .filter(({ entryPoint }) => entryPoint)
    .flatMap((pagesSet) => [...pagesSet.pages.keys()]);
  if (extraInputs.length === 0) {
    return;
  }

  if (typeof options.input === "string") {
    options.input = [...new Set([...extraInputs, options.input])];
  } else if (Array.isArray(options.input)) {
    options.input = [...new Set([...extraInputs, ...options.input])];
  } else if (typeof options.input === "object") {
    options.input = {
      ...Object.fromEntries(extraInputs.map((id) => [id, id])),
      ...options.input,
    };
  } else if (options.input === undefined) {
    options.input = extraInputs;
  }
}

// Safari workaround:
// Vite's code splitting injects _shared_ chunks (used by multiple entry points)
// as parallel <script type="module" src="...">, to prevent waterfalls.
// This can cause a broken Safari module graph, stalling execution, if any
// two modules import from a third module that uses top-level await.
// https://bugs.webkit.org/show_bug.cgi?id=242740
// An effective workaround seems to be converting hoisted, code-split chunks
// to <link rel="modulepreload">, which somehow avoids the problem. (Vite
// already prefers <link rel="modulepreload"> for non-shared chunks.)
export function preloadSharedChunks(
  html: string,
  ctx: IndexHtmlTransformContext,
): string {
  // Only run if we have a bundle (build mode).
  // Only process entry chunks (which includes html entry points).
  if (!ctx.bundle || !ctx.chunk?.isEntry) {
    return html;
  }

  // Figure out which scripts are the root modules from the original html
  // and which were added by Vite's code splitting.
  // (Looking at a single level of imports is sufficient.)
  const rootImports = new Set(ctx.chunk.imports);
  const codeSplitImports = new Set<string>();
  for (const rootImport of rootImports) {
    const chunk = ctx.bundle[rootImport];
    if (chunk && "imports" in chunk) {
      for (const subImport of chunk.imports) {
        codeSplitImports.add(subImport);
        rootImports.delete(subImport);
      }
    }
  }
  if (codeSplitImports.size < 1) {
    return html;
  }
  // For the codeSplitImports, convert:
  //   <script type="module" [crossorigin] src="..."></script>
  // to:
  //   <link rel="modulepreload" [crossorigin] href="...">
  //
  // In non-shared-chunk cases, vite may have _already_ generated
  // <link rel="modulepreload"> for what we've (mis-)identified as rootImports.
  // That's OK, leave those unchanged. (vite has also included an actual root
  // script module, probably ctx.chunk.fileName.)
  return html.replace(
    /<script\s+type="module"\s+([^>]*)\s*src="\/([^"]+)"([^>]*)><\/script>/g,
    (scriptTag, attrs1, src, attrs2) => {
      if (codeSplitImports.has(src)) {
        // Preserve crossorigin, integrity, nonce, etc. attrs.
        return `<link rel="modulepreload" ${attrs1}href="/${src}"${attrs2}>`;
      } else {
        return scriptTag;
      }
    },
  );
}
