/**
 * A page and the pipeline that renders it, for `extra-pages.ts`: the types a
 * pages set is written in, and the transforms most sets use.
 */

import fs from "node:fs";
import path from "node:path";
import { attrs as mditPluginAttrs } from "@mdit/plugin-attrs";
import { icon as mditPluginIcon } from "@mdit/plugin-icon";
import Handlebars from "handlebars";
import MarkdownIt, {
  type Options as MarkdownItOptions,
  type PresetName as MarkdownItPresetName,
} from "markdown-it";
import mditPluginAnchor from "markdown-it-anchor";
import type { MinimalPluginContextWithoutEnvironment } from "vite";

export const PLUGIN_ID = "extra-pages";

const escapeHtml = Handlebars.Utils.escapeExpression;

export type TransformAddWatchFile = (absolutePath: string) => void;

/**
 * The bag a transform pipeline passes along, open by design so a transform can
 * add whatever the template needs.
 *
 * The five keys the pipeline itself gives meaning to are **declared**, not left
 * to the index signature: they are the contract `ExtraPagesSet.transforms`
 * documents in prose — the first transform receives `sourceFile`, `source` and
 * `urlPathname`, and the last must return `html` — and a declared key is one a
 * typo cannot invent. They stay `unknown`, because a transform may legitimately
 * put anything there and every reader already narrows with `String(...)`.
 */
export type TransformData = {
  /** Absolute path to the source file. Absent for a virtual page. */
  sourceFile?: unknown;
  /** Source file content, as read. */
  source?: unknown;
  /** Pathname portion of the requested url, e.g. `puzzles/1.html`. */
  urlPathname?: unknown;
  /** The html to serve — what the last transform in a pipeline must produce. */
  html?: unknown;
  /** The dev server's original request url, where it differs from the page's. */
  originalUrl?: unknown;
} & Record<string, unknown>;
export type Transform = (
  this: MinimalPluginContextWithoutEnvironment,
  data: TransformData,
  addWatchFile?: TransformAddWatchFile, // triggers hot reload if changed
) => TransformData | Promise<TransformData>;

export interface ExtraPagesSet {
  /**
   * Glob expressions identifying source files to include/exclude from this set.
   * Uses tinyglobby.
   */
  sources: string | readonly string[];

  /**
   * Map sources to urls: the `url` prefix is replaced with `path` to get the
   * local file. (The resulting path must appear within `sources` globs.)
   */
  resolve?: {
    url: string;
    path: string;
  };

  /**
   * Whether to treat these files as entry points (rollup inputs).
   * Default true. Set to false for auxiliary files like _headers, robots.txt, etc.
   */
  entryPoint?: boolean;

  /**
   * Pipeline of transform functions.
   * Each is called with the result of the previous transform.
   *
   * The first function gets:
   *   sourceFile: absolute path to source file
   *   source: source file content
   *   urlPathname: pathname portion of requested url
   *
   * The last function in the pipeline must return (at least):
   *   html: the html content to serve.
   *
   * If not provided, the default transform outputs `source` as `html`.
   */
  transforms?: Transform[];
}

export interface VirtualPagesSet {
  virtualPages: Array<{
    urlPathname: string; // e.g. "puzzles/1.html"

    /**
     * Initial data to pass to the transform pipeline.
     * (Provide {source: htmlContent} if you aren't defining any transforms,
     * or arbitrary data objects for template transforms.)
     */
    data?: TransformData;
  }>;

  /**
   * Whether to treat these files as entry points (rollup inputs).
   * Default true. Set to false for auxiliary files like _headers, robots.txt, etc.
   */
  entryPoint?: boolean;

  /**
   * Pipeline of transform functions.
   * The first function gets:
   *   urlPathname: pathname portion of requested url
   *   ...data: from the matching virtualPages entry
   */
  transforms?: Transform[];
}

// Fallback when no transforms provided: treats source as output html.
export const defaultTransform: Transform = (data) => ({ html: data.source, ...data });

export function cleanUrl(pathname: string): string {
  if (!pathname.endsWith(".html")) {
    return pathname;
  }
  let cleaned = pathname.slice(0, -5);
  if (cleaned === "index") {
    cleaned = "";
  } else if (cleaned.endsWith("/index")) {
    cleaned = cleaned.slice(0, -5);
  }
  return cleaned;
}

export function makeAbsolutePath(root: string, filePath: string): string {
  return path.isAbsolute(filePath) ? filePath : path.join(root, filePath);
}

export async function renderPage(
  urlPathname: string,
  transforms: Transform[] | null,
  pluginContext: MinimalPluginContextWithoutEnvironment,
  initialData: TransformData = {},
  sourceFile?: string, // absolute path
  addWatchFile?: TransformAddWatchFile,
) {
  let data: TransformData = { ...initialData, urlPathname };
  if (sourceFile) {
    addWatchFile?.(sourceFile);
    const source = fs.readFileSync(sourceFile).toString();
    data = { ...data, source, sourceFile };
  }

  for (const transform of transforms ?? [defaultTransform]) {
    data = await transform.call(pluginContext, data, addWatchFile);
  }
  if (!Object.hasOwn(data, "html")) {
    const keys = Object.keys(data).join(", ");
    const context = sourceFile ? `page ${sourceFile}` : `virtual page ${urlPathname}`;
    pluginContext.error(
      `transforms pipeline for ${context} did not return 'html'. Got ${keys}`,
    );
  }
  return data.html ? String(data.html) : "";
}

//
// Some helpful transforms
//

/**
 * The stylesheet a help glyph's picture actually comes from. A `::name::` in a
 * page renders `<span class="icon icon-name">`, and `--icon` on `.icon-name` is
 * the only thing that puts an image there — the app's own icon map
 * (`src/icons.ts`) is never loaded by a help page.
 */
const HELP_STYLESHEET = "src/css/help.css";

/** The `.icon-*` rules `help.css` defines, read once per build. Lazily, because
 * `renderMarkdown` is constructed before a build begins. */
let helpIconRules: Set<string> | null = null;

/**
 * The names `help.css` defines a picture for.
 *
 * Checked at build time rather than in a test: an unresolved class renders as
 * **empty space**, with no error from markdown-it, from Vite, or from the
 * browser, so nothing downstream would ever report it. `vite build` is in the
 * pre-commit gate, so failing here fails the commit. (The paired test in
 * `src/guards/help-coverage.test.ts` cannot do it: Vitest stubs every CSS import to the
 * empty string, `?raw` included.)
 */
function definedHelpIcons(): Set<string> {
  if (helpIconRules) return helpIconRules;
  const css = fs.readFileSync(HELP_STYLESHEET, "utf8");
  const names = [...css.matchAll(/^\.icon-([a-z0-9-]+)\s*\{/gm)].map((m) => m[1]);
  if (names.length === 0) {
    // A rule pattern that stopped matching would wave every glyph through.
    throw new Error(`${PLUGIN_ID}: no \`.icon-*\` rules found in ${HELP_STYLESHEET}`);
  }
  helpIconRules = new Set(names);
  return helpIconRules;
}

/**
 * A transform that renders `source` as markdown, adding `html` and `body_html`
 * (both the rendered markdown) and `title` (the first H1) to the data.
 */
export const renderMarkdown = (
  config?: MarkdownItPresetName | MarkdownItOptions,
): Transform => {
  const md = // ugh, TS overload confusion
    config === undefined
      ? new MarkdownIt()
      : typeof config === "string"
        ? new MarkdownIt(config)
        : new MarkdownIt(config);

  md.use(mditPluginIcon, {
    render: (raw) => {
      const parts = raw.split("|");
      if (parts.length < 1) {
        return `::${escapeHtml(raw)}::`; // ???
      }
      const iconName = parts.shift()?.trim() ?? "";
      if (!iconName) {
        throw new Error(`Invalid empty icon name in: '${raw}'`);
      }
      const iconClass = `icon-${iconName}`;
      if (!definedHelpIcons().has(iconName)) {
        throw new Error(
          `${PLUGIN_ID}: help page uses '::${iconName}::' but ${HELP_STYLESHEET} ` +
            `defines no '.${iconClass}' rule — it would render as blank space. ` +
            `Add the rule, pointing at the same icon 'src/icons.ts' uses.`,
        );
      }
      const label = parts.length > 0 ? parts.join("|").trim() : "";
      const aria = label
        ? `role="img" aria-label="${escapeHtml(label)}"`
        : `aria-hidden="true"`;
      // Use an image mask (baseline 2023) to render icon in currentColor
      // (for dark mode, etc.). See corresponding rule in help.css.
      return `<span class="icon ${iconClass}" ${aria}></span>`;
    },
  });

  md.use(mditPluginAttrs);
  md.use(mditPluginAnchor);

  return (data) => {
    if (!data.source) {
      throw new Error(
        `renderMarkdown transform requires source, got ${Object.keys(data).join(", ")}`,
      );
    }

    // Extract first h1 from markdown as title, else fall back to source basename
    const title =
      String(data.source).match(/^#\s+(.+)$/m)?.[1] ??
      path.basename(data.sourceFile ? String(data.sourceFile) : "", ".md");
    const html = md.render(String(data.source));
    return {
      ...data,
      title,
      body_html: html,
      html,
    };
  };
};

/**
 * Creates a transform function that renders a Handlebars template.
 */
export interface RenderHandlebarsOptions {
  content?: string;
  file?: string;
  partials?: Record<string, string>;
  partialFiles?: Record<string, string>;
}

export const renderHandlebars =
  (options: RenderHandlebarsOptions): Transform =>
  async (data, addWatchFile) => {
    let templateContent: string;
    if (options.file) {
      addWatchFile?.(options.file);
      templateContent = fs.readFileSync(options.file, "utf8");
    } else {
      templateContent = options.content ?? "";
    }

    const instance = Handlebars.create();

    if (options.partials) {
      for (const [name, content] of Object.entries(options.partials)) {
        instance.registerPartial(name, content);
      }
    }
    if (options.partialFiles) {
      for (const [name, filePath] of Object.entries(options.partialFiles)) {
        addWatchFile?.(filePath);
        instance.registerPartial(name, fs.readFileSync(filePath, "utf8"));
      }
    }

    const template = instance.compile(templateContent);
    const html = template(data);
    return { ...data, html };
  };
