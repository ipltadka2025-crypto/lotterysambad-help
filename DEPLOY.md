# Deploy LOTTERYSAMBAD.HELP to cPanel

The site is a fully static build in `dist/`. GitHub Actions refreshes the data,
regenerates only the changed result images/PDFs, rebuilds the site, and syncs
`dist/` to cPanel over FTP/FTPS.

```
GitHub schedule (IST draw windows)
  -> fetch feed
  -> OCR-check official gazettes
  -> regenerate changed images/PDFs
  -> build dist/
  -> FTP sync to cPanel
  -> commit refreshed data/draws
```

Nothing in this repository contains FTP credentials. They live in GitHub
Actions secrets.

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

## 2. Create a dedicated FTP account in cPanel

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

## 3. Add GitHub Actions secrets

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
| `FTP_PROTOCOL` | `ftps` | Set to `ftp` if the host does not support explicit FTPS |
| `FTP_SECURITY` | `loose` | Set to `strict` if the host has a valid certificate |
| `FTP_PORT` | `21` | Use the port shown in cPanel's FTP configuration |

> If the first deploy fails with a TLS error, set `FTP_PROTOCOL=ftp` and run the
> workflow again. Plain FTP is less private; prefer FTPS when the host supports
> it.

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

---

## 4. Run the first deploy

Repository → **Actions** → **Refresh results and deploy** → **Run workflow** →
`main` → **Run workflow**.

The first run uploads the full site (685 files, about 80 MB uncompressed).
Later runs upload only changed files (the action keeps a sync-state cache).

Watch for these steps:

- `Fetch results` — pulls the last 30 days from the feed.
- `Verify against official gazettes` — OCR-checks recent draws.
- `Generate result images and PDFs` — only changed dates are rebuilt.
- `Build site` — writes `dist/` with 133 pages.
- `Deploy to cPanel` — FTP sync.
- `Commit refreshed data` — persists verification state for the next run.

If `Deploy to cPanel` is skipped, one of the four required secrets is missing.
The workflow logs a warning listing exactly which ones are missing.

---

## 5. Point the domain at cPanel

The domain's DNS is managed outside this project. In the DNS control panel:

| Type | Name | Value |
| --- | --- | --- |
| `A` | `@` | cPanel server IPv4 address |
| `A` | `www` | cPanel server IPv4 address (or CNAME to `@`) |
| `AAAA` | `@` | cPanel IPv6 address, only if the host provides one |

Keep existing `MX`/TXT records if the domain also handles email.

Then in cPanel:

1. **Domains** → confirm `lotterysambad.help` is added and its document root
   matches `FTP_SERVER_DIR`.
2. **SSL/TLS Status** → **Run AutoSSL** for the domain and `www`.
3. Wait until `https://lotterysambad.help` loads without a certificate warning.

The generated `.htaccess` redirects `http://` and `www.` to
`https://lotterysambad.help`. If AutoSSL has not issued a certificate yet,
comment out the `http -> https` block in `src/build.mjs` (the `.htaccess`
template), rebuild, and deploy; re-enable it once HTTPS works.

### Existing files in `public_html`

The FTP sync does not delete unrelated files by default. If the directory has an
old site, back it up and clear it before the first deploy so old `index.html` or
`.htaccess` files do not conflict.

---

## 6. Verify the deployment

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

---

## 7. How the schedule works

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
or deploying. That keeps most runs under a minute and avoids pointless FTP
traffic.

GitHub's scheduler can be delayed by a few minutes at busy times. If exact
minute-level publishing is critical, add a tiny VPS cron that calls the GitHub
`workflow_dispatch` API at 13:05, 18:05 and 20:05 IST; the workflow itself stays
the same.

---

## 8. Manual deploy (fallback)

If Actions or FTP is unavailable:

```bash
cd "D:/AI Websites/lotterysambad-help"
python pipeline/fetch_data.py --days 30 --refresh
python pipeline/verify_official.py --days 3
python pipeline/generate_assets.py
node src/build.mjs
node pipeline/check_site.mjs
```

Then upload the **contents** of `dist/` (not the folder itself) to the domain's
document root with cPanel File Manager or FileZilla. Include the hidden
`.htaccess` file.

---

## 9. Troubleshooting

**403 Forbidden after deploy**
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
Set `FTP_PROTOCOL=ftps` and `FTP_SECURITY=loose`; if the server uses implicit
FTPS, set `FTP_PROTOCOL=ftps-legacy` and the port from cPanel (often 990).

**Site shows old content**
HTML is sent with `max-age=0, must-revalidate`; a hard refresh should update it.
Check that the deploy step actually uploaded `index.html` and that cPanel's
document root is the folder being synced.

**Wrong folder uploaded**
`FTP_SERVER_DIR` is relative to the FTP login directory. Re-check the table in
section 2.

**Actions cannot push the data commit**
Repository → Settings → Actions → General → Workflow permissions → select
**Read and write permissions**. If `main` is protected, allow the bot to push or
disable the data commit step and keep the data in an artifact instead.

**Today's gazette is still pending**
This is normal for the first few hours after a draw. The site marks the draw
`Published` and retries verification on every scheduled run until the official
PDF appears.
