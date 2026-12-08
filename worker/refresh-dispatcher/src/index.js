/**
 * Lottery Sambad refresh dispatcher.
 *
 * GitHub's scheduled workflows are best-effort and can start hours late. This
 * Worker runs every five minutes, checks only during the IST draw windows, and
 * asks GitHub to run refresh.yml when the live site is behind the official
 * feed. It is deliberately conservative:
 *
 *   - no request at all outside the draw / rollover windows;
 *   - no dispatch when the site already carries the published result;
 *   - no duplicate dispatch while another refresh run is queued or running.
 *
 * Secrets:
 *   GITHUB_TOKEN  fine-grained PAT with "Actions: read and write" on the repo
 *
 * Vars (wrangler.toml):
 *   GITHUB_REPO, WORKFLOW_FILE, SITE_ORIGIN
 */

const IST_OFFSET_MINUTES = 330;
const SLOTS = {
  "1pm": { label: "1 PM", draw: 13 * 60 },
  "6pm": { label: "6 PM", draw: 18 * 60 },
  "8pm": { label: "8 PM", draw: 20 * 60 },
};
const FEED = "https://lotterysambad.tv/wp-content/uploads/sambad-json";
const RESULT_WINDOW_MINUTES = 180;
// A run that stays queued for this long is orphaned by GitHub's scheduler. It
// must not block every later dispatch: that is exactly how the 1 PM result on
// 2026-12-08 stayed unbuilt for hours.
const STALE_QUEUED_MINUTES = 15;
const STALE_RUNNING_MINUTES = 50;

const json = (value, status = 200) =>
  new Response(JSON.stringify(value, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function istParts(date = new Date()) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  const iso = shifted.toISOString();
  return {
    date: iso.slice(0, 10),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

async function getJson(url, { headers = {}, timeout = 9000 } = {}) {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) return { ok: false, status: response.status, data: null };
    return { ok: true, status: response.status, data: await response.json() };
  } catch (error) {
    return { ok: false, status: 0, data: null, error: String(error) };
  }
}

function validDraw(raw, slot, date) {
  if (!raw || raw.status !== "ok") return null;
  if (String(raw.slot).toLowerCase() !== slot || String(raw.date) !== date) return null;
  const series = String(raw.series || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  const first = String(raw["1st"] || "").replace(/\D/g, "");
  if (!/^\d{2}[A-Z]$/.test(series) || !/^\d{5}$/.test(first)) return null;
  return { series, first };
}

function needsResultRefresh(siteDraw, upstream) {
  if (!siteDraw) return true;
  return (
    String(siteDraw.series || "").toUpperCase() !== upstream.series ||
    String(siteDraw.first || "") !== upstream.first
  );
}

function isActiveRun(run, now) {
  if (!["queued", "in_progress", "waiting", "requested", "pending"].includes(run.status)) {
    return false;
  }
  const createdAt = Date.parse(run.created_at || "");
  if (!Number.isFinite(createdAt)) return false;
  const ageMinutes = (now.getTime() - createdAt) / 60000;
  if (run.status === "in_progress") return ageMinutes < STALE_RUNNING_MINUTES;
  return ageMinutes < STALE_QUEUED_MINUTES;
}

async function activeRun(env, headers, now) {
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}/runs?per_page=10`;
  const { ok, data } = await getJson(url, { headers });
  if (!ok || !Array.isArray(data?.workflow_runs)) return false;
  return data.workflow_runs.some((run) => isActiveRun(run, now));
}

async function dispatch(env, headers, reason) {
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}/dispatches`;
  const response = await fetch(url, {
    method: "POST",
    headers,
    // REST inputs are strings; the workflow declares `force` as boolean and
    // GitHub coerces "true" to a real boolean in the inputs context.
    body: JSON.stringify({ ref: "main", inputs: { force: "true" } }),
    signal: AbortSignal.timeout(9000),
  });
  console.log(
    JSON.stringify({
      event: "dispatch",
      ok: response.ok,
      status: response.status,
      reason,
    }),
  );
  return response.ok;
}

async function run(env, now = new Date()) {
  const { date, minutes } = istParts(now);

  const dueSlots = Object.entries(SLOTS)
    .filter(([, meta]) => minutes >= meta.draw + 2 && minutes <= meta.draw + RESULT_WINDOW_MINUTES)
    .map(([slot]) => slot);
  // Midnight rollover, then the whole late-morning gap before the 1 PM draw.
  // On a normal day the site date is already current, so this only costs two
  // cheap reads and never dispatches.
  const rollover =
    (minutes >= 0 && minutes <= 45) ||
    (minutes >= 4 * 60 + 45 && minutes <= 11 * 60 + 45);

  if (!dueSlots.length && !rollover) {
    return { action: "idle", reason: "outside IST draw windows", date, minutes };
  }

  if (!env.GITHUB_TOKEN) {
    console.log(JSON.stringify({ event: "error", reason: "GITHUB_TOKEN is not set" }));
    return { action: "error", reason: "GITHUB_TOKEN is not set" };
  }

  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "lotterysambad-refresh-dispatcher",
    "Content-Type": "application/json",
  };

  const siteUrl = `${env.SITE_ORIGIN}/data/latest.json?ts=${Date.now()}`;
  const site = await getJson(siteUrl, { headers: { Accept: "application/json" }, timeout: 8000 });
  const siteDate = site.ok ? String(site.data?.date || "") : "";
  const reasons = [];

  if (rollover && siteDate !== date) {
    reasons.push(`rollover: site date ${siteDate || "unknown"} != IST date ${date}`);
  }

  if (dueSlots.length) {
    const siteResult = await getJson(
      `${env.SITE_ORIGIN}/data/results/${date}.json?ts=${Date.now()}`,
      { headers: { Accept: "application/json" }, timeout: 8000 },
    );
    const siteSlots = siteResult.ok ? siteResult.data?.slots || {} : {};

    for (const slot of dueSlots) {
      const upstreamResult = await getJson(`${FEED}/${slot}-${date}.json?ts=${Date.now()}`, {
        headers: { Accept: "application/json" },
        timeout: 8000,
      });
      const upstream = upstreamResult.ok
        ? validDraw(upstreamResult.data, slot, date)
        : null;
      if (!upstream) continue;
      if (needsResultRefresh(siteSlots[slot], upstream)) {
        reasons.push(`${slot}: site is behind the official feed`);
      }
    }
  }

  if (!reasons.length) {
    return { action: "current", reason: "site already carries the published data", date, minutes };
  }

  if (await activeRun(env, headers, now)) {
    return { action: "waiting", reason: "a refresh run is already active", date, minutes };
  }

  const ok = await dispatch(env, headers, reasons.join("; "));
  return { action: ok ? "dispatched" : "failed", reason: reasons.join("; "), date, minutes };
}

export default {
  async scheduled(controller, env, ctx) {
    const now = controller?.scheduledTime ? new Date(controller.scheduledTime) : new Date();
    ctx.waitUntil(
      run(env, now).catch((error) => {
        console.log(JSON.stringify({ event: "error", message: String(error) }));
      }),
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/" && url.pathname !== "/health") {
      return json({ error: "not found" }, 404);
    }
    const result = await run(env);
    return json({ worker: "lotterysambad-refresh", ...result });
  },
};
