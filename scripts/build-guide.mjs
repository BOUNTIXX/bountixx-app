// Turns docs/SUMMARY.md and docs/guide/*.md into a small static site in guide-site/.
// It supports only the Markdown the guide uses, and stops on a broken link.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "guide-site");
const REPO = "https://github.com/BOUNTIXX/bountixx-app";

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (text) => text.toLowerCase().replace(/<[^>]+>|&\w+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---- Table of contents ----
const groups = [{ title: "", pages: [] }];
for (const line of readFileSync(join(root, "docs/SUMMARY.md"), "utf8").split("\n")) {
  const heading = line.match(/^## (.+)/);
  const entry = line.match(/^\* \[(.+)\]\(guide\/(.+)\.md\)/);
  if (heading) groups.push({ title: heading[1], pages: [] });
  if (entry) groups.at(-1).pages.push({ title: entry[1], name: entry[2] });
}
const pages = groups.flatMap((group) => group.pages);
const fileFor = (name) => (name === pages[0].name ? "index.html" : `${name}.html`);

// ---- Markdown ----
function link(target, from) {
  if (/^https:\/\//.test(target)) return target;
  const [file, anchor] = target.split("#");
  const page = pages.find(({ name }) => `${name}.md` === file);
  if (!page) throw new Error(`${from}.md links to ${target}, which is not in docs/SUMMARY.md.`);
  return fileFor(page.name) + (anchor ? `#${anchor}` : "");
}

function inline(text, from) {
  // Code is set aside first, so nothing inside it is read as formatting.
  const code = [];
  return escape(text)
    .replace(/`([^`]+)`/g, (_, body) => `\0${code.push(body) - 1}\0`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, target) => `<a href="${link(target, from)}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\0(\d+)\0/g, (_, index) => `<code>${code[Number(index)]}</code>`);
}

function render(markdown, from) {
  const lines = markdown.split("\n");
  let html = "";
  let i = 0;
  const cells = (row) => row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
  const isBlock = (line) => /^(#{1,3} |```|\||> |- |\d+\. |\s*$)/.test(line);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }

    if (line.startsWith("```")) {
      const body = [];
      for (i += 1; i < lines.length && !lines[i].startsWith("```"); i += 1) body.push(lines[i]);
      i += 1;
      html += `<pre tabindex="0"><code>${escape(body.join("\n"))}</code></pre>\n`;
      continue;
    }
    const heading = line.match(/^(#{1,3}) (.+)/);
    if (heading) {
      const text = inline(heading[2], from);
      const level = heading[1].length;
      html += `<h${level} id="${slug(text)}">${text}</h${level}>\n`;
      i += 1;
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith("|"); i += 1) rows.push(cells(lines[i]));
      const [head, , ...body] = rows;
      html += `<div class="table" tabindex="0"><table><thead><tr>${head.map((cell) => `<th>${inline(cell, from)}</th>`).join("")}</tr></thead><tbody>${body.map((row) => `<tr>${row.map((cell) => `<td>${inline(cell, from)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>\n`;
      continue;
    }
    if (line.startsWith("> ")) {
      const body = [];
      for (; i < lines.length && lines[i].startsWith("> "); i += 1) body.push(lines[i].slice(2));
      html += `<blockquote><p>${inline(body.join(" "), from)}</p></blockquote>\n`;
      continue;
    }
    const marker = /^(?:- |\d+\. )/;
    if (marker.test(line)) {
      const ordered = /^\d/.test(line);
      const start = ordered ? Number.parseInt(line, 10) : 1;
      const items = [];
      for (; i < lines.length && lines[i].trim(); i += 1) {
        if (marker.test(lines[i])) items.push(lines[i].replace(marker, ""));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
      }
      const tag = ordered ? "ol" : "ul";
      html += `<${tag}${start > 1 ? ` start="${start}"` : ""}>${items.map((item) => `<li>${inline(item, from)}</li>`).join("")}</${tag}>\n`;
      continue;
    }
    const body = [line];
    for (i += 1; i < lines.length && !isBlock(lines[i]); i += 1) body.push(lines[i]);
    html += `<p>${inline(body.join(" "), from)}</p>\n`;
  }
  return html;
}

// ---- Page ----
const css = `
:root{--bg:#0c0a14;--panel:#141021;--line:#2a2340;--text:#e9e6f4;--soft:#b3acca;--brand:#a78bfa;--gold:#f0a500}
*{box-sizing:border-box}
html{color-scheme:dark;scroll-padding-top:1rem}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.7 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--brand);text-underline-offset:3px}
a:hover{color:var(--text)}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px;border-radius:4px}
.skip{position:absolute;left:-999px}.skip:focus{left:1rem;top:1rem;background:var(--panel);padding:.5rem 1rem}
.layout{display:grid;grid-template-columns:17rem minmax(0,1fr);max-width:75rem;margin:0 auto}
aside{border-right:1px solid var(--line);padding:2rem 1.25rem;position:sticky;top:0;height:100vh;overflow:auto}
.brand{display:flex;align-items:center;gap:.7rem;font-weight:700;color:var(--text);text-decoration:none;margin-bottom:1.5rem}
.brand img{width:36px;height:auto}
aside h2{font-size:.85rem;color:var(--soft);margin:1.4rem 0 .4rem;font-weight:600}
aside ul{list-style:none;margin:0;padding:0}
aside li a{display:block;padding:.35rem .7rem;border-radius:8px;color:var(--soft);text-decoration:none;line-height:1.4}
aside li a:hover{color:var(--text);background:var(--panel)}
aside li a[aria-current]{color:var(--text);background:var(--panel);box-shadow:inset 3px 0 var(--gold)}
main{padding:3rem clamp(1.25rem,5vw,4rem) 4rem;max-width:52rem;min-width:0}
h1{font-size:clamp(1.8rem,5vw,2.5rem);line-height:1.15;margin:0 0 1.2rem;text-wrap:balance}
h2{font-size:1.45rem;line-height:1.3;margin:2.8rem 0 .8rem}
h3{font-size:1.1rem;line-height:1.4;margin:2rem 0 .6rem;overflow-wrap:anywhere}
li{margin:.35rem 0}
code{font:.88em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--panel);border:1px solid var(--line);border-radius:5px;padding:.1em .35em;overflow-wrap:anywhere}
pre{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:1rem 1.2rem;overflow:auto;line-height:1.55}
pre code{background:none;border:0;padding:0;overflow-wrap:normal}
.table{overflow-x:auto;margin:1.2rem 0}
table{border-collapse:collapse;width:100%;font-size:.95rem}
th,td{text-align:left;vertical-align:top;padding:.6rem .8rem;border-bottom:1px solid var(--line);min-width:7rem}
th{color:var(--soft);font-weight:600}
blockquote{margin:1.5rem 0;padding:.2rem 1.2rem;background:var(--panel);border:1px solid var(--line);border-radius:12px}
.next{display:flex;justify-content:space-between;gap:1rem;margin-top:3.5rem;padding-top:1.5rem;border-top:1px solid var(--line)}
.next a:last-child{margin-left:auto;text-align:right}
footer{color:var(--soft);font-size:.9rem;margin-top:2rem}
@media(max-width:820px){.layout{display:block}aside{position:static;height:auto;border-right:0;border-bottom:1px solid var(--line);padding:1.25rem}main{padding-top:2rem}aside details summary{cursor:pointer;padding:.4rem 0}}
@media(min-width:821px){aside summary{display:none}}
`;

function layout(page, body, index) {
  const nav = groups.map((group) => `${group.title ? `<h2>${escape(group.title)}</h2>` : ""}<ul>${group.pages.map((entry) => `<li><a href="${fileFor(entry.name)}"${entry === page ? ' aria-current="page"' : ""}>${escape(entry.title)}</a></li>`).join("")}</ul>`).join("");
  const step = (target, word) => (target ? `<a href="${fileFor(target.name)}">${word}: ${escape(target.title)}</a>` : "");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(page.title)} | Bountixx guide</title>
<meta name="description" content="Bountixx guide: ${escape(page.title)}. Sponsor-funded contest prizes on Stellar Testnet.">
<link rel="icon" href="logo.png">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#content">Skip to the page</a>
<div class="layout">
<aside><a class="brand" href="index.html"><img src="logo.png" alt="">Bountixx guide</a><details open><summary>Pages</summary><nav aria-label="Guide pages">${nav}</nav></details></aside>
<main id="content">
${body}<nav class="next" aria-label="Next and previous page">${step(pages[index - 1], "Previous")}${step(pages[index + 1], "Next")}</nav>
<footer>Stellar Testnet only. Not audited. <a href="${REPO}/edit/main/docs/guide/${page.name}.md">Edit this page</a> or <a href="${REPO}">see the code</a>.</footer>
</main>
</div>
<script>if(matchMedia("(max-width:820px)").matches)document.querySelector("aside details").open=false</script>
</body>
</html>
`;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
pages.forEach((page, index) => {
  const markdown = readFileSync(join(root, "docs/guide", `${page.name}.md`), "utf8");
  writeFileSync(join(out, fileFor(page.name)), layout(page, render(markdown, page.name), index));
});
writeFileSync(join(out, "style.css"), css.trimStart());
writeFileSync(join(out, ".nojekyll"), "");
copyFileSync(join(root, ".github/assets/logo.png"), join(out, "logo.png"));
console.log(`Built ${pages.length} guide pages in guide-site/.`);
