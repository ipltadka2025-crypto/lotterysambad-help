# LOTTERYSAMBAD.HELP

A fast, independent Lottery Sambad result archive for the **1 PM (Nagaland)**,
**6 PM (Sikkim)** and **8 PM (Nagaland)** draws.

- Gazette-verified winning numbers, 2nd–5th prize tables and consolation notes
- Result image (PNG/WebP) and PDF download for every draw
- 30-day date archive, ticket checker, statistics, Bengali home page
- Static site: no framework, no runtime database, no client tracking
- Published by a Python + Node pipeline on a GitHub Actions schedule

**Production:** <https://lotterysambad.help>  
**Deploy guide:** [DEPLOY.md](DEPLOY.md)  
**Cloudflare Pages setup (recommended):** `python scripts/setup_cloudflare_secrets.py`  
(double-click `setup-cloudflare.cmd` on Windows)  
**cPanel FTP setup:** `python scripts/setup_ftp_secrets.py`  
(double-click `setup-deploy.cmd` on Windows)

---

## Stack

| Layer | Technology |
| --- | --- |
| Site generator | Node.js 20, ES modules, no dependencies |
| Styling / behaviour | Hand-written CSS and vanilla JavaScript |
| Data feed | `lotterysambad.tv` structured results |
| Verification | RapidOCR + PyMuPDF against official gazette PDFs |
| Media | Pillow (images) and PyMuPDF (PDFs), Sora/Fraunces fonts |
| Hosting | Cloudflare Pages (recommended) or cPanel static hosting |
| Automation | GitHub Actions (cron + Pages/FTP deploy) |

---

## Local development

```bash
cd "D:/AI Websites/lotterysambad-help"

# 1. Python dependencies (once)
python -m pip install -r requirements.txt

# 2. Refresh the last 30 days from the feed
python pipeline/fetch_data.py --days 30 --refresh

# 3. OCR-check recent draws against official gazettes
python pipeline/verify_official.py --days 3

# 4. Generate result images, social cards and PDFs
#    (incremental: unchanged dates are skipped)
python pipeline/generate_assets.py

# 5. Build dist/
node src/build.mjs

# 6. Static QA (links, anchors, assets, JSON, sitemap)
node pipeline/check_site.mjs
```

Serve `dist/` with any static server, for example:

```bash
npx serve dist
```

### Useful pipeline flags

```bash
python pipeline/fetch_data.py --date 2026-12-02 --refresh
python pipeline/verify_official.py --date 2026-12-02 --force
python pipeline/generate_assets.py --date 2026-12-02 --force
```

`--force` on verification re-checks draws that are already verified. Use it only
when investigating a correction.

---

## How verification works

1. The structured feed supplies the draw name, series, first prize and full
   2nd–5th prize lists.
2. The official gazette PDF is downloaded from the state lottery site.
3. The scanned page is rendered at 300 DPI and OCR'd.
4. A draw is marked **Gazette verified** only when OCR finds:
   - the series stamp next to the first-prize number (one-character OCR
     tolerance), and
   - the first-prize number, and
   - at least 8 of the 10 second-prize numbers.
5. Anything weaker stays **Published** and is retried on later runs.

Result images and PDFs show the verification state, so they are regenerated
automatically when a draw becomes verified.

---

## Search engine discovery

- `sitemap.xml` (and the `/sitemap_index.xml` alias) lists every page and
  result poster for Google.
- After each deploy that follows new draw data, `pipeline/indexnow.mjs` POSTs
  the homepage, hubs, the newest two date pages and their draw pages to
  [IndexNow](https://www.indexnow.org/). One ping reaches Bing, Yandex, Seznam
  and Naver. Google does not use IndexNow.
- The protocol key is public by design and served at
  `/<32-character-key>.txt` from `src/static/`. Do not delete that file: it is
  also what proves ownership to IndexNow.
- Pings are throttled to one per 10 minutes and skipped when the draw
  fingerprint is unchanged, so 5-minute refresh runs during a draw do not spam
  the endpoint. `/sitemap.xml` remains the fallback if a ping is rejected.

---

## Project layout

```
src/
  build.mjs            static site generator
  site.mjs             shared layout, components, data helpers
  pages.mjs            page renderers
  static/              CSS, JS, fonts and static files copied to dist/
pipeline/
  fetch_data.py        feed fetch + validation + 30-day merge
  verify_official.py   gazette download, OCR and verification
  generate_assets.py   incremental PNG/WebP/PDF/OG generation
  check_site.mjs       static link/asset/JSON QA
  check_http.mjs       HTTP sweep against a running server
  check_assets.py      Pillow/PyMuPDF decode check
  indexnow.mjs         IndexNow ping after deploy
data/
  draws/               committed source of truth (one JSON per date)
  index.json           committed archive index
  official/            downloaded gazettes (git-ignored, verification only)
  raw/                 raw feed payloads (git-ignored)
assets/
  results/             generated result images and PDFs (git-ignored)
  og/                  generated social cards (git-ignored)
  icons/               generated app icons (git-ignored)
dist/                  built site (git-ignored)
```

---

## Notes

- The site is an independent archive. It is not affiliated with any state
  lottery and never sells tickets.
- Lottery participation is 18+ and is prohibited in several Indian states.
- Official gazettes are scanned images; OCR verification is deliberately
  conservative. Always confirm a winning number with the official source.
- The 30-day window is enforced in `src/site.mjs` (`ARCHIVE_DATES`). Older JSON
  files are retained for history but are not published as pages.
