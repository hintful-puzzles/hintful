"""Records the sorts the compiler gives each definition parameter, name and call,
and converts every description with them. One-off, deleted with the converter.

Edits the compiler for one run and restores it. A converted file that fails the
typecheck or `describe/converted.test.ts` is not committed.

    python3 scripts/record-description-sorts.py
"""

import collections
import glob
import os
import subprocess
import tempfile

COMPILE = "src/describe/compile-expr.ts"
TEST = "src/describe/zz-sorts.test.ts"
OUT = os.path.join(tempfile.mkdtemp(), "sorts.json")

original = open(COMPILE).read()
hooked = original.replace(
    "export function compileExpr(e: Expr, scope: Scope, env: Env, out: Out): Val {",
    """export function compileExpr(e: Expr, scope: Scope, env: Env, out: Out): Val {
  const v = compileExprImpl(e, scope, env, out);
  if (e.k === "name" && !scope.has(e.name))
    (globalThis as any).__node?.("name", e.name, v.sort);
  if (e.k === "call") (globalThis as any).__node?.("call", e.fn, v.sort);
  return v;
}

function compileExprImpl(e: Expr, scope: Scope, env: Env, out: Out): Val {""",
)
hooked = hooked.replace(
    "  const fixing = env.prelude?.fixing ?? null;\n  const last = vs.length - 1;\n",
    "  const fixing = env.prelude?.fixing ?? null;\n  const last = vs.length - 1;\n"
    "  (globalThis as any).__sorts?.(fn, def.params, vs);\n",
)
assert hooked.count("__node") == 2 and "__sorts" in hooked

test = """import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { loadDescriptionFile } from "./load.ts";
import { compileSource } from "./sources.ts";

const yaml = import.meta.glob<string>("../**/*.description.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});

it("dumps sorts", () => {
  const all = new Map(
    Object.entries(yaml).map(([p, text]) => {
      const source = p.replace(/^\\.\\.\\//, "src/");
      return [source, loadDescriptionFile(text, source)];
    }),
  );
  const out: Record<string, string[]> = {};
  let failed = 0;
  for (const [source, file] of all) {
    const game = (file as any).game;
    const add = (id: string, sort: unknown) => {
      const s = JSON.stringify(sort);
      out[id] ??= [];
      if (!out[id].includes(s)) out[id].push(s);
    };
    (globalThis as any).__sorts = (fn: string, params: string[], vs: any[]) =>
      params.forEach((p, i) => add(`${game}.${fn}.${p}`, vs[i].sort));
    (globalThis as any).__node = (k: string, n: string, sort: unknown) =>
      add(`${k}:${game}.${n}`, sort);
    try {
      compileSource(source, all);
    } catch {
      failed++;
    }
  }
  console.log("failed to compile", failed);
  writeFileSync(process.env.SORTS as string, JSON.stringify(out));
}, 300000);
"""

try:
    open(COMPILE, "w").write(hooked)
    open(TEST, "w").write(test)
    r = subprocess.run(
        ["npx", "vitest", "run", TEST],
        env=dict(os.environ, SORTS=OUT), capture_output=True, text=True, timeout=500,
    )
    print("\n".join(l for l in r.stdout.splitlines() if "failed" in l or "Test" in l))
finally:
    open(COMPILE, "w").write(original)
    os.remove(TEST)

errors = collections.defaultdict(list)
files = glob.glob("src/**/*.description.yaml", recursive=True)
for f in files:
    r = subprocess.run(
        ["node", "scripts/convert-descriptions.ts", f],
        env=dict(os.environ, SORTS=OUT), capture_output=True, text=True, timeout=60,
    )
    if r.returncode:
        found = [l for l in r.stderr.splitlines() if "Error" in l and not l.startswith("    at")]
        errors[found[0][:200] if found else r.stderr[-300:]].append(f.split("/")[-1].split(".")[0])
print(len(files), "descriptions,", sum(map(len, errors.values())), "not converted")
for message, names in sorted(errors.items(), key=lambda e: -len(e[1])):
    print(len(names), message, names[:8])
