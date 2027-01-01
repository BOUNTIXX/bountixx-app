// Stops the build when a page links to a guide page or heading that does not exist.
import { existsSync, readFileSync, readdirSync } from "node:fs";

const BASE = "/bountixx-app/";
const dist = new URL("./dist/", import.meta.url);
const names = readdirSync(dist).filter((name) => name.endsWith(".html"));
const html = Object.fromEntries(names.map((name) => [name, readFileSync(new URL(name, dist), "utf8")]));
const broken = [];
let checked = 0;

for (const name of names) {
  for (const [, href] of html[name].matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
    const url = new URL(href.replaceAll("&amp;", "&"), `https://bountixx.github.io${BASE}${name}`);
    if (url.host !== "bountixx.github.io") continue;
    checked += 1;
    const path = decodeURIComponent(url.pathname);
    const file = path.slice(BASE.length) || "index.html";
    const target = html[file] ?? html[`${file}.html`];
    const found = path.startsWith(BASE) || path === BASE.slice(0, -1);
    const id = decodeURIComponent(url.hash.slice(1));
    if (!found || (target ? id && !target.includes(`id="${id}"`) : !existsSync(new URL(file, dist)))) {
      broken.push(`${name} -> ${href}`);
    }
  }
}
if (broken.length) {
  console.error(`Broken links in the guide:\n${broken.join("\n")}`);
  process.exit(1);
}
console.log(`Checked ${checked} links on ${names.length} pages.`);
