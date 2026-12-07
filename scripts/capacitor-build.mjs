@'
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const sourceDir = path.join(root, ".output", "public");
const distDir = path.join(root, "dist");
const shellFile = path.join(sourceDir, "_shell.html");

console.log("[SightSync] Creating Capacitor static bundle...");

if (!fs.existsSync(sourceDir)) {
  throw new Error(`[SightSync] Missing output directory: ${sourceDir}`);
}

if (!fs.existsSync(shellFile)) {
  throw new Error(`[SightSync] Missing TanStack shell: ${shellFile}`);
}

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, {
    recursive: true,
    force: true,
  });
}

fs.mkdirSync(distDir, {
  recursive: true,
});

fs.cpSync(sourceDir, distDir, {
  recursive: true,
});

// Capacitor requires index.html.
// TanStack generated _shell.html, so use that as the application shell.
fs.copyFileSync(
  path.join(distDir, "_shell.html"),
  path.join(distDir, "index.html"),
);

console.log("");
console.log("======================================");
console.log(" SightSync Capacitor bundle created");
console.log("======================================");
console.log(`Shell : ${path.join(distDir, "_shell.html")}`);
console.log(`Entry : ${path.join(distDir, "index.html")}`);
console.log("");
'@ | Set-Content -Encoding UTF8 scripts\capacitor-build.mjs