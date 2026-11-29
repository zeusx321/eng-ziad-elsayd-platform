import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, ".tmp-tests");

fs.rmSync(outDir, { recursive: true, force: true });

try {
  const tscBin = path.join(
    rootDir,
    "node_modules",
    "typescript",
    "bin",
    "tsc"
  );
  execFileSync(process.execPath, [tscBin, "-p", "tsconfig.tests.json"], {
    cwd: rootDir,
    stdio: "inherit",
  });

  // Write a tiny CJS preload that maps "@/*" to the compiled ".tmp-tests/*" folder
  const preloadPath = path.join(outDir, "_alias-preload.cjs");
  fs.writeFileSync(
    preloadPath,
    `const Module = require("module");
const path = require("path");
const base = ${JSON.stringify(outDir)};
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith("@/")) {
    const mapped = path.join(base, request.slice(2));
    return origResolve.call(this, mapped, parent, isMain, options);
  }
  return origResolve.call(this, request, parent, isMain, options);
};
`,
    "utf8"
  );

  const testEntries = [
    path.join(outDir, "tests", "enrollment-and-unit-dashboard.test.js"),
    path.join(outDir, "tests", "learning-streak.test.js"),
    path.join(outDir, "tests", "learning-time.test.js"),
    path.join(outDir, "tests", "learning-time-integration.test.js"),
    path.join(outDir, "tests", "lesson-content-security.test.js"),
    path.join(outDir, "tests", "lesson-progress-security.test.js"),
  ];

  execFileSync(
    process.execPath,
    ["--require", preloadPath, "--test", ...testEntries],
    {
      cwd: rootDir,
      stdio: "inherit",
    }
  );
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
