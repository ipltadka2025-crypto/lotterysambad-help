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
if (fileSet.has("sitemap.xml")) {
  const xml = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    let url;
    try {
      url = new URL(match[1]);
    } catch {
      errors.push(`sitemap.xml: invalid URL ${match[1]}`);
      continue;
    }
    if (url.origin !== "https://lotterysambad.help") {
      errors.push(`sitemap.xml: unexpected origin ${url.origin}`);
      continue;
    }
    const target = targetFile("index.html", url.pathname);
    if (!fileSet.has(target)) errors.push(`sitemap.xml: missing page ${target}`);
  }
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
