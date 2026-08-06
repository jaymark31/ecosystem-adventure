/* =====================================================================
   bundle.js
   Builds assets/bundle.js — a single classic <script> containing every
   game module (import/export statements resolved away). It lets the game
   run when index.html is opened directly from disk (file://), where
   Chromium blocks ES-module loading via CORS.

   The bundle is a generated artifact: after editing any game source, run
     node scripts/bundle.js
   to regenerate it.

   Run with:  node scripts/bundle.js
   ===================================================================== */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets", "bundle.js");

// Development/test harnesses that are never part of the game itself.
const EXCLUDE = /(^|\/)(check|smoke|flow|gen-icons|verify_\w+|bundle)\.js$/i;

const IMPORT_FROM = /^import\s+([\s\S]*?)\s+from\s*["']([^"']+)["']\s*;?/gm;
const IMPORT_SIDE = /^import\s*["']([^"']+)["']\s*;?/gm;

/** Recursively list game source files (scripts + scenes + main.js). */
function listSources() {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".js") && !EXCLUDE.test(entry.name)) files.push(p);
    }
  };
  walk(path.join(ROOT, "scripts"));
  walk(path.join(ROOT, "scenes"));
  files.push(path.join(ROOT, "main.js"));
  return files;
}

/** Parse an import specifier like `X` / `{ a, b as c }` / `X, { a }`. */
function parseSpec(spec) {
  const out = { defaultName: null, named: [] };
  const brace = spec.indexOf("{");
  if (brace === -1) {
    const t = spec.trim();
    if (t) out.defaultName = t;
    return out;
  }
  const before = spec.slice(0, brace).replace(/,\s*$/, "").trim();
  if (before) out.defaultName = before;
  const inner = spec
    .slice(brace)
    .replace(/^\s*\{\s*/, "")
    .replace(/\s*\}\s*$/, "")
    .trim();
  for (const part of inner.split(",")) {
    const p = part.trim();
    if (!p) continue;
    const m = p.match(/^([\w$]+)\s+as\s+([\w$]+)$/);
    out.named.push(m ? { orig: m[1], alias: m[2] } : { orig: p, alias: p });
  }
  return out;
}

/** The binding name a module exports by default (or null if anonymous). */
function defaultExportName(src, file) {
  let m = src.match(/export\s+default\s+(?:class|function)\s+(\w+)/);
  if (m) return m[1];
  m = src.match(/export\s+default\s+(\w+)\s*;/);
  if (m) return m[1];
  m = src.match(/export\s+default\s*[\{\[]/);
  if (m) return path.basename(file).replace(/\.js$/, "");
  return null;
}

/** Topologically sort files so dependencies always come first. */
function topoSort(files) {
  const byPath = new Map();
  for (const f of files) byPath.set(path.normalize(f), { file: f, deps: [], state: 0 });
  const src = new Map(files.map((f) => [f, fs.readFileSync(f, "utf8")]));

  for (const f of files) {
    const node = byPath.get(path.normalize(f));
    const text = src.get(f);
    let m;
    IMPORT_FROM.lastIndex = 0;
    while ((m = IMPORT_FROM.exec(text))) {
      const spec = m[1].trim();
      if (spec.includes("puppeteer") || spec.includes("node:")) continue;
      const target = path.normalize(path.resolve(path.dirname(f), m[2]));
      if (byPath.has(target)) node.deps.push(target);
    }
  }

  const order = [];
  const stack = [];
  const visit = (key) => {
    const node = byPath.get(key);
    if (node.state === 2) return;
    if (node.state === 1) {
      throw new Error(`Circular import detected: ${stack.concat([node.file]).join(" -> ")}`);
    }
    node.state = 1;
    stack.push(node.file);
    for (const d of node.deps) visit(d);
    stack.pop();
    node.state = 2;
    order.push(node.file);
  };
  for (const f of files) visit(path.normalize(f));
  return order;
}

/** Strip imports/exports and rebind aliases into one shared scope. */
function transform(text, file, defaultName) {
  let out = text;
  // Side-effect imports (rare) — order already guarantees they ran.
  out = out.replace(IMPORT_SIDE, (m) => "");

  // Imports with bindings.
  out = out.replace(IMPORT_FROM, (full, specText, p) => {
    const spec = parseSpec(specText);
    const target = path.normalize(path.resolve(path.dirname(file), p));
    if (!fs.existsSync(target)) return ""; // node builtin or out-of-tree
    const bindings = [];
    if (spec.defaultName) {
      const targetName = defaultExportName(fs.readFileSync(target, "utf8"), target) || path.basename(target).replace(/\.js$/, "");
      if (spec.defaultName !== targetName) bindings.push(`var ${spec.defaultName} = ${targetName};`);
    }
    for (const { orig, alias } of spec.named) {
      if (orig !== alias) bindings.push(`var ${alias} = ${orig};`);
    }
    return bindings.length ? bindings.join("\n") : "";
  });

  // export default class X -> class X
  out = out.replace(/export\s+default\s+(class|function)\s+(\w+)/g, "$1 $2");
  // export default { ... } / [ ... ] -> const <name> = ...
  out = out.replace(/export\s+default\s*(?=[\[\{])/g, `const ${defaultName} = `);
  // export default Identifier; -> (remove; identifier stays in scope)
  out = out.replace(/export\s+default\s+(\w+)\s*;/g, "");
  // export const/let/var/function/class -> const/...
  out = out.replace(/\bexport\s+(?=(?:const|let|var|function|class)\s)/g, "");
  // export { a, b }; -> removed
  out = out.replace(/export\s*\{[\s\S]*?\}\s*;?/g, "");

  return out;
}

/** Top-level const/let/class names per module (collisions are fatal once
 *  everything shares one scope). */
function checkTopLevelCollisions(order) {
  const seen = new Map();
  for (const f of order) {
    const text = fs.readFileSync(f, "utf8");
    const re = /^(?:export\s+)?(?:const|let|class)\s+(\w+)/gm;
    let m;
    while ((m = re.exec(text))) {
      const name = m[1];
      if (seen.has(name)) {
        throw new Error(
          `Top-level identifier "${name}" is declared in both ${seen.get(name)} and ${path.basename(f)} ` +
            "(ES modules isolate these, but the single-file bundle shares one scope — rename one of them)."
        );
      }
      seen.set(name, path.basename(f));
    }
  }
}

function main() {
  const files = listSources();
  const order = topoSort(files);
  checkTopLevelCollisions(order);

  const parts = [];
  for (const f of order) {
    let src = fs.readFileSync(f, "utf8");
    const defaultName = defaultExportName(src, f);
    src = transform(src, f, defaultName);
    parts.push(
      `/* --- ${path.relative(ROOT, f).replace(/\\/g, "/")} --- */\n${src.trim()}`
    );
  }

  const header =
    "/*! Ecosystem Adventure single-file bundle. GENERATED by scripts/bundle.js — do not edit by hand. */";
  const body = `${header}\n(function () {\n"use strict";\n${parts.join("\n\n")}\n})();\n`;

  fs.writeFileSync(OUT, body);
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${files.length} modules, ${(body.length / 1024).toFixed(0)} KB)`);
}

main();
