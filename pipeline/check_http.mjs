/**
 * HTTP sweep against the local preview server.
 * Verifies every page returns HTML 200 and every generated asset returns the
 * right content type with a valid file signature.
 *
 * Usage: node pipeline/check_http.mjs [baseUrl]
 */
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const BASE = (process.argv[2] || "http://127.0.0.1:4173").replace(/\/$/, "");
const DIST = "dist";

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const files = await walk(DIST);
const pages = files
  .filter((f) => f.endsWith(".html"))
  .map((f) => {
    let url = "/" + relative(DIST, f).split(sep).join("/");
    if (url.endsWith("/index.html")) url = url.slice(0, -"index.html".length);
    return url;
  })
  .sort();

const assets = files.filter((f) => /\.(png|webp|pdf|jpg|jpeg|svg|woff2)$/i.test(f));
const feeds = ["/data/latest.json", "/data/index.json", "/data/stats.json", "/sitemap.xml", "/sitemap_index.xml", "/robots.txt", "/manifest.webmanifest", "/feed.xml", "/404.html"];

const errors = [];
let checked = 0;

function sigOk(buf, kind) {
  if (kind === "png") return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (kind === "webp") return buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
  if (kind === "pdf") return buf.subarray(0, 4).toString() === "%PDF";
  if (kind === "woff2") return buf.subarray(0, 4).toString() === "wOF2";
  if (kind === "svg") return buf.toString("utf8", 0, 200).includes("<svg");
  if (kind === "jpg" || kind === "jpeg") return buf[0] === 0xff && buf[1] === 0xd8;
  return true;
}

async function check(url, expectType, kind) {
  checked += 1;
  let res;
  try {
    res = await fetch(BASE + url);
  } catch (exc) {
    errors.push(`${url}: fetch failed (${exc.message})`);
    return;
  }
  if (res.status !== 200) {
    errors.push(`${url}: HTTP ${res.status}`);
    return;
  }
  const type = res.headers.get("content-type") || "";
  if (expectType && !type.includes(expectType)) {
    errors.push(`${url}: content-type ${type || "(none)"} (wanted ${expectType})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) {
    errors.push(`${url}: empty body`);
    return;
  }
  if (kind && !sigOk(buf, kind)) errors.push(`${url}: bad ${kind} signature`);

  const body = buf.toString("utf8");
  if (kind === "xml") {
    if (!body.trimStart().startsWith("<?xml")) errors.push(`${url}: body is not XML`);
    if (url.includes("sitemap") && !/<(?:urlset|sitemapindex)\b/.test(body)) {
      errors.push(`${url}: missing sitemap root element`);
    }
  }
  if (url === "/robots.txt" && !/^Sitemap:\s+https:\/\/lotterysambad\.help\/sitemap\.xml\s*$/m.test(body)) {
    errors.push(`${url}: missing canonical Sitemap line`);
  }
}

for (const url of pages) await check(url, "text/html", null);
for (const f of assets) {
  const kind = f.split(".").pop().toLowerCase();
  const type =
    kind === "pdf" ? "application/pdf" :
    kind === "svg" ? "image/svg+xml" :
    kind === "woff2" ? "font/woff2" :
    `image/${kind === "jpg" ? "jpeg" : kind}`;
  await check("/" + relative(DIST, f).split(sep).join("/"), type, kind);
}
for (const url of feeds) {
  const kind = url.endsWith(".json") ? "json" : url.endsWith(".xml") ? "xml" : null;
  await check(url, kind === "json" ? "application/json" : kind === "xml" ? "xml" : null, null);
}

console.log(`HTTP QA\n  pages  ${pages.length}\n  assets ${assets.length}\n  other  ${feeds.length}\n  checks ${checked}`);
if (errors.length) {
  console.log(`\nFAILED ${errors.length}`);
  for (const e of errors.slice(0, 40)) console.log(" ", e);
  process.exit(1);
}
console.log("\nEvery page and asset returned 200 with a valid signature.");
