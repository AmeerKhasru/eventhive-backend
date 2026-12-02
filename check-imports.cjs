const fs = require("fs");
const path = require("path");
const fix = process.argv.includes("--fix");

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : [];
  });

const re = /(from\s+|import\s*\(\s*|import\s+)(["'])(\.{1,2}(?:\/[^"']*)?)\2/g;

for (const file of walk("src")) {
  const src = fs.readFileSync(file, "utf8");
  let changed = false;

  const out = src.replace(re, (m, pre, q, spec) => {
    if (/\.(js|json)$/.test(spec)) return m;

    const base = path.resolve(path.dirname(file), spec);
    let next = null;

    if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
      if (fs.existsSync(path.join(base, "index.ts"))) {
        next = spec.replace(/\/$/, "") + "/index.js";
      }
    } else if (fs.existsSync(base + ".ts")) {
      next = spec + ".js";
    }

    if (!next) {
      console.log(`UNRESOLVED  ${file}: ${spec}`);
      return m;
    }

    console.log(`${file}: ${spec}  ->  ${next}`);
    changed = true;
    return `${pre}${q}${next}${q}`;
  });

  if (fix && changed) fs.writeFileSync(file, out);
}