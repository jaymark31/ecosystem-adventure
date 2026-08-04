/* =====================================================================
   check.js
   Simple development syntax checker. Verifies every .js file in the
   project parses as a valid ES module. Run with:  npm run check
   ===================================================================== */

import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { spawnSync } from "child_process";

const root = process.cwd();
const files = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!["node_modules", ".git", "assets"].includes(entry)) walk(full);
    } else if (entry.endsWith(".js") || entry.endsWith(".mjs")) {
      files.push(full);
    }
  }
}
walk(root);

let failed = 0;
for (const f of files) {
  // node --check parses the file as ESM (package.json has type: module).
  const res = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
  if (res.status !== 0) {
    failed++;
    console.log(`FAIL  ${f}\n${res.stderr || res.stdout}`);
  } else {
    console.log(`OK    ${f.replace(root + "\\", "")}`);
  }
}

console.log(failed === 0 ? `\nAll ${files.length} files OK.` : `\n${failed} file(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
