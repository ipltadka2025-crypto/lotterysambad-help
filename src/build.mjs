#!/usr/bin/env node
/**
 * Build the LOTTERYSAMBAD.HELP static site.
 *
 *   node src/build.mjs
 *
 * Reads  /data and /assets, copies /src/static, writes /dist.
 * No framework and no runtime dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  homePage,
  datePage,
  pendingDatePage,
  pendingResultPage,
  resultPage,
  archivePage,
  checkerPage,
  statisticsPage,
  howToCheckPage,
  aboutPage,
  faqPage,
  legalPage,
  contactPage,
  bengaliPage,
  notFoundPage,
} from "./pages.mjs";

import {
  blogIndexPage,
  blogPostPage,
  blogSitemapEntries,
  POSTS as BLOG_POSTS,
  postUrl as blogPostUrl,
} from "./blog.mjs";

import { slotHubPage, yesterdayPage } from "./hubs.mjs";
import { dailyIndexPage, dailyPage, dailyDates } from "./daily.mjs";

import {
  SITE,
  SITE_NAME,
  EMAIL,
  SLOTS,
  SLOT,
  RECORDS,
  DATES,
  LATEST_DATE,
  LATEST_BY_SLOT,
  TARGET_RECORD,
  TARGET_DATE,
  YESTERDAY_DATE,
  ARCHIVE_DATES,
  VERIFIED_TOTAL,
  DRAW_TOTAL,
  STATS,
  esc,
  displayName,
  shortName,
  shortDate,
  timeLabel,
  ddmmyyyy,
  canonical,
  assetPaths,
} from "./site.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SRC = path.join(ROOT, "src");
const ASSETS = path.join(ROOT, "assets");

const BUILT_AT = new Date().toISOString();
const BUILT_DAY = BUILT_AT.slice(0, 10);

const written = [];
const warnings = [];

/* ------------------------------------------------------------------ */
/* filesystem                                                          */
/* ------------------------------------------------------------------ */

function writeFile(rel, content) {
  const target = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  written.push(rel);
}

function writeJson(rel, value) {
  writeFile(rel, JSON.stringify(value));
}

function writePage(
  route,
  html,
  lastmod = BUILT_DAY,
  priority = 0.6,
  changefreq = "daily",
  images = [],
  sitemap = true,
) {
  if (!html) {
    warnings.push(`skipped empty page ${route}`);
    return;
  }
  const rel =
    route === "/"
      ? "index.html"
      : route.endsWith("/")
        ? path.join(route.slice(1), "index.html")
        : route.slice(1);
  writeFile(rel, html);
  if (sitemap) pages.push({ route, lastmod, priority, changefreq, images });
}

const pages = [];

/* ------------------------------------------------------------------ */
/* clean + static                                                      */
/* ------------------------------------------------------------------ */

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

fs.cpSync(path.join(SRC, "static"), DIST, { recursive: true });

for (const dir of ["results", "og", "icons", "blog"]) {
  const from = path.join(ASSETS, dir);
  if (fs.existsSync(from)) {
    fs.cpSync(from, path.join(DIST, "assets", dir), { recursive: true });
  } else {
    warnings.push(`missing asset directory assets/${dir}`);
  }
}

/* ------------------------------------------------------------------ */
/* pages                                                               */
/* ------------------------------------------------------------------ */

writePage("/", homePage(), BUILT_DAY, 1.0, "hourly");

for (const date of ARCHIVE_DATES) {
  const record = RECORDS.get(date);
  const page = datePage(date);
  if (page) {
    writePage(`/results/${date}/`, page, record?.generatedAt || date, 0.8, "daily");
  }
  if (record) {
    for (const slot of SLOTS) {
      if (!record.slots?.[slot]) continue;
      const html = resultPage(date, slot);
      if (html) {
        writePage(
          `/result/${date}/${slot}/`,
          html,
          (record.slots[slot].verifiedAt || record.slots[slot].verification?.checkedAt || record.generatedAt || ""),
          0.8,
          "daily",
          [
            {
              loc: assetPaths(date, slot).webp,
              title: `Lottery Sambad ${SLOT[slot].label} result ${ddmmyyyy(date)}`,
              caption: `Prize chart for the ${SLOT[slot].label} Lottery Sambad result on ${record.dateShort}: series ${record.slots[slot].series}, first prize ${record.slots[slot].first}.`,
            },
          ],
        );
      }
    }
  }
}

writePage("/results/", archivePage(), BUILT_DAY, 0.9, "daily");
if (!RECORDS.get(TARGET_DATE)) {
  writePage(`/results/${TARGET_DATE}/`, pendingDatePage(TARGET_DATE), TARGET_DATE, 0.9, "hourly");
}

/* Today's result URLs must resolve even when a draw has not been built yet:
 * live.js fills them from the official feed. They stay out of the sitemap and
 * carry noindex until the normal result page replaces them. */
const targetRecord = RECORDS.get(TARGET_DATE);
for (const slot of SLOTS) {
  if (targetRecord?.slots?.[slot]) continue;
  writePage(
    `/result/${TARGET_DATE}/${slot}/`,
    pendingResultPage(TARGET_DATE, slot),
    TARGET_DATE,
    0.5,
    "hourly",
    [],
    false,
  );
}
writePage("/checker/", checkerPage(), BUILT_DAY, 0.9, "weekly");
writePage("/statistics/", statisticsPage(), BUILT_DAY, 0.7, "daily");
writePage("/how-to-check/", howToCheckPage(), BUILT_DAY, 0.7, "monthly");
writePage("/about/", aboutPage(), BUILT_DAY, 0.5, "monthly");
writePage("/faq/", faqPage(), BUILT_DAY, 0.6, "monthly");
writePage("/contact/", contactPage(), BUILT_DAY, 0.4, "yearly");

/* ------------------------------------------------------------------ */
/* blog                                                                */
/* ------------------------------------------------------------------ */

writePage("/blog/", blogIndexPage(), BUILT_DAY, 0.8, "weekly");
for (const post of BLOG_POSTS) {
  writePage(
    blogPostUrl(post),
    blogPostPage(post),
    post.updated,
    0.7,
    "monthly",
    [{ loc: post.hero, title: post.title, caption: post.description }],
  );
}

for (const kind of ["disclaimer", "privacy", "terms"]) {
  writePage(`/${kind}/`, legalPage(kind), BUILT_DAY, 0.3, "yearly");
}

writePage("/bn/", bengaliPage(), BUILT_DAY, 0.8, "hourly");

/* Evergreen hubs. These rank for "today"/"1 pm" style queries and roll their
 * own date forward on every rebuild, so they never need a redirect chain. */
for (const slot of SLOTS) {
  const html = slotHubPage(slot);
  const record = TARGET_RECORD?.slots?.[slot] ? TARGET_RECORD : RECORDS.get(LATEST_BY_SLOT[slot]);
  writePage(
    `/${slot}/`,
    html,
    record?.generatedAt || BUILT_DAY,
    0.95,
    "hourly",
    [
      {
        loc: assetPaths(LATEST_BY_SLOT[slot], slot).webp,
        title: `Lottery Sambad ${SLOT[slot].label} result chart`,
        caption: `Latest ${SLOT[slot].label} Lottery Sambad result chart: series ${record?.slots?.[slot]?.series || "—"} ${record?.slots?.[slot]?.first || ""} for ${record?.dateShort || ""}.`,
      },
    ],
  );
}

const yesterdayHtml = yesterdayPage();
writePage(
  "/yesterday/",
  yesterdayHtml,
  RECORDS.get(YESTERDAY_DATE)?.generatedAt || BUILT_DAY,
  0.9,
  "daily",
);

writePage("/daily/", dailyIndexPage(), BUILT_DAY, 0.85, "hourly");
for (const date of dailyDates()) {
  const record = RECORDS.get(date);
  writePage(
    `/daily/${date}/`,
    dailyPage(date),
    record?.generatedAt || date,
    0.75,
    "daily",
  );
}

writePage("/404.html", notFoundPage(), BUILT_DAY, 0.0, "yearly");

/* ------------------------------------------------------------------ */
/* client data                                                         */
/* ------------------------------------------------------------------ */

const clientIndex = {
  generatedAt: BUILT_AT,
  builtAt: BUILT_AT,
  today: LATEST_DATE,
  totalDates: ARCHIVE_DATES.length,
  totalDraws: DRAW_TOTAL,
  verified: VERIFIED_TOTAL,
  dates: ARCHIVE_DATES.map((date) => {
    const record = RECORDS.get(date);
    return {
      date,
      dateLabel: record?.dateLabel || "",
      dateShort: record?.dateShort || "",
      weekday: record?.weekday || "",
      slots: SLOTS.filter((s) => record?.slots?.[s]),
    };
  }),
};
writeJson("data/index.json", clientIndex);

for (const date of DATES) {
  const record = RECORDS.get(date);
  if (!record) continue;
  const payload = {
    date,
    dateLabel: record.dateLabel,
    dateShort: record.dateShort,
    weekday: record.weekday,
    slots: {},
  };
  for (const slot of SLOTS) {
    const draw = record.slots?.[slot];
    if (!draw) continue;
    payload.slots[slot] = {
      slot,
      label: SLOT[slot].label,
      state: SLOT[slot].state,
      drawName: displayName(draw),
      drawNumber: draw.drawNumber,
      series: draw.series,
      first: draw.first,
      prizes: {
        "1st": draw.prizes?.["1st"] || draw.first,
        consolation: draw.prizes?.consolation || draw.consolation || draw.first,
        "2nd": draw.prizes?.["2nd"] || [],
        "3rd": draw.prizes?.["3rd"] || [],
        "4th": draw.prizes?.["4th"] || [],
        "5th": draw.prizes?.["5th"] || [],
      },
      verified: !!draw.verified,
      officialPdf: draw.officialPdf || "",
    };
  }
  writeJson(`data/results/${date}.json`, payload);
}

const latestRecord = RECORDS.get(LATEST_DATE);
writeJson("data/latest.json", {
  builtAt: BUILT_AT,
  generatedAt: latestRecord?.generatedAt || BUILT_AT,
  date: LATEST_DATE,
  dateLabel: latestRecord?.dateLabel || "",
  weekday: latestRecord?.weekday || "",
  slotCount: latestRecord?.slotCount || 0,
  slots: Object.fromEntries(
    SLOTS.filter((s) => latestRecord?.slots?.[s]).map((s) => {
      const d = latestRecord.slots[s];
      return [
        s,
        {
          label: SLOT[s].label,
          state: SLOT[s].state,
          drawName: displayName(d),
          series: d.series,
          first: d.first,
          verified: !!d.verified,
          drawNumber: d.drawNumber,
          url: `/result/${LATEST_DATE}/${s}/`,
        },
      ];
    }),
  ),
});

writeJson("data/stats.json", {
  builtAt: BUILT_AT,
  generatedAt: STATS.generatedAt,
  draws: STATS.draws,
  verified: STATS.verified,
  numbers: STATS.numbers,
  dates: STATS.dates,
  slots: STATS.slots,
  tiers: STATS.tiers,
  four: STATS.four,
  five: STATS.five,
  firsts: STATS.firsts,
  top4: STATS.top4,
  lastDigit: STATS.lastDigit,
  slotCounts: STATS.slotCounts,
});

/* ------------------------------------------------------------------ */
/* sitemap                                                             */
/* ------------------------------------------------------------------ */

const uniquePages = [...new Map(pages.map((p) => [p.route, p])).values()];
const sitemapPages = uniquePages.filter((p) => !p.route.endsWith(".html"));
/** Sitemaps accept date-only lastmod, but a full timestamp is a stronger
 * freshness signal. Normalise both forms so date fallbacks stay valid. */
function isoLastmod(value) {
  if (!value) return BUILT_AT;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value === BUILT_DAY ? BUILT_AT : `${value}T00:00:00+05:30`;
  }
  return value;
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapPages
  .map((p) => {
    const images = (p.images || [])
      .map(
        (image) => `
    <image:image>
      <image:loc>${esc(canonical(image.loc))}</image:loc>${image.caption ? `\n      <image:caption>${esc(image.caption)}</image:caption>` : ""}
      <image:title>${esc(image.title)}</image:title>
    </image:image>`,
      )
      .join("");
    return `  <url>
    <loc>${esc(canonical(p.route))}</loc>
    <lastmod>${esc(isoLastmod(p.lastmod))}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority.toFixed(1)}</priority>${images}
  </url>`;
  })
  .join("\n")}
</urlset>
`;
writeFile("sitemap.xml", sitemap);

// Plain-text fallback. Google accepts one URL per line, and it sidesteps any
// XML parser or Cloudflare edge rule that treats *.xml paths differently.
writeFile("sitemap.txt", `${sitemapPages.map((p) => canonical(p.route)).join("\n")}\n`);

// A valid sitemap index at the WordPress-style path. People habitually paste
// /sitemap_index.xml into Search Console; serving a real 200 there is safer
// than relying on Google to follow a redirect for a sitemap fetch.
writeFile(
  "sitemap_index.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE}/sitemap</loc>
    <lastmod>${BUILT_AT}</lastmod>
  </sitemap>
</sitemapindex>
`,
);

writeFile(
  "robots.txt",
  `# LOTTERYSAMBAD.HELP
User-agent: *
Allow: /
Disallow: /404.html
Disallow: /data/

Sitemap: ${SITE}/sitemap
Sitemap: ${SITE}/sitemap.txt
`,
);

/* ------------------------------------------------------------------ */
/* manifest, favicon, headers                                          */
/* ------------------------------------------------------------------ */

writeJson("manifest.webmanifest", {
  name: "LOTTERYSAMBAD.HELP — Lottery Sambad Results",
  short_name: "Lottery Sambad",
  description:
    "Gazette-verified Lottery Sambad results for the 1 PM, 6 PM and 8 PM draws, with full prize tables, free images and PDFs.",
  id: "/",
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  background_color: "#f5f2e9",
  theme_color: "#f5f2e9",
  lang: "en-IN",
  categories: ["news", "utilities"],
  icons: [
    { src: "/assets/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/assets/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/assets/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  shortcuts: [
    { name: "1 PM result", short_name: "1 PM", url: "/1pm/" },
    { name: "6 PM result", short_name: "6 PM", url: "/6pm/" },
    { name: "8 PM result", short_name: "8 PM", url: "/8pm/" },
    { name: "Ticket checker", short_name: "Checker", url: "/checker/" },
  ],
});

writeFile(
  "favicon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#07110e"/>
  <rect x="8" y="18" width="48" height="28" rx="6" fill="#e9b949"/>
  <circle cx="8" cy="32" r="5" fill="#07110e"/>
  <circle cx="56" cy="32" r="5" fill="#07110e"/>
  <text x="32" y="38" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="800" fill="#07110e">LS</text>
</svg>
`,
);

writeFile(
  "_headers",
  `/assets/*
  Cache-Control: public, max-age=3600, must-revalidate

/assets/*.css
  ! Cache-Control
  Cache-Control: public, max-age=300, must-revalidate

/assets/*.js
  ! Cache-Control
  Cache-Control: public, max-age=300, must-revalidate

/assets/*.woff2
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable

/assets/*.svg
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=60, must-revalidate

/sitemap.xml
  Cache-Control: public, max-age=3600, must-revalidate
  X-Content-Type-Options: nosniff

/sitemap
  Cache-Control: public, max-age=3600, must-revalidate
  Content-Type: application/xml; charset=utf-8
  X-Content-Type-Options: nosniff

/sitemap.txt
  Cache-Control: public, max-age=3600, must-revalidate
  Content-Type: text/plain; charset=utf-8
  X-Content-Type-Options: nosniff

/sitemap_index.xml
  Cache-Control: public, max-age=3600, must-revalidate
  X-Content-Type-Options: nosniff

/robots.txt
  Cache-Control: public, max-age=3600, must-revalidate

/*.html
  Cache-Control: public, max-age=0, must-revalidate
  X-Content-Type-Options: nosniff

/
  Cache-Control: public, max-age=0, must-revalidate
  X-Content-Type-Options: nosniff

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`,
);

// Cloudflare Pages uses this file instead of .htaccess. Keep the sitemap
// aliases in sync with the Apache rules below so both deploy targets answer
// the URLs people actually paste into Search Console.
writeFile(
  "_redirects",
  `# LOTTERYSAMBAD.HELP — sitemap aliases for Cloudflare Pages.

# Legacy result slugs that still pick up impressions and stray links.
/old /results/ 301
/old/ /results/ 301
/old-result /results/ 301
/old-result/ /results/ 301
/old-results /results/ 301
/old-results/ /results/ 301
/lottery-sambad-old-result /results/ 301
/lottery-sambad-old-result/ /results/ 301
/lottery-sambad-result-today-1pm /1pm/ 301
/lottery-sambad-result-today-1pm/ /1pm/ 301
/lottery-sambad-result-today-6pm /6pm/ 301
/lottery-sambad-result-today-6pm/ /6pm/ 301
/lottery-sambad-result-today-8pm /8pm/ 301
/lottery-sambad-result-today-8pm/ /8pm/ 301
/lottery-sambad-yesterday-result-8pm-6pm-1pm /yesterday/ 301
/lottery-sambad-yesterday-result-8pm-6pm-1pm/ /yesterday/ 301

/sitemap /sitemap.xml 200
/sitemap/ /sitemap.xml 200
/sitemap.xml/ /sitemap.xml 301
/sitemap_index.xml/ /sitemap_index.xml 301
/sitemap-index.xml /sitemap.xml 301
/sitemap-index.xml/ /sitemap.xml 301
/wp-sitemap.xml /sitemap.xml 301
`,
);

writeFile(
  ".htaccess",
  String.raw`# LOTTERYSAMBAD.HELP — Apache configuration for cPanel
# Generated by src/build.mjs. Edit the template there, not dist/.htaccess.

<IfModule mod_autoindex.c>
  Options -Indexes
</IfModule>
DirectoryIndex index.html
ErrorDocument 404 /404.html
AddDefaultCharset UTF-8

<IfModule mod_rewrite.c>
  RewriteEngine On

  # Never interfere with cPanel AutoSSL HTTP challenges.
  RewriteRule ^\.well-known/ - [L]

  # www -> bare domain.
  RewriteCond %{HTTP_HOST} ^www\.lotterysambad\.help$ [NC]
  RewriteRule ^ https://lotterysambad.help%{REQUEST_URI} [L,R=301]

  # Legacy result slugs. These are past-site URLs and exact-match queries that
  # still get clicks; send them to the canonical hubs in one hop.
  RewriteRule ^old/?$ /results/ [L,R=301]
  RewriteRule ^old-result/?$ /results/ [L,R=301]
  RewriteRule ^old-results/?$ /results/ [L,R=301]
  RewriteRule ^lottery-sambad-old-result/?$ /results/ [L,R=301]
  RewriteRule ^lottery-sambad-result-today-1pm/?$ /1pm/ [L,R=301]
  RewriteRule ^lottery-sambad-result-today-6pm/?$ /6pm/ [L,R=301]
  RewriteRule ^lottery-sambad-result-today-8pm/?$ /8pm/ [L,R=301]
  RewriteRule ^lottery-sambad-yesterday-result-8pm-6pm-1pm/?$ /yesterday/ [L,R=301]

  # Sitemap aliases. WordPress-style paths are the usual thing people paste
  # into Search Console; send every dead variant to the canonical file so a
  # stray slash cannot produce the "Sitemap could not be read" error.
  RewriteRule ^wp-sitemap\.xml$ /sitemap.xml [L,R=301]
  RewriteRule ^sitemap\.xml/$ /sitemap.xml [L,R=301]
  RewriteRule ^sitemap\.xml\.gz$ /sitemap.xml [L,R=301]
  RewriteRule ^sitemap_index\.xml/$ /sitemap_index.xml [L,R=301]
  RewriteRule ^sitemap-index\.xml$ /sitemap.xml [L,R=301]
  RewriteRule ^sitemap-index\.xml/$ /sitemap.xml [L,R=301]
  # Serve the sitemap directly at /sitemap (200, no redirect). Google caches a
  # failed sitemap URL, and Cloudflare can treat *.xml paths differently, so an
  # extensionless URL gives Search Console a clean fetch target.
  RewriteRule ^sitemap$ /sitemap.xml [L]
  RewriteRule ^sitemap/$ /sitemap.xml [L]

  # http -> https on the canonical domain.
  # Cloudflare terminates TLS at the edge and may connect to the origin over
  # HTTP (SSL mode "Flexible"). Redirecting those proxied requests again would
  # create an infinite loop, so only redirect direct/origin requests.
  RewriteCond %{HTTP:CF-Ray} ^$
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP_HOST} ^(www\.)?lotterysambad\.help$ [NC]
  RewriteRule ^ https://lotterysambad.help%{REQUEST_URI} [L,R=301]
</IfModule>

# --- MIME types -------------------------------------------------------
<IfModule mod_mime.c>
  AddType image/webp .webp
  AddType image/svg+xml .svg
  AddType font/woff2 .woff2
  AddType application/manifest+json .webmanifest
  AddType application/pdf .pdf
  AddType application/xml .xml
</IfModule>

# --- Compression ------------------------------------------------------
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml
  AddOutputFilterByType DEFLATE application/javascript application/json
  AddOutputFilterByType DEFLATE application/xml application/manifest+json
  AddOutputFilterByType DEFLATE image/svg+xml
</IfModule>

# --- Caching ----------------------------------------------------------
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType application/json "access plus 0 seconds"
  ExpiresByType application/xml "access plus 1 hours"
  ExpiresByType application/manifest+json "access plus 1 hours"
  ExpiresByType text/css "access plus 5 minutes"
  ExpiresByType application/javascript "access plus 5 minutes"
  ExpiresByType image/svg+xml "access plus 1 hours"
  ExpiresByType image/png "access plus 1 hours"
  ExpiresByType image/webp "access plus 1 hours"
  ExpiresByType image/jpeg "access plus 1 hours"
  ExpiresByType font/woff2 "access plus 1 year"
  ExpiresByType application/pdf "access plus 1 hours"
</IfModule>

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"

  # HTML revalidates in the browser, but a shared cache (Cloudflare) may hold
  # it for five minutes. Without an edge cache rule the s-maxage is ignored and
  # behaviour is unchanged, so this is safe to ship before Cloudflare is tuned.
  <FilesMatch "\.html$">
    Header set Cache-Control "public, max-age=0, s-maxage=300, stale-while-revalidate=60, must-revalidate"
  </FilesMatch>

  # Live JSON must never be stale for the ticket checker.
  <FilesMatch "\.json$">
    Header set Cache-Control "public, max-age=0, must-revalidate"
  </FilesMatch>

  # Unversioned CSS/JS: short cache, ETag revalidation.
  <FilesMatch "\.(css|js)$">
    Header set Cache-Control "public, max-age=300, must-revalidate"
  </FilesMatch>

  # Result images/PDFs are regenerated when a draw becomes verified.
  <FilesMatch "\.(png|webp|jpe?g|pdf)$">
    Header set Cache-Control "public, max-age=3600, must-revalidate"
  </FilesMatch>

  <FilesMatch "\.(woff2|svg)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>

  # Enable only after HTTPS is confirmed working:
  # Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
</IfModule>

# --- Security ---------------------------------------------------------
<FilesMatch "^\.">
  Require all denied
</FilesMatch>
`,
);

writeFile(".nojekyll", "");
writeFile("CNAME", "lotterysambad.help\n");

/* ------------------------------------------------------------------ */
/* RSS feed                                                            */
/* ------------------------------------------------------------------ */

function rfc822(date, slot) {
  const time = slot === "1pm" ? "13:30" : slot === "6pm" ? "18:30" : "20:30";
  return new Date(`${date}T${time}:00+05:30`).toUTCString();
}

const feedItems = [];
for (const date of ARCHIVE_DATES) {
  const record = RECORDS.get(date);
  if (!record) continue;
  for (const slot of SLOTS) {
    const draw = record.slots?.[slot];
    if (!draw) continue;
    feedItems.push({ date, slot, draw, record });
  }
}
feedItems.sort((a, b) => (a.date === b.date ? a.slot.localeCompare(b.slot) : b.date.localeCompare(a.date)));

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(SITE_NAME)} — Lottery Sambad results &amp; guides</title>
  <link>${SITE}/</link>
  <description>Gazette-verified Lottery Sambad results for the 1 PM, 6 PM and 8 PM draws, plus original guides to checking, claims and verification.</description>
  <language>en-in</language>
  <lastBuildDate>${new Date(BUILT_AT).toUTCString()}</lastBuildDate>
  <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
${BLOG_POSTS.slice(0, 10)
  .map((post) => {
    const url = canonical(blogPostUrl(post));
    return `  <item>
    <title>${esc(post.title)}</title>
    <link>${url}</link>
    <guid isPermaLink="true">${url}</guid>
    <pubDate>${new Date(`${post.published}T09:00:00+05:30`).toUTCString()}</pubDate>
    <category>Guides</category>
    <description>${esc(post.description)}</description>
  </item>`;
  })
  .join("\n")}
${feedItems
  .slice(0, 30)
  .map(({ date, slot, draw, record }) => {
    const url = canonical(`/result/${date}/${slot}/`);
    const title = `${displayName(draw)} ${SLOT[slot].label} result — ${record.dateLabel}`;
    const description = `Series ${draw.series}, first prize ${draw.first}. ${draw.verified ? "Gazette verified." : "Verification pending."} Full 2nd–5th prize numbers, image and PDF at ${url}`;
    return `  <item>
    <title>${esc(title)}</title>
    <link>${url}</link>
    <guid isPermaLink="true">${url}</guid>
    <pubDate>${rfc822(date, slot)}</pubDate>
    <category>Lottery Results</category>
    <description>${esc(description)}</description>
  </item>`;
  })
  .join("\n")}
</channel>
</rss>
`;
writeFile("feed.xml", feed);

/* ------------------------------------------------------------------ */
/* report                                                              */
/* ------------------------------------------------------------------ */

const bytes = (dir) => {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? bytes(p) : fs.statSync(p).size;
  }
  return total;
};

const mb = (n) => (n / 1024 / 1024).toFixed(1) + " MB";

console.log(`\n${SITE_NAME} build`);
console.log(`  pages      ${uniquePages.length}`);
console.log(`  draws      ${DRAW_TOTAL} (${VERIFIED_TOTAL} verified)`);
console.log(`  dates      ${ARCHIVE_DATES.length}`);
console.log(`  output     ${mb(bytes(DIST))}`);
console.log(`  built at   ${BUILT_AT}`);
if (warnings.length) {
  console.log(`  warnings   ${warnings.length}`);
  for (const warning of warnings.slice(0, 20)) console.log(`    - ${warning}`);
}
console.log("");
