#!/usr/bin/env node
/**
 * Render 1200x630 blog cover images with headless Chrome.
 *
 *   node scripts/make_blog_covers.mjs
 *
 * Writes assets/blog/<slug>.png for every post module in src/blog.
 * Run once after editing a post title, then rebuild the site.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets", "blog");
const TMP = path.join(os.tmpdir(), "lotterysambad-covers");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const files = fs
  .readdirSync(path.join(ROOT, "src", "blog"))
  .filter((name) => /^post-\d+\.mjs$/.test(name))
  .sort();

const posts = [];
for (const file of files) {
  const mod = await import(pathToFileURL(path.join(ROOT, "src", "blog", file)).href);
  if (mod.default) posts.push(mod.default);
}

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function prettyDate(iso) {
  return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function template(post) {
  const title = post.h1 || post.title;
  const size = title.length > 70 ? 58 : title.length > 50 ? 66 : 76;
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative;
    background: #07110e;
    color: #f6f1e4;
    font-family: "Segoe UI", Arial, sans-serif;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 64px 72px 56px;
  }
  .glow {
    position: absolute; inset: 0;
    background:
      radial-gradient(760px 460px at 12% -8%, rgba(233,185,73,.30), transparent 68%),
      radial-gradient(620px 420px at 102% 108%, rgba(29,122,94,.34), transparent 70%);
  }
  .grid {
    position: absolute; inset: 0; opacity: .16;
    background-image: linear-gradient(rgba(246,241,228,.16) 1px, transparent 1px),
      linear-gradient(90deg, rgba(246,241,228,.16) 1px, transparent 1px);
    background-size: 72px 72px;
    mask-image: linear-gradient(180deg, rgba(0,0,0,.9), transparent 78%);
  }
  .top, .bottom, .mid { position: relative; z-index: 2; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 19px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
  .mark { width: 42px; height: 42px; border-radius: 12px; border: 1px solid rgba(233,185,73,.5); background: rgba(233,185,73,.12); display: grid; place-items: center; color: #e9b949; font-size: 19px; }
  .brand span b { color: #e9b949; }
  .cat { font-size: 13px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #e9b949; border: 1px solid rgba(233,185,73,.4); background: rgba(233,185,73,.10); border-radius: 999px; padding: 9px 18px; }
  .mid { margin-top: 18px; }
  .kicker { font-size: 14px; letter-spacing: .2em; text-transform: uppercase; color: #8fb3a4; margin-bottom: 20px; }
  h1 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-weight: 700; font-size: ${size}px; line-height: 1.07; letter-spacing: -.015em; max-width: 17ch; }
  h1 em { color: #e9b949; font-style: italic; }
  .bottom { display: flex; align-items: flex-end; justify-content: space-between; border-top: 1px solid rgba(246,241,228,.16); padding-top: 22px; }
  .meta { font-size: 15px; color: #b9c9c0; line-height: 1.5; }
  .meta strong { color: #f6f1e4; }
  .stamp { text-align: right; font-size: 13px; color: #8fb3a4; letter-spacing: .06em; }
  .stamp b { display: block; color: #e9b949; font-size: 15px; letter-spacing: .12em; text-transform: uppercase; }
</style></head>
<body>
  <div class="glow"></div><div class="grid"></div>
  <div class="top">
    <div class="brand"><span class="mark">◆</span><span>LOTTERY<b>SAMBAD</b>.HELP</span></div>
    <div class="cat">${esc(post.category || "Guides")}</div>
  </div>
  <div class="mid">
    <div class="kicker">Independent results archive · ${esc(prettyDate(post.updated || post.published))}</div>
    <h1>${esc(title)}</h1>
  </div>
  <div class="bottom">
    <div class="meta">Published <strong>${esc(prettyDate(post.published))}</strong><br>Reviewed <strong>${esc(prettyDate(post.updated))}</strong> · ${esc(post.readingTime || 9)} min read</div>
    <div class="stamp"><b>Result guides</b>1 PM · 6 PM · 8 PM IST</div>
  </div>
</body></html>`;
}

let done = 0;
for (const post of posts) {
  const htmlPath = path.join(TMP, `${post.slug}.html`);
  const pngPath = path.join(OUT, `${post.slug}.png`);
  fs.writeFileSync(htmlPath, template(post), "utf8");
  execFileSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--window-size=1200,630",
      `--screenshot=${pngPath}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: "ignore" },
  );
  done += 1;
  console.log(`cover ${done}/${posts.length}  ${post.slug}.png`);
}

console.log(`\n${done} covers written to assets/blog/`);
