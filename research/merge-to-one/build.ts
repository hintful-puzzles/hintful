/**
 * Writes the prototype as one page that needs no server: `node <this file>
 * <out.html>`, from the repository's root.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";

const root = process.cwd();
const out = process.argv[2];
if (out === undefined) throw new Error("usage: node build.ts <out.html>");
const built = await build({
  root,
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    minify: false,
    target: "es2022",
    lib: {
      entry: path.join(import.meta.dirname, "play.ts"),
      formats: ["iife"],
      name: "mergeToOne",
    },
  },
});
const [{ output }] = [built].flat() as { output: { code: string }[] }[];
const page = readFileSync(path.join(import.meta.dirname, "page.html"), "utf8");
writeFileSync(
  out,
  page.replace("/*SCRIPT*/", () => output[0].code.replaceAll("</script", "<\\/script")),
);
