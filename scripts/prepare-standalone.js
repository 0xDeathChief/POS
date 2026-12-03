// Runs after `next build`, before electron-builder.
// 1. Checks the Next.js standalone build is where main.js expects it.
// 2. Copies mysql2 and ALL of its dependencies into the standalone folder,
//    because main.js loads mysql2 from resources/standalone/node_modules.
// 3. Removes any .env file so secrets are never packaged.

const fs = require("fs");
const path = require("path");

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");
const standaloneModules = path.join(standalone, "node_modules");

function fail(message) {
  console.error(`\n[prepare-standalone] ERROR: ${message}\n`);
  process.exit(1);
}

if (!fs.existsSync(path.join(standalone, "server.js"))) {
  fail(
    ".next/standalone/server.js was not found.\n" +
      '  - Add  output: "standalone"  to next.config\n' +
      "  - If server.js is inside a nested folder (e.g. .next/standalone/hvac-pos/server.js),\n" +
      "    add  outputFileTracingRoot: __dirname  to next.config and rebuild.",
  );
}

if (!fs.existsSync(path.join(root, ".next", "static"))) {
  fail(".next/static was not found. Run `next build` first.");
}

// Find node_modules/<name> by walking up from a directory (normal Node lookup).
function findPackageDir(name, fromDir) {
  let dir = fromDir;

  for (;;) {
    const candidate = path.join(dir, "node_modules", name);

    if (fs.existsSync(path.join(candidate, "package.json"))) {
      return candidate;
    }

    const parent = path.dirname(dir);

    if (parent === dir) return null;

    dir = parent;
  }
}

// Collect a package and everything it needs at runtime.
const packages = new Map(); // name -> source directory

function collect(name, fromDir) {
  if (packages.has(name)) return;

  const dir = findPackageDir(name, fromDir);

  if (!dir) {
    fail(`Package "${name}" is not installed. Run npm install.`);
  }

  packages.set(name, dir);

  const manifest = JSON.parse(
    fs.readFileSync(path.join(dir, "package.json"), "utf8"),
  );

  for (const dependency of Object.keys(manifest.dependencies || {})) {
    collect(dependency, dir);
  }
}

collect("mysql2", root);

fs.mkdirSync(standaloneModules, { recursive: true });

for (const [name, source] of packages) {
  fs.cpSync(source, path.join(standaloneModules, name), {
    recursive: true,
    force: true,
  });
}

console.log(
  `[prepare-standalone] Copied ${packages.size} packages: ${[...packages.keys()].join(", ")}`,
);

if (!fs.existsSync(path.join(standaloneModules, "mysql2", "promise.js"))) {
  fail("mysql2/promise.js is missing from the standalone folder.");
}

// Never ship environment files.
for (const entry of fs.readdirSync(standalone)) {
  if (entry === ".env" || entry.startsWith(".env.")) {
    fs.rmSync(path.join(standalone, entry), { force: true });
    console.log(`[prepare-standalone] Removed ${entry} from the build.`);
  }
}

console.log("[prepare-standalone] OK");