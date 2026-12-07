# Deploy LOTTERYSAMBAD.HELP

The site is a fully static build in `dist/`. GitHub Actions refreshes the data,
regenerates only the changed result images/PDFs, rebuilds the site, and deploys
it to either of these targets:

| Target | Best for | Setup |
| --- | --- | --- |
| **Cloudflare Pages** (recommended) | No server, free SSL, global CDN, 500 deploys/month | `setup-cloudflare.cmd` |
| **cPanel FTP** | Existing hosting that must stay in use | `setup-deploy.cmd` |

Both can be configured at the same time; the workflow deploys to every target
whose secrets are present. Cloudflare Pages is the simpler long-term choice
because there is no FTP account, no AutoSSL and no document-root guessing.

```
GitHub schedule (IST draw windows)
  -> fetch feed
  -> OCR-check official gazettes
  -> regenerate changed images/PDFs
  -> build dist/
  -> deploy to Cloudflare Pages and/or cPanel
  -> commit refreshed data/draws
```

Nothing in this repository contains credentials. They live in GitHub Actions
secrets.

---

## 1. GitHub repository

The project is already pushed to:

<https://github.com/ipltadka2025-crypto/lotterysambad-help>

The repository is **public**, so GitHub Actions minutes are unlimited. Pushing
to `main` runs the workflow. It will build and QA the site but skip the FTP step
until the secrets below are added.

To push later changes from this folder:

```bash
cd "D:/AI Websites/lotterysambad-help"
git add .
git commit -m "describe the change"
git push
```

---

## 2. Cloudflare Pages (recommended)

The domain already uses Cloudflare DNS, so Pages needs no FTP account, no
document root and no AutoSSL. Cloudflare serves the static files from its CDN.

### Create an API token

Cloudflare dashboard → **My Profile** → **API Tokens** → **Create Token** →
**Create Custom Token**:

| Permission | Value |
| --- | --- |
| Account → Cloudflare Pages | Edit (newer dashboards may label it **Pages** or **Workers & Pages**, and **Write** instead of Edit) |
| Account → Account Settings | Read (optional) |

Set **Account resources** to include your account. The second permission is
optional: without it the setup script cannot list accounts, so it will ask you
to paste the 32-character account ID instead.

If the automatic custom-domain request fails with a permission error, the token
is fine for deployments — attach the domain in the dashboard as described
below.

### Run the setup script

Double-click **`setup-cloudflare.cmd`**, or run:

```bash
python scripts/setup_cloudflare_secrets.py
```

The script asks for:

| Prompt | Value |
| --- | --- |
| Cloudflare API token | paste the token (hidden) |
| Cloudflare account | chosen automatically, or type the number |
| Pages project | press Enter for `lotterysambad-help` |
| Custom domain | press Enter for `lotterysambad.help`, or `-` to test Pages first |

It then:

1. verifies the token;
2. creates the Pages project if it does not exist;
3. stores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as encrypted
   GitHub secrets;
4. stores `CLOUDFLARE_PROJECT_NAME` as a repository variable;
5. attaches the custom domain when possible;
6. starts the deploy workflow.

The token is never written to disk or printed.

### First deploy

Watch the run in **Actions**. The relevant steps are:

- `Prepare Cloudflare Pages bundle` — removes `dist/.htaccess`, `CNAME` and
  `.nojekyll`, which are only needed by the cPanel/GitHub Pages fallbacks.
- `Deploy to Cloudflare Pages` — uploads `dist/` with Wrangler.

The preview URL is:

```
https://lotterysambad-help.pages.dev
```

For the custom domain: **Workers & Pages** → `lotterysambad-help` →
**Custom domains** → **Set up a domain** → enter `lotterysambad.help` and accept
the DNS change. Cloudflare replaces the current `A` records with the Pages
records; the apex domain works through CNAME flattening and `www` is added
automatically.

> The free plan allows 500 deployments per month. The workflow deploys only
> when draw data changes (normally 2–4 times a day), so this is well within the
> limit.

---

## 3. cPanel FTP account (alternative)

cPanel → **Files** → **FTP Accounts** → **Add FTP Account**

| Field | Recommended value |
| --- | --- |
| Log in | `deploy@example.com` |
| Password | long, unique, generated password |
| Directory | `public_html` (or the domain's document root) |
| Quota | Unlimited |

Using a dedicated account is safer than the main cPanel login: it can only
write to the site directory.

### Find the correct `FTP_SERVER_DIR`

FTP paths are relative to the account's login directory, not the server root.

| FTP account directory | `FTP_SERVER_DIR` |
| --- | --- |
| `public_html` | `./` |
| Main cPanel account (login lands in `/home/USER`) | `public_html/` |
| Addon domain root shown as `lotterysambad.help` | `./` |
| Addon domain inside `public_html/lotterysambad.help` | `public_html/lotterysambad.help/` |

If unsure, connect once with FileZilla using the same FTP account and look at
the initial remote directory. The folder that contains `index.html` is the one
to use.

---

## 4. cPanel FTP secrets

Repository → **Settings** → **Secrets and variables** → **Actions** →
**New repository secret**:

> Examples below use `example.com`; replace them with your actual cPanel FTP values.

| Secret | Example | Notes |
| --- | --- | --- |
| `FTP_SERVER` | `ftp.example.com` | Hostname only, no `ftp://` |
| `FTP_USERNAME` | `deploy@example.com` | Full FTP username |
| `FTP_PASSWORD` | generated password | Never commit this |
| `FTP_SERVER_DIR` | `./` | Must end with `/` |

Optional repository **variables** (same screen → **Variables**):

| Variable | Default | When to change |
| --- | --- | --- |
| `FTP_PROTOCOL` | `ftps` | `ftps` = explicit TLS on the normal port, `ftps-legacy` = implicit TLS, `ftp` = no encryption. This host supports explicit TLS, so `ftps` is the safe choice |
| `FTP_SECURITY` | `loose` | Keep `loose` while the host serves a self-signed / mismatched certificate |
| `FTP_PORT` | `21` | Use the port shown in cPanel's FTP configuration |

> The cPanel host answers `234 AUTH TLS OK` on port 21, so the deploy runs over
> explicit FTPS with `FTP_PROTOCOL=ftps`, `FTP_SECURITY=loose` and
> `FTP_PORT=21`. The username and password are encrypted in transit. This was
> verified end to end: after switching the variable from `ftp` to `ftps`, the
> "Deploy to cPanel" step completed successfully (workflow run #12).
> If a deploy ever fails with a TLS error, set `FTP_PROTOCOL=ftp` again —
> plain FTP still works, it is just less private.

### One-command setup (optional)

Instead of adding the secrets through the GitHub UI, run:

```bash
python scripts/setup_ftp_secrets.py
```

On Windows, double-click `setup-deploy.cmd` instead.

The script asks for the FTP host, username, password and server directory,
tests the connection, stores the four encrypted secrets, sets the three
variables and starts the deploy workflow. The password is hidden while typing
and is never written to disk or printed.

The connection test uses the same protocol names as the deploy action:
`ftps` (explicit `AUTH TLS`), `ftps-legacy` (implicit TLS, usually port 990)
and `ftp` (plain). In the default `auto` mode it tries explicit TLS first, then
implicit TLS, and only falls back to plain FTP when the host offers no
encrypted mode. Pass `--protocol` to force one mode:

```bash
python scripts/setup_ftp_secrets.py --protocol ftps
```

---

## 5. Run the first deploy

The setup scripts start this automatically. To start it manually:
**Actions** → **Refresh results and deploy** → **Run workflow** → `main` →
**Run workflow**.

The first run uploads the full site (about 800 files, roughly 94 MB
uncompressed). Later runs upload only changed files.

Watch for these steps:

- `Fetch results` — pulls the last 30 days from the feed.
- `Verify against official gazettes` — OCR-checks recent draws.
- `Generate result images and PDFs` — only changed dates are rebuilt.
- `Build site` — writes `dist/` with 173 pages.
- `Static QA` — validates links, assets and JSON.
- `Deploy to Cloudflare Pages` — present when the Cloudflare secrets exist.
- `Deploy to cPanel` — present when the four FTP secrets exist.
- `Commit refreshed data` — persists verification state for the next run.

A target is skipped when its secrets are missing. The `Check deployment
configuration` step logs a warning that names exactly which values are absent.

---

## 6. Point the domain at the deploy target

### Cloudflare Pages

If the setup script attached the domain successfully, nothing else is needed.
Otherwise:

1. **Workers & Pages** → `lotterysambad-help` → **Custom domains** →
   **Set up a domain**.
2. Enter `lotterysambad.help` and confirm the DNS change.
3. Cloudflare creates the required records automatically (apex works through
   CNAME flattening) and adds `www`.
4. Wait for the domain status to become **Active**, then open
   `https://lotterysambad.help`.

SSL is automatic on Cloudflare Pages. There is no AutoSSL step and no
`.htaccess` involved. Keep existing `MX`/TXT records if the domain also handles
email.

### cPanel

The domain's DNS is managed in Cloudflare. Point these records at the cPanel
server instead of the Pages project:

| Type | Name | Value |
| --- | --- | --- |
| `A` | `@` | cPanel server IPv4 address |
| `A` | `www` | cPanel server IPv4 address (or CNAME to `@`) |
| `AAAA` | `@` | cPanel IPv6 address, only if the host provides one |

Set the proxy status to **DNS only** (grey cloud) during the first SSL setup,
otherwise Cloudflare's Flexible SSL can cause a redirect loop.

Then in cPanel:

1. **Domains** → confirm `lotterysambad.help` is added and its document root
   matches `FTP_SERVER_DIR`.
2. **SSL/TLS Status** → **Run AutoSSL** for the domain and `www`.
3. Wait until `https://lotterysambad.help` loads without a certificate warning,
   then switch the Cloudflare proxy back to **Proxied** (orange cloud) and set
   SSL mode to **Full (strict)**.

The generated `.htaccess` redirects `http://` and `www.` to
`https://lotterysambad.help`. It skips the redirect when the request comes
through Cloudflare (`CF-Ray` header), which prevents a redirect loop.

### Existing files in `public_html`

Only relevant for the cPanel target. The FTP sync does not delete unrelated
files by default. If the directory has an old site, back it up and clear it
before the first deploy so old `index.html` or `.htaccess` files do not conflict.

---

## 7. Verify the deployment

Run these against the live domain:

```bash
curl -I https://lotterysambad.help/
curl -I https://lotterysambad.help/result/2026-12-01/6pm/
curl -I https://lotterysambad.help/assets/results/2026-12-01/lottery-sambad-6pm-01-12-2026.pdf
curl -I https://lotterysambad.help/does-not-exist
```

Expected:

- `/` returns `200` with `Cache-Control: public, max-age=0, must-revalidate`.
- Result pages and assets return `200`.
- A missing URL returns the custom `404.html` with status `404`.
- `http://` and `www.` redirect once to `https://lotterysambad.help/...`.
- `content-encoding: gzip` or `br` appears for HTML/CSS/JS.

Also open the site on a phone and check:

- The 1 PM / 6 PM / 8 PM tabs fit without horizontal scrolling.
- The ticket checker finds a known winning number.
- Result images and PDFs download.
- The archive opens the last 30 dates.

At draw time, keep a page open when the result is due. `/assets/live.js` should
turn the awaited block into a green “Live” panel within a few minutes of the
feed update, without a reload. You can confirm the source directly:

```bash
curl -s https://lotterysambad.help/assets/live.js | head -n 5
curl -s https://lotterysambad.help/data/latest.json
```

`latest.json` is written by the build and lists the date and slots the deployed
HTML currently contains. If it is behind while `lotterysambad.tv` already has
the draw, that is exactly the case the live layer and the optional Worker cover.

Any `/result/<today>/<slot>/` page that did not exist in the last build is
written as a temporary `noindex` placeholder on the next build, so the URL
exists while the draw is pending but is kept out of the sitemap. Once the draw
is published, the normal indexable result page replaces it.

---

## 8. How the schedule works

GitHub cron is UTC. The workflow runs:

| IST window | UTC cron |
| --- | --- |
| 12:30–13:25 | `*/5 7 * * *` |
| 13:30–14:10 | `*/15 8 * * *` |
| 17:30–18:25 | `*/5 12 * * *` |
| 18:30–19:10 | `*/15 13 * * *` |
| 19:30–20:25 | `*/5 14 * * *` |
| 20:30–21:10 | `*/15 15 * * *` |

If no draw data or verification changed, the run exits before generating assets
or deploying. That keeps most runs under a minute and avoids pointless deploys.

GitHub's scheduler is best-effort. Runs can start minutes late, and occasionally
hours late when GitHub is under load — on 6 December 2026 one gap lasted nearly
twelve hours. The site handles this in two layers:

1. **`/assets/live.js` (always on).** When a draw has closed but the last build
   still says “awaited”, the browser reads the same official feed the pipeline
   uses and fills in the series, first prize and full 2nd–5th chart in place.
   It only renders data with `status=ok`, the matching date/slot, a valid series
   and a five-digit first prize; anything unexpected is ignored. Visitors see
   the numbers without waiting for a deploy. The next rebuild replaces the
   patched blocks with the normal gazette-verified page.
2. **`worker/refresh-dispatcher` (optional).** A Cloudflare Worker runs every
   five minutes during the IST draw windows and asks GitHub to run
   `refresh.yml` immediately when the site is behind the feed. See section 9.

---

## 9. Optional: punctual rebuilds with a Cloudflare Worker

The client-side live layer fixes what visitors see, but it cannot refresh the
crawler-facing HTML, the sitemap or the result PDFs. The worker closes that gap:
it runs every five minutes, checks the official feed against
`/data/results/<date>.json`, and dispatches `refresh.yml` (with `force=true`)
only during the draw windows and the 04:45–11:45 IST rollover gap, and only
when the deployed site is actually behind or still on yesterday's date.
Outside those windows it does nothing.

The worker is already written in `worker/refresh-dispatcher/` and deploys from
`.github/workflows/deploy-worker.yml`. It stays skipped until the three
repository secrets below exist, so the main deploy is unaffected.

### 9.1 GitHub token for dispatching the workflow

1. GitHub → **Settings** → **Developer settings** → **Personal access tokens**
   → **Fine-grained tokens** → **Generate new token**.
2. Repository access: **Only select repositories** →
   `ipltadka2025-crypto/lotterysambad-help`.
3. Permissions → **Actions: Read and write**. (Metadata: Read is added
   automatically.)
4. Generate, copy the token, then in the site repository go to **Settings** →
   **Secrets and variables** → **Actions** → **New repository secret**:
   `REFRESH_DISPATCH_TOKEN` = the token.

The token is used once to store a Worker secret (`GITHUB_TOKEN`) and is never
written into the site or the repository.

### 9.2 Cloudflare token with Workers permission

The existing `CLOUDFLARE_API_TOKEN` is usually scoped to Pages only. Open
**My Profile → API Tokens**, edit that token, and add:

| Permission | Value |
| --- | --- |
| Account → Workers Scripts | Edit |

Keep the existing Pages permission and account scope. If you prefer a separate
token, replace the `CLOUDFLARE_API_TOKEN` repository secret with the new value;
`CLOUDFLARE_ACCOUNT_ID` stays the same.

### 9.3 Deploy the worker

Push a change under `worker/refresh-dispatcher/**`, or run
**Actions → Deploy refresh dispatcher → Run workflow**. The job:

1. deploys the Worker with Wrangler;
2. stores `REFRESH_DISPATCH_TOKEN` as the Worker's `GITHUB_TOKEN` secret.

The Worker gets a `*.workers.dev` URL (shown in the deploy log). Open it once:

```bash
curl https://lotterysambad-refresh.<your-subdomain>.workers.dev/
```

It returns JSON such as
`{"worker":"lotterysambad-refresh","action":"current"}`. `action` values:

| Value | Meaning |
| --- | --- |
| `idle` | outside the draw/rollover windows |
| `current` | site already matches the feed |
| `waiting` | a refresh run is already queued or running |
| `dispatched` | a fresh run was requested |
| `failed` | GitHub rejected the dispatch (check the token permissions) |

The Worker's schedule is `*/5 * * * *` UTC (Cloudflare cron is always UTC). It
only reasons in IST internally, so no timezone setting is needed. The free plan
includes 100,000 requests/day; 288 cron ticks/day is well inside that.

To change the repo, workflow or site origin, edit the `[vars]` block in
`worker/refresh-dispatcher/wrangler.toml`.

### 9.4 Local deploy without repository secrets

If you would rather not store a Cloudflare API token in GitHub, deploy from a
machine that has the repository:

```bash
cd worker/refresh-dispatcher
npx wrangler login          # browser OAuth, no token to copy
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN   # paste a PAT with Actions: write
```

The deploy prints the `*.workers.dev` URL and confirms the `*/5 * * * *`
schedule. `wrangler login` keeps an OAuth session on that machine, so later
`npx wrangler deploy` runs after editing `src/index.js` do not need a token.
The repository workflow above remains the recommended path once the three
secrets are configured.

---

## 10. Manual deploy (fallback)

If Actions, Cloudflare Pages or FTP is unavailable:

```bash
cd "D:/AI Websites/lotterysambad-help"
python pipeline/fetch_data.py --days 30 --refresh
python pipeline/verify_official.py --days 3
python pipeline/generate_assets.py
node src/build.mjs
node pipeline/check_site.mjs
```

Then either:

- **Cloudflare Pages** → project → **Create deployment** → upload the contents
  of `dist/` (remove `.htaccess` first), or
- **cPanel** → upload the **contents** of `dist/` (not the folder itself) to the
  domain's document root with File Manager or FileZilla, including the hidden
  `.htaccess` file.

---

## 11. Troubleshooting

**Cloudflare deploy fails with `Authentication error` / code 10000**
The API token is invalid or lacks **Account → Cloudflare Pages → Edit**. Create
a new custom token and run `setup-cloudflare.cmd` again.

**Cloudflare deploy fails with `Project not found`**
The `CLOUDFLARE_PROJECT_NAME` variable does not match the Pages project. The
setup script creates `lotterysambad-help`; either create that project in the
dashboard or update the repository variable.

**Custom domain stays `Pending`**
The domain must use Cloudflare nameservers (it already does), and no conflicting
`A`/`CNAME` record may point elsewhere. Open the Pages custom-domain screen and
follow the DNS instructions shown there. Propagation can take a few minutes.

**`pages.dev` works but the real domain shows the old hosting page**
The custom domain is not active yet, or DNS still points to the old cPanel
server. Check **Workers & Pages → project → Custom domains** and the DNS
records for `@` and `www`.

**403 Forbidden after cPanel deploy**
Check that `index.html` is in the document root and that `.htaccess` was
uploaded. Some hosts disallow `Options -Indexes`; remove that block if the error
log points to it.

**500 Internal Server Error**
Usually an `.htaccess` directive the host disallows. Comment out
`Options -Indexes` first, then the `mod_headers` block, and redeploy.

**FTP login fails**
Use the exact username from cPanel (often `user@domain`), the FTP hostname (not
the cPanel URL), and port 21. Try `FTP_PROTOCOL=ftp` and `FTP_SECURITY=loose`.

**TLS certificate error**
Set `FTP_PROTOCOL=ftps` and `FTP_SECURITY=loose` (explicit FTPS on port 21). If
the host instead uses implicit FTPS, set `FTP_PROTOCOL=ftps-legacy` and the port
from cPanel (often 990). `strict` only works when the certificate matches the
hostname — this server's certificate does not, so keep `loose`.

**`AUTH TLS` is refused but plain FTP works**
The host does not offer explicit TLS on port 21. Set `FTP_PROTOCOL=ftp` to keep
the deploy running, or `FTP_PROTOCOL=ftps-legacy` with port 990 if cPanel lists
an implicit FTPS port.

**Site shows old content**
HTML is sent with `max-age=0, must-revalidate`; a hard refresh should update it.
Check that the deploy step actually uploaded `index.html`. For cPanel, confirm
the document root is the folder being synced.

**Wrong folder uploaded**
`FTP_SERVER_DIR` is relative to the FTP login directory. Re-check the table in
section 3.

**Actions cannot push the data commit**
Repository → Settings → Actions → General → Workflow permissions → select
**Read and write permissions**. If `main` is protected, allow the bot to push or
disable the data commit step and keep the data in an artifact instead.

**Today's gazette is still pending**
This is normal for the first few hours after a draw. The site marks the draw
`Published` and retries verification on every scheduled run until the official
PDF appears.

**The site still says “awaited” after the result is out**
The deployed HTML is produced by the last workflow run, so if GitHub's scheduler
is late the static page is late too. The page should still fix itself through
`/assets/live.js`: it reads the official feed directly, at any time after the
draw, and fills the board, ticker, date page, daily page, hubs and the Bengali
home page. Check the browser console for a blocked request to
`lotterysambad.tv` (an extension, DNS filter or corporate proxy can block it).
The live layer only runs on a page built for the current IST date; a page built
yesterday cannot show today's draw until a rollover build runs. For
crawler-facing freshness, set up the Worker in section 9.

**`/result/<today>/<slot>/` shows the live-updates page**
Until a draw is published, the build writes a pending page at that URL (noindex,
excluded from the sitemap). `/assets/live.js` fills it with the official chart
when the feed lands; the next build replaces it with the normal result page.

**Worker dispatch returns `failed` or `waiting` forever**
`failed` almost always means `REFRESH_DISPATCH_TOKEN` lacks **Actions: Read and
write**. `waiting` means a refresh run is already queued; the Worker will
re-check on its next tick. A `401` in the Worker logs means the Worker secret was
not set — rerun the **Deploy refresh dispatcher** workflow.

**Cloudflare Worker deploy fails with authentication error**
The `CLOUDFLARE_API_TOKEN` needs **Account → Workers Scripts → Edit** in
addition to Pages. See section 9.2.
