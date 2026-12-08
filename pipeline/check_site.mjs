#!/usr/bin/env node
/**
 * Static QA for the built site.
 *
 *   node pipeline/check_site.mjs
 *
 * Verifies internal links, anchor targets, referenced assets, JSON payloads
 * and sitemap URLs. Exits non-zero when anything is broken.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

const errors = [];
const notes = [];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(DIST);
const relFiles = files.map((file) => path.relative(DIST, file).replaceAll("\\", "/"));
const fileSet = new Set(relFiles);
const htmlFiles = relFiles.filter((file) => file.endsWith(".html"));
const htmlCache = new Map();

function readHtml(rel) {
  if (!htmlCache.has(rel)) htmlCache.set(rel, fs.readFileSync(path.join(DIST, rel), "utf8"));
  return htmlCache.get(rel);
}

function decodeEntities(value) {
  return String(value)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function isExternal(url) {
  return /^(?:[a-z]+:|\/\/)/i.test(url);
}

function cleanUrl(url) {
  return url.split("#")[0].split("?")[0];
}

function targetFile(pageRel, url) {
  const clean = cleanUrl(url);
  let resolved;
  if (clean.startsWith("/")) {
    resolved = clean.slice(1);
  } else {
    resolved = path.posix.join(path.posix.dirname(pageRel), clean);
  }
  resolved = path.posix.normalize(resolved);
  if (resolved === "." || resolved === "") resolved = "index.html";
  if (resolved.endsWith("/")) resolved += "index.html";
  if (!path.posix.extname(resolved) && fileSet.has(`${resolved}/index.html`)) {
    resolved = `${resolved}/index.html`;
  }
  return resolved;
}

function idsOf(rel) {
  const html = readHtml(rel);
  const ids = new Set();
  for (const match of html.matchAll(/\sid=["']([^"']+)["']/g)) ids.add(match[1]);
  for (const match of html.matchAll(/\sname=["']([^"']+)["']/g)) ids.add(match[1]);
  return ids;
}

for (const page of htmlFiles) {
  const html = readHtml(page);
  const base = path.posix.dirname(page);

  const urls = new Set();
  for (const match of html.matchAll(/\s(?:href|src|action)=["']([^"']+)["']/g)) urls.add(match[1]);
  for (const match of html.matchAll(/\ssrcset=["']([^"']+)["']/g)) {
    for (const part of match[1].split(",")) {
      const candidate = part.trim().split(/\s+/)[0];
      if (candidate) urls.add(candidate);
    }
  }

  for (const raw of urls) {
    const url = raw.trim();
    if (!url || url.startsWith("#") || isExternal(url) || url.startsWith("mailto:") || url.startsWith("tel:")) {
      continue;
    }
    if (url.startsWith("javascript:") || url.startsWith("data:")) continue;

    const clean = cleanUrl(url);
    if (!clean) continue;
    const target = targetFile(page, clean);

    if (!fileSet.has(target)) {
      errors.push(`${page}: missing target ${target} (${url})`);
      continue;
    }

    const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
    if (hash && target.endsWith(".html")) {
      const ids = idsOf(target);
      let decoded = hash;
      try {
        decoded = decodeURIComponent(hash);
      } catch {
        /* keep raw */
      }
      if (!ids.has(hash) && !ids.has(decoded)) {
        errors.push(`${page}: missing anchor #${hash} in ${target}`);
      }
    }
  }

  // every page must have exactly one h1, a title and a canonical URL
  const h1s = [...html.matchAll(/<h1\b/g)].length;
  if (h1s !== 1) errors.push(`${page}: expected 1 <h1>, found ${h1s}`);
  if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${page}: missing <title>`);
  if (!/<meta\s+name="description"\s+content="[^"]+"/.test(html)) {
    errors.push(`${page}: missing meta description`);
  }
  if (!/<link\s+rel="canonical"/.test(html)) errors.push(`${page}: missing canonical`);

  // SERP metadata is clamped in layout(), but a regression there should fail
  // the build rather than quietly truncate in Google.
  const titleText = decodeEntities(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "");
  const descriptionText = decodeEntities(
    html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] || "",
  );
  if (titleText.length > 60) errors.push(`${page}: title ${titleText.length} chars (max 60)`);
  if (descriptionText.length > 155) {
    errors.push(`${page}: description ${descriptionText.length} chars (max 155)`);
  }

  // no leftover template markers
  if (/\$\{|\bundefined\b|\bNaN\b/.test(html)) {
    const sample = html.match(/\$\{|\bundefined\b|\bNaN\b/)?.[0];
    errors.push(`${page}: suspicious token ${JSON.stringify(sample)}`);
  }
}

// JSON payloads
for (const rel of relFiles.filter((file) => file.endsWith(".json"))) {
  try {
    JSON.parse(fs.readFileSync(path.join(DIST, rel), "utf8"));
  } catch (error) {
    errors.push(`${rel}: invalid JSON — ${error.message}`);
  }
}

// sitemap targets
const SITE_ORIGIN = "https://lotterysambad.help";

function validIsoDate(value) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  if (!dateOnly && !dateTime) return false;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function readSitemap(rel, root) {
  if (!fileSet.has(rel)) {
    errors.push(`${rel}: missing`);
    return null;
  }
  const xml = fs.readFileSync(path.join(DIST, rel), "utf8");
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push(`${rel}: missing XML declaration or wrong encoding`);
  }
  if (!new RegExp(`<${root}\\b`).test(xml)) {
    errors.push(`${rel}: expected <${root}> root element`);
  }
  return xml;
}

const sitemapXml = readSitemap("sitemap.xml", "urlset");
if (sitemapXml) {
  if (!sitemapXml.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) {
    errors.push("sitemap.xml: missing sitemap namespace");
  }
  if (!sitemapXml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"')) {
    errors.push("sitemap.xml: missing image namespace");
  }

  const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  if (!locs.length) errors.push("sitemap.xml: no page URLs");
  if (locs.length > 50000) errors.push(`sitemap.xml: ${locs.length} URLs (limit is 50,000)`);
  if (new Set(locs).size !== locs.length) errors.push("sitemap.xml: duplicate <loc> URLs");

  for (const lastmod of sitemapXml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!validIsoDate(lastmod[1])) errors.push(`sitemap.xml: invalid lastmod ${lastmod[1]}`);
  }

  for (const loc of locs) {
    let url;
    try {
      url = new URL(loc);
    } catch {
      errors.push(`sitemap.xml: invalid URL ${loc}`);
      continue;
    }
    if (url.origin !== SITE_ORIGIN) {
      errors.push(`sitemap.xml: unexpected origin ${url.origin}`);
      continue;
    }
    const target = targetFile("index.html", url.pathname);
    if (!fileSet.has(target)) errors.push(`sitemap.xml: missing page ${target}`);
  }

  const images = [...sitemapXml.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((match) => match[1]);
  for (const image of images) {
    let url;
    try {
      url = new URL(image);
    } catch {
      errors.push(`sitemap.xml: invalid image URL ${image}`);
      continue;
    }
    if (url.origin !== SITE_ORIGIN) {
      errors.push(`sitemap.xml: unexpected image origin ${url.origin}`);
      continue;
    }
    const target = targetFile("index.html", url.pathname);
    if (!fileSet.has(target)) errors.push(`sitemap.xml: missing image ${target}`);
  }

  // Every image entry needs a title and caption; Google uses both for image
  // search snippets and the competitor ships empty alt text, so this is a
  // deliberate edge rather than a schema nicety.
  for (const block of sitemapXml.matchAll(/<image:image>([\s\S]*?)<\/image:image>/g)) {
    if (!/<image:title>[^<]+<\/image:title>/.test(block[1])) {
      errors.push("sitemap.xml: image entry missing <image:title>");
    }
    if (!/<image:caption>[^<]+<\/image:caption>/.test(block[1])) {
      errors.push("sitemap.xml: image entry missing <image:caption>");
    }
    const captionAt = block[1].indexOf("<image:caption>");
    const titleAt = block[1].indexOf("<image:title>");
    if (captionAt !== -1 && titleAt !== -1 && captionAt > titleAt) {
      errors.push("sitemap.xml: <image:caption> must precede <image:title> (schema order)");
    }
  }

  // Plain-text sitemap is the Search Console fallback if an edge rule or XML
  // parser rejects sitemap.xml. It must carry exactly the same page list.
  if (!fileSet.has("sitemap.txt")) {
    errors.push("sitemap.txt: missing");
  } else {
    const txtLocs = fs
      .readFileSync(path.join(DIST, "sitemap.txt"), "utf8")
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
    if (txtLocs.length !== locs.length) {
      errors.push(`sitemap.txt: ${txtLocs.length} URLs, sitemap.xml has ${locs.length}`);
    }
    const txtSet = new Set(txtLocs);
    for (const loc of locs) {
      if (!txtSet.has(loc)) errors.push(`sitemap.txt: missing ${loc}`);
    }
    for (const loc of txtLocs) {
      if (!loc.startsWith(`${SITE_ORIGIN}/`)) errors.push(`sitemap.txt: unexpected URL ${loc}`);
    }
  }

  const sitemapIndexXml = readSitemap("sitemap_index.xml", "sitemapindex");
  if (sitemapIndexXml && !sitemapIndexXml.includes(`<loc>${SITE_ORIGIN}/sitemap</loc>`)) {
    errors.push("sitemap_index.xml: child sitemap must be the extensionless /sitemap URL");
  }

  if (fileSet.has("robots.txt")) {
    const robots = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
    for (const sitemapUrl of [`${SITE_ORIGIN}/sitemap`, `${SITE_ORIGIN}/sitemap.txt`]) {
      if (!robots.includes(`Sitemap: ${sitemapUrl}`)) {
        errors.push(`robots.txt: missing Sitemap: ${sitemapUrl}`);
      }
    }
  }

  notes.push(`sitemap: ${locs.length} pages, ${images.length} images`);
}

const sitemapIndexXml = readSitemap("sitemap_index.xml", "sitemapindex");
if (sitemapIndexXml) {
  const locs = [...sitemapIndexXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const allowedChild = new Set([`${SITE_ORIGIN}/sitemap`, `${SITE_ORIGIN}/sitemap.xml`]);
  if (locs.length !== 1 || !allowedChild.has(locs[0])) {
    errors.push(`sitemap_index.xml: expected exactly ${SITE_ORIGIN}/sitemap`);
  }
  for (const lastmod of sitemapIndexXml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!validIsoDate(lastmod[1])) errors.push(`sitemap_index.xml: invalid lastmod ${lastmod[1]}`);
  }
}

if (fileSet.has("robots.txt")) {
  const robots = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
  if (!/^Allow:\s*\/\s*$/m.test(robots)) errors.push("robots.txt: missing Allow: /");
  if (!robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap`)) {
    errors.push("robots.txt: missing Sitemap line");
  }
  if (/^Disallow:\s*\/sitemap/m.test(robots)) errors.push("robots.txt: sitemap is disallowed");
}

// Legacy slugs that should always 301 to a canonical hub. Keeping the list in
// one place lets the QA gate catch a Cloudflare/Apache redirect drift.
const LEGACY_ALIASES = [
  ["old/", "results/"],
  ["old-result/", "results/"],
  ["old-results/", "results/"],
  ["lottery-sambad-old-result/", "results/"],
  ["lottery-sambad-result-today-1pm/", "1pm/"],
  ["lottery-sambad-result-today-6pm/", "6pm/"],
  ["lottery-sambad-result-today-8pm/", "8pm/"],
  ["lottery-sambad-yesterday-result-8pm-6pm-1pm/", "yesterday/"],
];

if (fileSet.has("_redirects")) {
  const redirects = fs.readFileSync(path.join(DIST, "_redirects"), "utf8");
  const rules = redirects
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^\S+\s+\S+\s+301$/.test(line))
    .map((line) => line.split(/\s+/));
  for (const [from, to] of rules) {
    if (!to.startsWith("/")) {
      errors.push(`_redirects: ${from} has a relative target ${to}`);
      continue;
    }
    const target = targetFile("index.html", to);
    if (!fileSet.has(target)) errors.push(`_redirects: ${from} -> missing ${target}`);
  }
  for (const [alias] of LEGACY_ALIASES) {
    if (!rules.some(([from]) => from === `/${alias}`)) {
      errors.push(`_redirects: missing /${alias}`);
    }
  }
} else {
  errors.push("_redirects: missing");
}

if (fileSet.has(".htaccess")) {
  const htaccess = fs.readFileSync(path.join(DIST, ".htaccess"), "utf8");
  for (const [alias, target] of LEGACY_ALIASES) {
    const slug = alias.replace(/\/$/, "");
    const expected = `RewriteRule ^${slug}/?$ /${target} [L,R=301]`;
    if (!htaccess.includes(expected)) errors.push(`.htaccess: missing rule for ${slug}`);
  }
} else {
  errors.push(".htaccess: missing");
}

// manifest targets
if (fileSet.has("manifest.webmanifest")) {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, "manifest.webmanifest"), "utf8"));
  for (const icon of manifest.icons || []) {
    const target = cleanUrl(icon.src).slice(1);
    if (!fileSet.has(target)) errors.push(`manifest: missing icon ${target}`);
  }
}

// referenced result assets
const resultPages = htmlFiles.filter((file) => file.startsWith("result/"));
for (const page of resultPages) {
  const html = readHtml(page);
  for (const match of html.matchAll(/\/assets\/results\/[^"'?#]+/g)) {
    const target = match[0].slice(1);
    if (!fileSet.has(target)) errors.push(`${page}: missing result asset ${target}`);
  }
}

const index = JSON.parse(fs.readFileSync(path.join(DIST, "data/index.json"), "utf8"));
const latest = JSON.parse(fs.readFileSync(path.join(DIST, "data/latest.json"), "utf8"));
if (index.totalDates !== index.dates.length) errors.push("data/index.json: totalDates mismatch");
if (!index.dates.length) errors.push("data/index.json: no dates");
if (!latest.slots || !Object.keys(latest.slots).length) errors.push("data/latest.json: no slots");

for (const entry of index.dates) {
  if (!fileSet.has(`data/results/${entry.date}.json`)) {
    errors.push(`data/index.json: missing daily payload for ${entry.date}`);
  }
}

notes.push(`pages: ${htmlFiles.length}`);
notes.push(`files: ${relFiles.length}`);
notes.push(`dates: ${index.dates.length}`);
notes.push(`latest: ${latest.date} (${Object.keys(latest.slots || {}).length} slots)`);

console.log("Static QA");
for (const note of notes) console.log(`  ${note}`);

if (errors.length) {
  console.log(`\n${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors.slice(0, 200)) console.log(`  - ${error}`);
  process.exit(1);
}

console.log("\nAll internal links, anchors, assets and payloads resolve.");
