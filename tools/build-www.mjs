// Copies the web game into www/ for Capacitor (npx cap sync android). Run with: npm run build:www
import { cpSync, mkdirSync, rmSync } from "node:fs";

const root = new URL("../", import.meta.url);
const out = new URL("www/", root);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ["index.html", "styles.css", "manifest.webmanifest", "sw.js", "privacy.html", "src", "fonts", "icons"])
  cpSync(new URL(f, root), new URL(f, out), { recursive: true });
console.log("www/ ready");
