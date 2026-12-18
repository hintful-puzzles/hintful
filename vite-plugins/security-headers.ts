/** The security headers the site is served with: `_headers` for the host, and
 * the same map for `vite preview`. */

import * as child from "node:child_process";
import {
  renderHandlebars,
  type Transform,
  type VirtualPagesSet,
} from "./extra-pages.ts";

type Env = Record<string, string>;
type Headers = Record<string, string>;

export function getGitSha(env: Env): string {
  return env["VITE_GIT_SHA"]
    ? env["VITE_GIT_SHA"]
    : child.execSync("git rev-parse HEAD").toString().trim();
}

/** Point the policy's violation reports at the configured endpoint, if any. */
function addCspReporting(env: Env, csp: Record<string, string>, headers: Headers) {
  let cspReportUri = env["VITE_CSP_REPORT_URI"];
  if (!cspReportUri) return;
  if (cspReportUri.includes("sentry_key") && !cspReportUri.includes("sentry_release")) {
    // Sentry CSP reporting allows a release id.
    // Should match Sentry.init 'release' param (see main.ts).
    const gitSha = getGitSha(env);
    if (gitSha) {
      cspReportUri += `&sentry_release=${encodeURIComponent(gitSha)}`;
    }
  }
  const cspReportOrigin = new URL(cspReportUri).origin;
  if (!csp["connect-src"].includes(cspReportOrigin)) {
    // (might already be in there if same as sentryDsnOrigin)
    csp["connect-src"] += ` ${cspReportOrigin}`;
  }
  csp["report-uri"] = cspReportUri;
  csp["report-to"] = "csp-endpoint";

  headers["Reporting-Endpoints"] = `csp-endpoint="${cspReportUri}"`;
  // Sentry recommends also setting the Report-To JSON header,
  // but every browser we support either prefers Reporting-Endpoints
  // or (Firefox) only uses the report-uri from the CSP.
}

export function securityHeaders(options: {
  env: Env;
  reportOnly?: boolean;
  extraScriptSrc?: string[];
}): Headers {
  const { env, reportOnly = false, extraScriptSrc = [] } = options;
  const headers: Headers = {
    // Cloudflare defaults to Referrer-Policy: same-origin; we relax that a bit
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    // `DENY` and `SAMEORIGIN` are the only values browsers define; the `NONE`
    // this inherited is not one of them and was ignored wherever it was read.
    // The CSP's `frame-ancestors 'none'` below is what actually forbids
    // framing, so nothing was unprotected — but a header stating a value no
    // parser accepts is worse than no header, because it reads as a decision.
    // (Change this and `frame-ancestors` to "SAMEORIGIN"/'self' together if we
    // rework help-viewer to use an iframe.)
    "X-Frame-Options": "DENY",
    // No Strict-Transport-Security. The inherited comment here claimed
    // Cloudflare adds its own; measured against the deployed origin on
    // 2026-09-07, it does not — `hintful-puzzles.pages.dev` returns no HSTS
    // header at all. (It is a per-zone setting, and `pages.dev` is not our
    // zone.) That costs nothing today, because `pages.dev` is HTTPS-only and
    // has no apex we control. It becomes a real decision with the custom
    // domain, where HSTS is both worth having and awkward to reverse — so
    // decide it there, either as a zone setting or as a line in this map.
  };

  const csp: Record<string, string> = {
    "default-src": "'self'",
    // wa-icon uses fetch on icon urls that vite has inlined as data: uris
    "connect-src": `'self' data: blob:`,
    // Some accessibility extensions (and some browser anti-fingerprinting mechanisms)
    // use data: fonts.
    "font-src": "'self' data:",
    "img-src": "'self' data: blob:",
    "manifest-src": "'self'",
    "object-src": "'none'",
    // No analytics vendor origin. The policy inherited from the upstream fork
    // granted `https://static.cloudflareinsights.com` a script-src and
    // `https://cloudflareinsights.com` a connect-src unconditionally, for a
    // vendor this fork never chose and does not load — a whitelist of an unused
    // third-party script origin, which is strictly weaker for no benefit.
    //
    // They are removed rather than made conditional on `VITE_ANALYTICS_BLOCK`
    // because there is no honest conditional form for a vendor nobody has
    // picked: the block is arbitrary html, and Cloudflare's beacon posts to an
    // origin that does not appear anywhere in its own script tag, so gating
    // those two literals on a generic flag would hardcode one vendor's answer
    // behind a name that promises any vendor. Whichever change turns analytics
    // on adds the origins it needs, in the same change that adds the block.
    "script-src": ["'self'", ...extraScriptSrc, "'report-sample'"].join(" "),
    // Web Awesome uses inline styles in progress-ring and slider:
    // https://github.com/shoelace-style/webawesome/issues/1937
    "style-src": "'self' 'unsafe-inline' 'report-sample'",
    "worker-src": "'self'",
    "base-uri": "'none'",
    // (Change this to 'self' if we rework help-viewer to use an iframe)
    "frame-ancestors": "'none'",
  };

  if (env["VITE_SENTRY_DSN"]) {
    const sentryDsnOrigin = new URL(env["VITE_SENTRY_DSN"]).origin;
    csp["connect-src"] += ` ${sentryDsnOrigin}`;
    // No high-entropy client hints (`Accept-CH`): they are a fingerprinting
    // surface, and the user-agent string already tells browsers apart.
  }

  addCspReporting(env, csp, headers);

  headers[
    reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy"
  ] = Object.entries(csp)
    .map(([directive, values]) => `${directive} ${values}`)
    .join("; ");

  // Cloudflare: "Each line in the _headers file has a 2,000 character limit. The entire
  // line, including spacing, header name, and value, counts towards this limit."
  for (const [field, value] of Object.entries(headers)) {
    const length = `  ${field}: ${value}`.length;
    if (length > 2000) {
      throw new Error(`_headers line for ${field} too long: ${length} > 2000`);
    }
  }

  return headers;
}

/**
 * Cloudflare parses at most **100 rules** out of a `_headers` file — the same
 * 100 on Pages and on Workers static assets, on every plan. Exceeding it is the
 * silent-drop failure this repo keeps rediscovering: the file still ships, the
 * site still serves, and whichever rules fell off the end simply stop applying.
 *
 * A rule is a path pattern; the indented lines under it are its headers. The
 * template is written so the count does not grow with the catalog — it is ten
 * — so this is a guard against a future edit reintroducing a per-page rule, not
 * a budget anyone is expected to spend down.
 *
 * The count is asserted rather than written in a comment, because a count in
 * prose is a census nobody re-runs. `vite build` is in the commit gate, so a
 * rule-per-puzzle edit fails there rather than on a deployed origin, where
 * nothing a visitor can see would change.
 */
const CLOUDFLARE_HEADER_RULE_LIMIT = 100;

const checkHeaderRuleBudget: Transform = function (data) {
  const rendered = typeof data.html === "string" ? data.html : "";
  // Key on the shape a rule has — an unindented line naming a path pattern or a
  // full URL — not on the paths themselves, which are exactly what changes.
  const rules = rendered
    .split("\n")
    .filter((line) => /^(\/|https?:\/\/)\S*$/.test(line));
  if (rules.length === 0) {
    // Vacuity guard: an empty render would otherwise sail through the budget
    // check below while asserting nothing at all.
    this.error("_headers rendered no rules at all; the template is broken");
  }
  if (rules.length > CLOUDFLARE_HEADER_RULE_LIMIT) {
    this.error(
      `_headers has ${rules.length} rules, over Cloudflare's ` +
        `${CLOUDFLARE_HEADER_RULE_LIMIT}; the rules past the limit are dropped ` +
        "silently on the deployed origin. The template is meant to be constant " +
        "in the size of the catalog — see its header comment.",
    );
  }
  return data;
};

/** Cloudflare `_headers` — read verbatim by Pages and by Workers static
 * assets. No `puzzleIds`: the file is deliberately constant in the size of
 * the catalog (see the template's header comment). */
export function headersPage(env: Env, extraScriptSrc: string[]): VirtualPagesSet {
  return {
    virtualPages: [
      {
        urlPathname: "_headers",
        data: {
          securityHeaders: securityHeaders({ env, extraScriptSrc }),
        },
      },
    ],
    transforms: [
      renderHandlebars({ file: "templates/_headers.txt.hbs" }),
      checkHeaderRuleBudget,
    ],
    entryPoint: false,
  };
}
