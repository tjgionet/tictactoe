// Builds the game as a static site for GitHub Pages (owner-added; the factory never changes this file).
// The same transform the dev server (src/serve.ts) applies per request, once: every browser module in src/ has its
// TypeScript types stripped with node:module's stripTypeScriptTypes and its ./x.ts imports rewritten to ./x.js;
// index.html and the CSS are copied as they are. Paths stay relative, so the site works under /tictactoe/.
// Run: node scripts/build-pages.ts [outDir], default _site.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripTypeScriptTypes } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] ?? "_site");
/** Node-only files that are not part of the page. */
const SERVER_ONLY = new Set(["serve.ts"]);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "src"), { recursive: true });
fs.copyFileSync(path.join(root, "index.html"), path.join(out, "index.html"));
const built: string[] = ["index.html"];
for (const name of fs.readdirSync(path.join(root, "src")).sort()) {
  const from = path.join(root, "src", name);
  if (!fs.statSync(from).isFile() || SERVER_ONLY.has(name)) continue;
  if (name.endsWith(".ts")) {
    const js = stripTypeScriptTypes(fs.readFileSync(from, "utf8")).replace(/(from\s+['"])([^'"]+)\.ts(['"])/g, "$1$2.js$3");
    fs.writeFileSync(path.join(out, "src", name.replace(/\.ts$/, ".js")), js);
    built.push(`src/${name.replace(/\.ts$/, ".js")}`);
  } else if (/\.(css|png|svg|ico)$/.test(name)) {
    fs.copyFileSync(from, path.join(out, "src", name));
    built.push(`src/${name}`);
  }
}
// GitHub Pages runs Jekyll unless told not to; this site has nothing for it.
fs.writeFileSync(path.join(out, ".nojekyll"), "");
console.log(`Built ${built.length} files into ${path.relative(root, out) || "."}: ${built.join(", ")}`);
