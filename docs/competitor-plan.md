# Competitor teardown and growth plan

_Date: 7 December 2026 · Site: lotterysambad.help · Main competitor: lotterysambad.day_

## TL;DR

`lotterysambad.day` is not winning on content or technical SEO. Its sitemap has **10 URLs**, its slot pages are **~280 words**, it has **no FAQ schema**, its result images have **empty alt text**, and its `dateModified` is often a day stale. It ranks #1 because it has a **2.5-year-old exact-match domain**, daily freshness, a large image-first result card, and a date in the title.

Our site already beats it on schema, alt text, tools, Bengali content and word depth. The gap is **authority, CTR, and archive surface area**, not prose. The plan below fixes the measurable leaks first, then builds the long-tail archive and the link/brand signals that actually close an authority gap.

---

## 1. What the competitor actually is

| Signal | `lotterysambad.day` | `lotterysambad.help` |
|---|---|---|
| Domain registered | 2024-05-30 (~2.5 years) | 2026-05-17 (~6.5 months) |
| Platform | WordPress + Yoast + LiteSpeed | Static build + Cloudflare/cPanel |
| Sitemap URLs | **10** | **171** |
| Home word count | ~2,592 | ~2,166 |
| Slot page word count | ~280 | ~1,826 (`/1pm/`) |
| Result format | Large screenshot, 1191×1684, empty `alt` | Generated poster, 1080×1620, descriptive `alt` |
| FAQ schema | None | Present |
| NewsArticle schema | Mostly absent/stale | Present with `datePublished` / `dateModified` |
| Title pattern | `Lottery Sambad Result Today 6 PM \| 7 Dec 2026` | `Lottery Sambad 6 PM Result 07 Dec 2026 — Legend Monday Weekly Lottery` |
| Archive | **No archive** (`/old/` is 404) | 30-day archive at `/results/` |
| Result freshness | Image replaced during the day; `dateModified` can stay at yesterday | `live.js` + Worker patch pages at draw time |

### Correction to earlier assumption

The **442-day archive is not on `.day`**. `.day` has no old-results page; `/old/`, `/old-result/` and `/old-results/` all return 404. The large archive in this niche belongs to **`lotterysambad.tv`**: **213 unique dates** (2026-04-22 → 2026-12-07, 218 result URLs) plus a JSON feed at `/wp-content/uploads/sambad-json/{slot}-{date}.json`.

That correction matters: do not chase a 442-day target that the ranking competitor does not have. A 213-date archive (230-day span) is the real, available benchmark and the data source already supports it.

---

## 2. Why `.day` ranks #1

| Factor | Evidence | Is it causal? | Can we copy it? |
|---|---|---|---|
| Exact-match domain + age | `lotterysambad.day`, registered 2024-05-30 | **Yes, likely dominant** | No — but we can build authority and brand searches |
| Keyword-rich slot URLs | `/lottery-sambad-result-today-1pm/` etc. | Yes, moderate | Partly — 301 aliases now, canonical rename later if justified |
| Date in title | `... | 7 Dec 2026` | Yes, CTR/freshness | Already do; shorten to avoid truncation |
| Large result image above the fold | 1191×1684 screenshot | **Yes, strong in this niche** | Already do; improve LCP + caption, keep image-first layout |
| Daily image replacement | Last-Modified 07:39 / 12:42 UTC on draw day | Yes, freshness | Already do better with live patching |
| Only 10 pages / thin copy | 280-word slots, no archive | **No — they rank despite this** | Do **not** copy the thinness |
| No FAQ schema / empty alt | Confirmed | No | We already beat them |
| Backlinks | Not measurable with available tools | Probably yes | Needs outreach, not code |

**Conclusion:** `.day` is an authority + freshness + image play. Our response should be:

1. Win the click in the SERP (titles/descriptions).
2. Win the freshness race (accurate timestamps, fast patches, no dead PDF links).
3. Win the long tail (213-day archive + month hubs).
4. Build authority (links, mentions, branded searches).
5. Do **not** add more generic words to compensate for domain age.

---

## 3. Niche URL conventions (what other rankers do)

| Site | Slot URL pattern | Archive |
|---|---|---|
| `lotterysambad.day` | `/lottery-sambad-result-today-1pm/`, `...-6pm/`, `...-8pm/` | None |
| `lotterysambad.today` | `/1-pm-result`, `/6-pm-result`, `/8-pm-result` | `/old-result` |
| `lotterysambad.tv` | `/result/07-12-2026/` | 213 dates at `/old-result/` + JSON feed |
| `lotterysambad.news` | `/lottery-sambad-1-pm-result/`, `/lottery-sambad-6pm-result/`, `...-8-pm-result/` | `/old-result/` |
| `lotterysambad1.com` | `/nagaland-state-lottery-sambad-today-result-100-pm` | `/old-result` |
| **Ours** | `/1pm/`, `/6pm/`, `/8pm/` | `/results/` (30 days) |

The convention is clear: keyword-rich slot slugs and a date archive. Our short hubs are clean but leave exact-match query coverage on the table. The safe move is **301 aliases now**, not a risky canonical rename.

---

## 4. Measured gaps on our site

### 4.1 Titles and descriptions are too long

Crawled all 171 sitemap URLs:

- **Titles:** median **69 chars**; **112 of 171 are over 60 chars**. Google truncates around 60.
- **Descriptions:** median **170 chars**; **129 of 171 are over 160**. Google truncates around 155–160.
- Examples: `Lottery Sambad 6 PM Result 07 Dec 2026 — Legend Monday Weekly Lottery` (69), `Lottery Sambad 1 PM Result 05 Dec 2026 — Vision Saturday Weekly Lottery` (71).

This is a sitewide CTR leak. The scheme name belongs in the H1/body, not the title.

### 4.2 Archive depth

- Ours: **35 dates / 104 draws**, 2026-11-03 → 2026-12-07.
- `.tv`: **213 dates / 218 result pages**, 2026-04-22 → 2026-12-07.
- Our pipeline already fetches the same feed and supports `--days N`; this is mostly a backfill + QA job, not new engineering.

### 4.3 Dead legacy/alias URLs

All of these return **404** today:

- `/old/`, `/old-result/`, `/old-results/`
- `/lottery-sambad-old-result/`
- `/lottery-sambad-result-today-1pm/`
- `/lottery-sambad-result-today-6pm/`
- `/lottery-sambad-result-today-8pm/`
- `/lottery-sambad-yesterday-result-8pm-6pm-1pm/`

Any typed URL, old share, or inbound link to these is lost. Add 301s in `src/build.mjs` (the `_redirects` and `.htaccess` templates) to the matching canonical page.

### 4.4 Hreflang is wrong on every inner page

`src/site.mjs` emits, for every English page:

```
hreflang="bn-IN" href="https://lotterysambad.help/bn/"
```

So `/1pm/`, `/results/2026-12-07/`, `/result/2026-12-07/6pm/` all claim the Bengali home as their Bengali alternate. There is no equivalent page. Google will ignore or distrust the cluster.

Fix options:

- **Quick:** emit hreflang only on the home pair (`/` ↔ `/bn/`), remove it from inner pages until true equivalents exist.
- **Better:** build `/bn/1pm/`, `/bn/6pm/`, `/bn/8pm/`, `/bn/yesterday/` and pair them correctly.

### 4.5 Date archive schema and sitemap timestamps

- `/results/2026-12-07/` has `CollectionPage` + `BreadcrumbList`, but **no `dateModified`**.
- Sitemap `lastmod` is date-only (`2026-12-07`), not a full timestamp, so a rebuild on the same day looks unchanged.
- Image sitemap has `<image:title>` but **no `<image:caption>`**.

Low-effort freshness fixes: add `dateModified` to `CollectionPage`, emit full ISO timestamps in `lastmod`, add `image:caption`, and add `article:published_time` / `article:modified_time` to result and hub pages.

### 4.6 Today's official PDF links are 404 during peak hours

Verified on 2026-12-07 at 19:30 IST:

- `https://nagalandlotteries.com/old_results/MN071226.PDF` → **404**
- `https://www.sikkimlotteries.com/old_results/DN071226.PDF` → **404**
- `.../MN061226.PDF` (yesterday), `.../EN061226.PDF`, `.../DN061226.PDF` → **200**

The direct PDFs are correct and permanent, but today's gazettes are uploaded **after** the feed result. Our result pages render the `official PDF` link immediately, so the highest-traffic pages carry a dead outbound link for hours.

Fix: add an `officialPdfReady` check to the pipeline (HEAD/GET the PDF) or gate the link in the template until `date < today` or `verified === true`. Show "official gazette expected later" instead.

### 4.7 Image width and LCP

- Full poster: **1080×1620**; thumb: 540×810; OG: 1200×630.
- Google Discover's large-image guidance is **1200 px wide minimum**; 1080 is close but below.
- The first poster on a result page should be the LCP element. It currently has `loading="eager"` in one hub but `loading="lazy"` in several card templates.

Fix: add `fetchpriority="high"` and a `<link rel="preload" as="image">` for the first poster on result/hub pages; keep below-fold posters lazy. Bumping the generator to 1200×1800 is a P1 visual-QA job, not a P0.

### 4.8 No Bengali equivalents beyond the home

`/bn/` exists, but there is no Bengali 1 PM / 6 PM / 8 PM / yesterday / archive page. Bengali queries are underserved by `.day`, which is English-first. This is a genuine differentiator, but only if the Bengali pages are real equivalents, not machine-translated duplicates.

### 4.9 Internal linking

- `/results/` lists 30 dates on one page; at 213 dates it needs month hubs and pagination.
- Result pages should link **previous date / next date**, **same slot yesterday**, and **this day last month**.
- Month hubs (`/results/2026-08/`) give the archive a crawlable hierarchy and a place to link from the footer/sitemap.

### 4.10 IndexNow and robots

- IndexNow is **already implemented and live**: key file `b4ccfafe31cedd44a1c6e84437b52eed.txt` returns 200; `pipeline/indexnow.mjs` runs after deploy. No action needed except confirming Bing Webmaster access.
- Cloudflare's managed robots.txt blocks `GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot` and others. Google Search is unaffected, but AI answers will not cite us. Optional policy decision; not a Google ranking factor.

---

## 5. Prioritized implementation plan

### P0 — this week (low effort, high certainty)

| # | Item | Files | Effort | Expected impact |
|---|---|---|---|---|
| 1 | Shorten titles to ≤60 chars and descriptions to ≤155 | `src/pages.mjs`, `src/hubs.mjs`, `src/daily.mjs`, `src/blog.mjs` | 2–3 h | CTR lift on every page; stops SERP truncation |
| 2 | 301 aliases for `/old/`, `/old-result/`, `/old-results/`, exact-match slot slugs | `src/build.mjs` (`_redirects`, `.htaccess`) | 1 h | Recovers typed/inbound traffic; no more 404s |
| 3 | Fix hreflang: home pair only, or build true Bengali equivalents | `src/site.mjs` | 1 h (quick) | Removes conflicting language signals |
| 4 | Gate today's official PDF link until it exists | `pipeline/fetch_data.py`, `src/pages.mjs`, `src/hubs.mjs` | 2 h | No dead outbound links during peak |
| 5 | Add `dateModified` to date pages; full ISO `lastmod`; `image:caption`; article timestamps | `src/pages.mjs`, `src/build.mjs`, `src/site.mjs` | 2 h | Stronger freshness signals |
| 6 | Preload/fetchpriority for the first poster | `src/pages.mjs`, `src/hubs.mjs` | 1 h | Better LCP/CWV |
| 7 | Set up/confirm GSC + Bing Webmaster; baseline the numbers | external | 1 h | Measurement, without which the rest is blind |

**Total P0: ~1 working day.** Do this before any archive work so the measurement baseline is clean.

### P1 — next 2–4 weeks (medium effort, compounding)

| # | Item | Files / command | Effort | Expected impact |
|---|---|---|---|---|
| 8 | Backfill 90 days first, then the full 2026-04-22 → today span; QA sample against official PDFs | `python pipeline/fetch_data.py --days 230 --refresh`, `pipeline/generate_assets.py`, `python pipeline/verify_official.py --days N` | 1–2 days | ~535 new result pages + 178 date pages of long-tail coverage |
| 9 | Month hubs + archive pagination + prev/next/date links | `src/build.mjs`, `src/pages.mjs` | 1 day | Crawlable archive hierarchy; distributes internal links |
| 10 | Bengali hubs: `/bn/1pm/`, `/bn/6pm/`, `/bn/8pm/`, `/bn/yesterday/` + correct hreflang pairs | `src/hubs.mjs`, `src/site.mjs`, `src/build.mjs` | 1–2 days | Bengali query coverage; differentiator vs `.day` |
| 11 | Image SEO: 1200×1800 posters going forward, captions/alt with series + first prize + date, WebP/AVIF quality pass | `pipeline/generate_assets.py`, `src/build.mjs` | 1–2 days | Discover/image search; smaller bytes |
| 12 | Share flow: WhatsApp/Telegram prefilled text + poster download | `src/pages.mjs`, `src/hubs.mjs` | 0.5 day | Dark-social visits and branded searches |
| 13 | Add "this day last month/year" and "most viewed draws" blocks | `src/pages.mjs`, `src/hubs.mjs` | 0.5 day | Internal linking + return visits |

**Sequencing:** backfill 90 days → verify → build month hubs → expand to the full 213-date span → Bengali hubs → image pass. Do not backfill all 213 dates in one shot without a QA sample; the feed is third-party.

### P2 — ongoing (high effort, highest ceiling)

| # | Item | Effort | Why it matters |
|---|---|---|---|
| 14 | Link earning and digital PR | ongoing | **The only lever that addresses the domain-age/authority gap** |
| 15 | Editorial signals: author bio, corrections policy, methodology page, contact/about depth | 1 day | E-E-A-T for a YMYL-adjacent niche; supports Discover/News consideration |
| 16 | Monitor GSC queries, index coverage, CWV, 404s, Bing/IndexNow | weekly | Catch regressions and double down on pages that earn impressions |

**Link/PR plays that fit this niche:**

- Bengali news/lifestyle blogs and lottery-information aggregators: a genuinely useful "how to verify a result" or "prize claim checklist" piece.
- Telegram/WhatsApp result channels: offer the daily poster with a small attribution URL. This is how a lot of this audience actually shares results.
- Quora/Reddit answers where someone asks how to check a ticket — helpful, non-spammy, disclosed.
- Local press/PR around fake-result scams and safe claiming. This is a real public-interest angle, not a link scheme.
- A data story from the 213-day archive: series rotation, most frequent four-digit endings, how often the first prize repeats. Linkable and unique.
- Avoid paid link networks, PBNs, and mass guest posts. The domain is new and the niche is scrutinized.

---

## 6. What not to do

- **Do not** copy the 280-word slot pages. They rank because of authority, not because short copy is good.
- **Do not** remove schema, tools, Bengali content, or the 30-day archive to look more like `.day`.
- **Do not** rename `/1pm/` etc. without 301s; and do not create thin exact-match doorway pages in parallel.
- **Do not** mass-generate 600 pages and dump them into the sitemap at once. Build month hubs, keep the sitemap to recent pages + hubs, and let the archive be crawlable but not sitemap-bloated.
- **Do not** chase a 442-day archive that `.day` does not have.
- **Do not** buy links. In a results niche, a manual action or a spam label is hard to recover from.
- **Do not** block AI crawlers if you want AI-search citations; the current Cloudflare managed robots blocks most of them. Google Search itself is unaffected.

---

## 7. Measurement plan

**Baseline now (before changes):**

- GSC: clicks, impressions, CTR, average position for the top 20 queries.
- Indexed pages vs submitted; crawl errors; 404 count.
- CWV: LCP/CLS/INP on `/`, `/1pm/`, `/result/...`.
- Bing Webmaster: IndexNow submissions and indexed count.

**2-week check:**

- Title/description CTR change on the top 20 pages.
- 404 volume for the alias paths.
- Hreflang errors in GSC.
- Official PDF 404 count during 1 PM / 6 PM / 8 PM windows.

**6-week check:**

- Archive pages indexed; long-tail impressions (`lottery sambad result 26 august 2026`, etc.).
- Bengali query impressions.
- Referring domains and branded searches.

**3-month check:**

- Position for `lottery sambad result today`, `lottery sambad 1 pm result`, `lottery sambad yesterday result`.
- If still #5+, authority/links — not on-page — is the bottleneck.

---

## 8. Decisions needed

1. **P0 now?** Titles, redirects, hreflang, PDF gating, schema, LCP — about one working day.
2. **Backfill scope:** 90 days first (safer QA) or all 213 dates in one pass?
3. **URL strategy:** keep `/1pm/` and add 301 aliases, or rename the hubs to exact-match slugs with 301s?
4. **Bengali:** build full `/bn/` hub equivalents now, or only fix hreflang and defer?
5. **Authority:** are we willing to do outreach/PR, or is this code-only for now?
6. **Access:** do we have GSC and Bing Webmaster access for `lotterysambad.help`? If not, that is the first task.
