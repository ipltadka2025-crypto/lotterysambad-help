/**
 * Submit the pages that actually changed to IndexNow.
 *
 * IndexNow is a shared protocol: one POST reaches Bing, Yandex, Seznam and
 * Naver. Google ignores it and keeps using the sitemap. The key is public by
 * design and is served from the site root as <key>.txt.
 *
 * Runs after a successful deploy. It never fails the workflow: a rejected
 * ping leaves the sitemap as the fallback discovery path.
 *
 * Usage:
 *   node pipeline/indexnow.mjs             submit when the draw data changed
 *   node pipeline/indexnow.mjs --dry-run   print the URL list and exit
 *   node pipeline/indexnow.mjs --force     ignore the change fingerprint
 */
import fs from "node:fs";
import path from "node:path";

const SITE = "https://lotterysambad.help";
const HOST = new URL(SITE).host;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const DIST = path.resolve("dist");
const STATE_FILE = path.resolve(".indexnow-state.json");
const MIN_GAP_MS = 10 * 60 * 1000;

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const force = args.has("--force");

const log = (message) => console.log(`[indexnow] ${message}`);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/* The key file is the source of truth, so the workflow never stores a second
 * copy that can drift. */
function findKey() {
  if (!fs.existsSync(DIST)) return null;
  const file = fs
    .readdirSync(DIST)
    .find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
  if (!file) return null;
  const key = fs.readFileSync(path.join(DIST, file), "utf8").trim();
  if (!/^[0-9a-f]{32}$/.test(key) || key !== file.replace(/\.txt$/, "")) {
    log(`key file ${file} does not match its name`);
    return null;
  }
  return { key, file };
}

function distPathFor(url) {
  const clean = url.split("?")[0].split("#")[0];
  if (clean === "/") return path.join(DIST, "index.html");
  if (clean.endsWith("/")) return path.join(DIST, clean.slice(1), "index.html");
  return path.join(DIST, clean.slice(1));
}

function buildUrls(index) {
  const urls = [
    "/",
    "/results/",
    "/1pm/",
    "/6pm/",
    "/8pm/",
    "/yesterday/",
    "/daily/",
    "/statistics/",
    "/checker/",
  ];
  const dates = (index.dates || []).slice(0, 2).map((entry) => entry);
  for (const entry of dates) {
    urls.push(`/results/${entry.date}/`, `/daily/${entry.date}/`);
    for (const slot of entry.slots || []) {
      urls.push(`/result/${entry.date}/${slot}/`);
    }
  }
  const seen = new Set();
  return urls.filter((url) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return fs.existsSync(distPathFor(url));
  });
}

function fingerprintOf(index) {
  const draws = index.totalDraws ?? (index.dates || []).reduce((n, d) => n + (d.slots || []).length, 0);
  return `${index.today}|${draws}`;
}

async function main() {
  const key = findKey();
  if (!key) {
    log("no key file in dist; skipping");
    return;
  }

  const index = readJson(path.join(DIST, "data", "index.json"));
  if (!index?.dates?.length) {
    log("no data/index.json in dist; skipping");
    return;
  }

  const urls = buildUrls(index);
  if (!urls.length) {
    log("no deployable URLs found; skipping");
    return;
  }

  const fingerprint = fingerprintOf(index);
  const state = readJson(STATE_FILE) || {};
  const lastAt = Date.parse(state.at || "");
  const recentlySubmitted = Number.isFinite(lastAt) && Date.now() - lastAt < MIN_GAP_MS;

  if (dryRun) {
    log(`dry run: ${urls.length} URLs, fingerprint ${fingerprint}, key ${key.file}`);
    for (const url of urls) log(`  ${SITE}${url}`);
    return;
  }

  if (!force && state.fingerprint === fingerprint) {
    log("no new draws since the last ping; skipping");
    return;
  }

  if (!force && recentlySubmitted) {
    log("last ping was under 10 minutes ago; skipping");
    return;
  }

  const body = {
    host: HOST,
    key: key.key,
    keyLocation: `${SITE}/${key.file}`,
    urlList: urls.map((url) => `${SITE}${url}`),
  };

  let status = 0;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    status = response.status;
    const text = (await response.text()).trim();
    log(`HTTP ${status}${text ? ` — ${text.slice(0, 200)}` : ""}`);
  } catch (error) {
    log(`submission failed: ${error.message}`);
    return;
  }

  if (status === 200 || status === 202) {
    fs.writeFileSync(
      STATE_FILE,
      `${JSON.stringify({ fingerprint, at: new Date().toISOString(), count: urls.length, status }, null, 2)}\n`,
    );
    log(`submitted ${urls.length} URLs`);
  } else if (status === 429) {
    log("rate limited; the sitemap will pick these up");
  } else {
    log("submission rejected; the sitemap will pick these up");
  }
}

await main();
