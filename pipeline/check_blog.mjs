#!/usr/bin/env node
/**
 * Editorial QA for the 20 blog posts.
 *
 *   node pipeline/check_blog.mjs
 *
 * Fails when a post is missing required fields, is shorter than 1,500 words,
 * has too few internal links, or points at a missing cover image.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BLOG_DIR = path.join(ROOT, "src", "blog");

const errors = [];
const rows = [];

function stripTags(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(post) {
  const chunks = [...(post.intro || [])];
  for (const section of post.sections || []) {
    chunks.push(...(section.paragraphs || []));
    chunks.push(...(section.list || []));
    if (section.table) {
      chunks.push(...(section.table.head || []));
      for (const row of section.table.rows || []) chunks.push(...row);
      if (section.table.caption) chunks.push(section.table.caption);
    }
    if (section.note) chunks.push(section.note);
  }
  chunks.push(...(post.takeaways || []));
  for (const [q, a] of post.faq || []) chunks.push(q, a);
  return chunks.map(stripTags).join(" ").split(/\s+/).filter(Boolean).length;
}

function internalLinks(post) {
  const html = JSON.stringify(post);
  const matches = html.match(/href=\\?["']\/(?!\/)[^"'\\]+/g) || [];
  return new Set(matches).size;
}

const files = fs
  .readdirSync(BLOG_DIR)
  .filter((name) => /^post-\d+\.mjs$/.test(name))
  .sort();

if (files.length !== 20) errors.push(`expected 20 post modules, found ${files.length}`);

const slugs = new Set();
const titles = new Set();

for (const file of files) {
  const mod = await import(pathToFileURL(path.join(BLOG_DIR, file)).href);
  const post = mod.default;
  if (!post) {
    errors.push(`${file}: no default export`);
    continue;
  }
  for (const field of [
    "slug",
    "title",
    "h1",
    "description",
    "category",
    "published",
    "updated",
    "hero",
    "heroAlt",
  ]) {
    if (!post[field]) errors.push(`${file}: missing ${field}`);
  }
  if (slugs.has(post.slug)) errors.push(`${file}: duplicate slug ${post.slug}`);
  slugs.add(post.slug);
  if (titles.has(post.title)) errors.push(`${file}: duplicate title ${post.title}`);
  titles.add(post.title);
  if (!Array.isArray(post.keywords) || post.keywords.length < 6)
    errors.push(`${file}: needs at least 6 keywords`);
  if (!Array.isArray(post.sections) || post.sections.length < 6)
    errors.push(`${file}: needs at least 6 sections`);
  if (!Array.isArray(post.faq) || post.faq.length < 2)
    errors.push(`${file}: needs at least 2 FAQ entries`);

  const words = countWords(post);
  if (words < 1500) errors.push(`${file}: only ${words} words (minimum 1,500)`);
  const links = internalLinks(post);
  if (links < 4) errors.push(`${file}: only ${links} internal links (minimum 4)`);
  const cover = path.join(ROOT, String(post.hero).replace(/^\/+/, ""));
  if (!fs.existsSync(cover)) errors.push(`${file}: missing cover ${post.hero}`);
  rows.push({ file, slug: post.slug, words, links, published: post.published });
}

rows.sort((a, b) => a.file.localeCompare(b.file));
for (const row of rows) {
  console.log(
    `${row.file}  ${String(row.words).padStart(5)} words  ${row.links} links  ${row.published}  ${row.slug}`,
  );
}

const total = rows.reduce((sum, row) => sum + row.words, 0);
console.log(`\n${rows.length} posts · ${total.toLocaleString("en-IN")} words total`);

if (errors.length) {
  console.error(`\n${errors.length} problem(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log("Blog QA passed.");
