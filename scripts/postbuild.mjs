/* Copies the static bits of the extension into dist/: the manifest, the shared tokens sheet
   and the hand-written host CSS that restyles Letterboxd's own elements.
   Run after the four Vite builds (popup, content, boot, background). */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const host = path.join(dist, "host");

fs.mkdirSync(host, { recursive: true });
fs.copyFileSync(path.join(root, "extension", "manifest.json"), path.join(dist, "manifest.json"));
fs.copyFileSync(path.join(root, "src", "styles", "tokens.css"), path.join(host, "tokens.css"));
for (const f of fs.readdirSync(path.join(root, "extension", "static", "host"))) {
  fs.copyFileSync(path.join(root, "extension", "static", "host", f), path.join(host, f));
}

const required = ["manifest.json", "popup.html", "content.js", "boot.js", "background.js", "host/tokens.css", "host/boot.css", "host/layout.css", "host/theme.css", "host/match.css"];
const missing = required.filter((f) => !fs.existsSync(path.join(dist, f)));
if (missing.length) {
  console.error("postbuild: missing build outputs: " + missing.join(", "));
  process.exit(1);
}
console.log("postbuild: dist/ ready (" + required.length + " required files present)");
