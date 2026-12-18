/**
 * Vite plugin that allows programmatically constructing additional index pages
 * from sets of markdown or html (or anything else) source files.
 *
 * Vite applies its static asset handling to any linked assets in the resulting
 * pages, so hashed assets are automatically included in the build.
 */

import type { Plugin, ResolvedConfig } from "vite";
import {
  addEntryPoints,
  type BuildPagesSet,
  constructBuildPagesSet,
  emitAssetPages,
  preloadSharedChunks,
} from "./extra-pages-build.ts";
import {
  constructDevPagesSet,
  createMiddleware,
  type DevState,
  watchDependencies,
} from "./extra-pages-dev.ts";
import {
  cleanUrl,
  type ExtraPagesSet,
  PLUGIN_ID,
  renderPage,
  type VirtualPagesSet,
} from "./extra-pages-render.ts";

export {
  type ExtraPagesSet,
  renderHandlebars,
  renderMarkdown,
  type Transform,
  type TransformData,
  type VirtualPagesSet,
} from "./extra-pages-render.ts";

export interface ExtraPagesPluginOptions {
  /**
   * Sets of source files to treat as additional index pages,
   * possibly with transformations.
   */
  pages?: (ExtraPagesSet | VirtualPagesSet)[];

  /**
   * Whether to output routing information. Default false.
   */
  debug?: boolean;
}

/** What the plugin holds between its hooks: the resolved config, and the
 * pages sets read from it for a build or for a server. */
interface PluginState extends DevState {
  buildPagesSets: BuildPagesSet[];
}

export const extraPages = (options: ExtraPagesPluginOptions = {}): Plugin => {
  const st: PluginState = {
    debug: options.debug ?? false,
    config: undefined as unknown as Readonly<ResolvedConfig>,
    buildPagesSets: [],
    devPagesSets: [],
  };

  return {
    name: PLUGIN_ID,

    configResolved(resolvedConfig) {
      st.config = resolvedConfig;
      if (!options.pages) {
        return;
      }
      if (st.config.command === "build") {
        st.buildPagesSets = options.pages.map((p) =>
          constructBuildPagesSet(st.config.root, p),
        );
      }
      if (st.config.command === "serve") {
        st.devPagesSets = options.pages.map(constructDevPagesSet);
      }
    },

    configureServer(devServer) {
      devServer.middlewares.use(
        createMiddleware(st, devServer, true, watchDependencies(st, devServer)),
      );
    },

    configurePreviewServer(previewServer) {
      previewServer.middlewares.use(createMiddleware(st, previewServer, false));
    },

    transformIndexHtml: {
      order: "post",
      handler: preloadSharedChunks,
    },

    options: {
      handler(options) {
        addEntryPoints(st.buildPagesSets, options);
      },
    },

    resolveId(id, _importer, _options) {
      for (const pagesSet of st.buildPagesSets) {
        if (pagesSet.pages.has(id)) {
          return {
            id,
            meta: { [PLUGIN_ID]: { pagesSet } },
          };
        }
      }
      return null;
    },

    async load(id) {
      const pagesSet: BuildPagesSet | null =
        this.getModuleInfo(id)?.meta?.[PLUGIN_ID]?.pagesSet ?? null;
      if (pagesSet) {
        const page = pagesSet.pages.get(id);
        if (!page) {
          // Shouldn't have meta[PLUGIN_ID] if id not in pagesSet
          throw new Error(`Inconsistency between resolveId and load for id='${id}'`);
        }
        const html = await renderPage(
          cleanUrl(id),
          pagesSet.transforms ?? null,
          this,
          page.data,
          page.sourceFile,
          (file) => this.addWatchFile(file),
        );
        if (st.debug) {
          const from = page.sourceFile ?? "virtual page";
          this.info(`generated ${id} from ${from}`);
        }
        return html;
      }
      return null;
    },

    async generateBundle(_options, _bundle) {
      await emitAssetPages(st.buildPagesSets, this);
    },
  };
};
