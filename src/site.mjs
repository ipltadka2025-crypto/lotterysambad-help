#!/usr/bin/env node
/**
 * LOTTERYSAMBAD.HELP static site builder.
 * No framework, no runtime dependencies. Reads /data and /assets, writes /dist.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SRC = path.join(ROOT, "src");
const STATIC = path.join(SRC, "static");
const DATA = path.join(ROOT, "data");
const ASSETS = path.join(ROOT, "assets");

/** Short content hash so a rebuilt stylesheet or script never serves stale. */
function staticVer(file) {
  try {
    return crypto.createHash("sha1").update(fs.readFileSync(path.join(STATIC, "assets", file))).digest("hex").slice(0, 8);
  } catch {
    return "1";
  }
}
const CSS_VER = staticVer("site.css");
const JS_VER = staticVer("site.js");
const LIVE_VER = staticVer("live.js");
const OLD_VER = staticVer("old-results.js");

const SITE = "https://lotterysambad.help";
const SITE_NAME = "LOTTERYSAMBAD.HELP";
const EMAIL = "contact@lotterysambad.help";
const SLOTS = ["1pm", "6pm", "8pm"];
const SLOT = {
  "1pm": { label: "1 PM", state: "Nagaland", accent: "--1pm", accentInk: "--1pm-ink", onFill: "--1pm-on", time: "1:00 PM", time24: "13:00", result: "1:15–1:45 PM" },
  "6pm": { label: "6 PM", state: "Sikkim", accent: "--6pm", accentInk: "--6pm-ink", onFill: "--6pm-on", time: "6:00 PM", time24: "18:00", result: "6:15–6:45 PM" },
  "8pm": { label: "8 PM", state: "Nagaland", accent: "--8pm", accentInk: "--8pm-ink", onFill: "--8pm-on", time: "8:00 PM", time24: "20:00", result: "8:15–8:45 PM" },
};
const AMOUNTS = {
  "1st": "₹1,00,00,000",
  consolation: "₹1,000",
  "2nd": "₹10,000",
  "3rd": "₹500",
  "4th": "₹250",
  "5th": "₹120",
};
const PRIZE_ROWS = [
  ["1st", "1 winner", "All 5 digits + series", "₹1,00,00,000"],
  ["Consolation", "Other series", "Same 5 digits as 1st prize", "₹1,000"],
  ["2nd", "10 winners", "All 5 digits", "₹10,000"],
  ["3rd", "10 winners", "Last 4 digits", "₹500"],
  ["4th", "10 winners", "Last 4 digits", "₹250"],
  ["5th", "100 winners", "Last 4 digits", "₹120"],
];

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const readJson = (rel) => JSON.parse(read(rel));
const exists = (p) => fs.existsSync(p);

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function attr(value) {
  return esc(value);
}

function inr(n) {
  return "₹" + Number(n).toLocaleString("en-IN");
}

function titleCase(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function displayName(draw) {
  const raw = draw.displayName || draw.drawName || "";
  if (/^dear\s/i.test(raw)) return titleCase(raw);
  return "Dear " + titleCase(raw);
}

function shortName(draw) {
  return displayName(draw).replace(/^Dear\s+/i, "");
}

function ddmmyyyy(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

/* The calendar date in IST, regardless of the build machine's clock zone. */
function istDateString(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function shiftIsoDate(iso, days) {
  const d = new Date(`${iso}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + days);
  return istDateString(d);
}

function prettyDate(iso) {
  const d = new Date(`${iso}T12:00:00+05:30`);
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function shortDate(iso) {
  const d = new Date(`${iso}T12:00:00+05:30`);
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function weekdayOf(iso) {
  return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  });
}

function timeLabel(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return (
    d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

function isoAt(iso, time) {
  return `${iso}T${time}:00+05:30`;
}

function pct(part, total) {
  if (!total) return "0%";
  return Math.round((part / total) * 100) + "%";
}

function canonical(p) {
  return SITE + (p === "/" ? "/" : p);
}

/**
 * Trim SERP metadata to the width Google actually renders. Titles and
 * descriptions are generated from live draw data, so a long scheme name can
 * push an otherwise good template over the limit. Prefer a clean separator
 * (" — ", " | ") when one falls in the last half of the string.
 */
function fitMeta(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const window = text.slice(0, max);
  const separator = Math.max(
    window.lastIndexOf(" — "),
    window.lastIndexOf(" | "),
    window.lastIndexOf(" - "),
  );
  if (separator >= Math.floor(max * 0.55)) {
    return window.slice(0, separator).trim();
  }
  const space = window.lastIndexOf(" ");
  const cut =
    space >= Math.floor(max * 0.65)
      ? window.slice(0, space)
      : window.slice(0, max - 1);
  return cut.trim().replace(/[.,;:!?\-–—]$/, "") + "…";
}

/**
 * The official gazette PDF for today's draw is uploaded hours after the feed
 * result. Linking it before it exists sends peak-hour traffic to a 404, so only
 * expose it for past dates or once the OCR verification has passed.
 */
function officialPdfUrl(draw, date) {
  if (!draw?.officialPdf) return "";
  if (date === TARGET_DATE && !draw.verified) return "";
  return draw.officialPdf;
}

function assetPaths(iso, slot) {
  const stem = `lottery-sambad-${slot}-${ddmmyyyy(iso)}`;
  return {
    stem,
    png: `/assets/results/${iso}/${stem}.png`,
    webp: `/assets/results/${iso}/${stem}.webp`,
    thumb: `/assets/results/${iso}/${stem}-thumb.webp`,
    pdf: `/assets/results/${iso}/${stem}.pdf`,
    og: `/assets/og/${stem}.png`,
    dailyPdf: `/assets/results/${iso}/lottery-sambad-results-${ddmmyyyy(iso)}.pdf`,
  };
}

function slotStyle(slot) {
  const meta = SLOT[slot];
  const accent = meta?.accent || "--gold";
  const ink = meta?.accentInk || accent;
  const on = meta?.onFill || "--on-gold";
  return `--accent: var(${accent}); --accent-ink: var(${ink}); --accent-on: var(${on})`;
}

function statusBadge(draw, { compact = false, live = false } = {}) {
  if (!draw) {
    return `<span class="status awaiting"><span class="dot"></span>Awaiting</span>`;
  }
  if (compact && live) {
    const note = draw.verified
      ? "Result published and gazette verified"
      : "Result published, gazette verification pending";
    return `<span class="status live" title="${note}" data-live-badge><span class="pulse-dot"></span>Live</span>`;
  }
  if (draw.verified) {
    return `<span class="status verified" title="Series, first prize and second-prize numbers found in the official gazette"><span class="dot"></span>${compact ? "Verified" : "Gazette verified"}</span>`;
  }
  const reason = draw.verification?.reason || "";
  if (/not available|not published/i.test(reason)) {
    return `<span class="status pending" title="Result published; gazette verification pending"><span class="dot"></span>${compact ? "Published" : "Published · verify pending"}</span>`;
  }
  return `<span class="status pending" title="We are cross-checking this result against the official gazette"><span class="dot"></span>${compact ? "Published" : "Published · checking"}</span>`;
}

function verificationSummary(draw) {
  const v = draw?.verification;
  if (!v) return "";
  const parts = [];
  if (v.seriesMatch) parts.push("series");
  if (v.firstMatch) parts.push("1st prize");
  if (v.secondMatches != null) parts.push(`${v.secondMatches}/${v.secondTotal} 2nd prizes`);
  if (v.fourMatches != null) parts.push(`${v.fourMatches}/${v.fourTotal} 4-digit numbers`);
  return parts.join(" · ");
}

/* ------------------------------------------------------------------ */
/* icons                                                               */
/* ------------------------------------------------------------------ */

const ICON_PATHS = {
  ticket: '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5Z"/><path d="M13 7v10"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  shield: '<path d="M12 3 5 6v6c0 4.2 2.9 7.8 7 9 4.1-1.2 7-4.8 7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h2.5a1.5 1.5 0 0 1 0 3H8v-3Zm0 3v3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
  whatsapp: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.5a8.4 8.4 0 1 1 15.5-4.4Z"/><path d="M8.8 7.9c.3-.1.7 0 .9.3l.9 1.5c.1.2.1.5 0 .7l-.5.7c-.1.2-.1.4 0 .6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6 0l.7-.5c.2-.1.5-.1.7 0l1.5.9c.3.2.4.6.3.9-.3.8-1 1.4-1.8 1.6-.6.1-1.4.1-2.5-.3-1.6-.6-3.1-1.9-4-3.5-.6-1.1-.8-2.1-.7-2.9.1-.8.7-1.5 1.5-1.8Z"/>',
  telegram: '<path d="m21 4-3.5 16-5.2-4.2L21 4Z"/><path d="M21 4 3.5 10.5l4.5 1.5L21 4Z"/><path d="m8 12 1.5 5.5 2.8-1.7"/>',
  x: '<path d="M4 4l16 16M20 4 4 20"/>',
  facebook: '<path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v3H6v4h3v6h4v-6h3l1-4h-4V9c0-.6.4-1 1-1Z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  external: '<path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  alert: '<path d="M12 3 2.5 20h19Z"/><path d="M12 9v5"/><path d="M12 17.5v.1"/>',
  spark: '<path d="m12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1Z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
  play: '<path d="m9 6 9 6-9 6Z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5Z"/><path d="M4 17.5h16"/><path d="M8 7h8M8 11h6"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18"/><path d="M12 8c-1.5 0-4-.5-4-2.5S10.5 3 12 8Zm0 0c1.5 0 4-.5 4-2.5S13.5 3 12 8Z"/>',
};

function icon(name, cls = "") {
  const paths = ICON_PATHS[name] || ICON_PATHS.info;
  return `<svg${cls ? ` class="${cls}"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/* ------------------------------------------------------------------ */
/* data                                                                */
/* ------------------------------------------------------------------ */

const index = readJson("data/index.json");
const latest = exists(path.join(DATA, "latest.json"))
  ? readJson("data/latest.json")
  : {};
const DATES = index.dates.map((d) => d.date);
const RECORDS = new Map();
for (const date of DATES) {
  const file = path.join(DATA, "draws", `${date}.json`);
  if (exists(file)) RECORDS.set(date, JSON.parse(fs.readFileSync(file, "utf8")));
}
const LATEST_DATE = DATES.find((d) => RECORDS.get(d)?.slotCount > 0) || DATES[0];
const LATEST_RECORD = RECORDS.get(LATEST_DATE);
const LATEST_BY_SLOT = Object.fromEntries(
  SLOTS.map((s) => [s, DATES.find((d) => RECORDS.get(d)?.slots?.[s]) || null]),
);
// The calendar date is not the newest data date. Keep them separate so a
// midnight rebuild never presents yesterday's file as today's result.
const TODAY = istDateString();
const TODAY_RECORD = RECORDS.get(TODAY) || null;

/*
 * Evergreen hubs (/1pm/, /6pm/, /8pm/, /yesterday/, /daily/) date themselves
 * from the IST calendar, not from the newest data file. That way the nightly
 * rebuild at 00:05 IST flips "today" to the new date even before the first
 * draw has been published, and the page never shows a stale date in its title.
 */
const TARGET_DATE = istDateString();
const TARGET_RECORD = RECORDS.get(TARGET_DATE) || null;
const TARGET_SLOTS = TARGET_RECORD ? SLOTS.filter((s) => TARGET_RECORD.slots?.[s]) : [];
const YESTERDAY_DATE = shiftIsoDate(TARGET_DATE, -1);
/*
 * The archive used to stop at 30 days. That cap hid the backfilled long tail
 * from the build, so the window now follows the data we actually hold. The
 * nightly fetch keeps 30 days fresh; older dates stay published as they are.
 */
const ARCHIVE_DATES = DATES;
const LAST7 = DATES.slice(0, 7);
const VERIFIED_TOTAL = [...RECORDS.values()].reduce(
  (n, r) => n + Object.values(r.slots).filter((d) => d.verified).length,
  0
);
const DRAW_TOTAL = [...RECORDS.values()].reduce((n, r) => n + Object.keys(r.slots).length, 0);

const STATS = buildStats();

function buildStats() {
  const four = new Map();
  const five = new Map();
  const firsts = new Map();
  const lastDigit = Array.from({ length: 10 }, () => 0);
  const slotCounts = Object.fromEntries(SLOTS.map((s) => [s, { draws: 0, verified: 0 }]));
  let numbers = 0;

  DATES.forEach((date, di) => {
    const record = RECORDS.get(date);
    if (!record) return;
    SLOTS.forEach((slot, si) => {
      const draw = record.slots[slot];
      if (!draw) return;
      slotCounts[slot].draws += 1;
      if (draw.verified) slotCounts[slot].verified += 1;
      const first = draw.first || "";
      if (/^\d{5}$/.test(first)) {
        lastDigit[Number(first[4])] += 1;
        if (!firsts.has(first)) firsts.set(first, []);
        firsts.get(first).push([di, si, draw.series || ""]);
      }
      for (const n of draw.prizes?.["2nd"] || []) {
        numbers += 1;
        if (!five.has(n)) five.set(n, []);
        five.get(n).push([di, si, 1]);
      }
      for (const tier of ["3rd", "4th", "5th"]) {
        for (const n of draw.prizes?.[tier] || []) {
          numbers += 1;
          if (!four.has(n)) four.set(n, []);
          four.get(n).push([di, si, tier === "3rd" ? 0 : tier === "4th" ? 1 : 2]);
        }
      }
    });
  });

  const top4 = [...four.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([n, hits]) => ({ n, count: hits.length }));

  return {
    generatedAt: new Date().toISOString(),
    draws: DRAW_TOTAL,
    verified: VERIFIED_TOTAL,
    numbers,
    dates: DATES,
    slots: ["1pm", "6pm", "8pm"],
    tiers: ["3rd", "4th", "5th"],
    four: Object.fromEntries(four),
    five: Object.fromEntries(five),
    firsts: Object.fromEntries(firsts),
    top4,
    lastDigit,
    slotCounts,
  };
}

/* ------------------------------------------------------------------ */
/* layout                                                              */
/* ------------------------------------------------------------------ */

function navItems(lang = "en") {
  if (lang === "bn") {
    return [
      ["/1pm/", "১টা"],
      ["/6pm/", "৬টা"],
      ["/8pm/", "৮টা"],
      ["/yesterday/", "গতকাল"],
      ["/results/", "পুরোনো ফলাফল"],
      ["/daily/", "দৈনিক"],
    ];
  }
  return [
    ["/1pm/", "1 PM"],
    ["/6pm/", "6 PM"],
    ["/8pm/", "8 PM"],
    ["/yesterday/", "Yesterday"],
    ["/results/", "Old Result"],
    ["/daily/", "Daily"],
  ];
}

function header(lang = "en", active = "") {
  const items = navItems(lang)
    .map(
      ([href, label]) =>
        `<a href="${href}"${active === href ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");
  const cta = lang === "bn" ? "টিকিট চেক করুন" : "Check ticket";
  const langSwitch =
    lang === "bn"
      ? `<a href="/" hreflang="en" lang="en">English</a>`
      : `<a href="/bn/" hreflang="bn" lang="bn">বাংলা</a>`;
  return `
<div class="topbar" role="region" aria-label="Site status">
  <div class="wrap topbar-in">
    <div class="topbar-left">
      <span class="live-dot"></span>
      <span><strong>Data through ${esc(prettyDate(LATEST_DATE))}</strong></span>
    </div>
    <div class="topbar-right">
      <a href="/about/#sources">Official sources</a>
      <a href="/about/#methodology">Methodology</a>
      ${langSwitch}
    </div>
  </div>
</div>
<header class="masthead" data-masthead>
  <div class="wrap masthead-in">
    <a class="brand" href="${lang === "bn" ? "/bn/" : "/"}">
      <svg class="brand-mark" viewBox="0 0 46 32" aria-hidden="true">
        <rect x="1" y="1" width="44" height="30" rx="7" fill="#E9B949"/>
        <circle cx="1" cy="16" r="5.5" fill="#07110E"/>
        <circle cx="45" cy="16" r="5.5" fill="#07110E"/>
        <text x="23" y="21" text-anchor="middle" font-family="Sora, sans-serif" font-size="11" font-weight="800" fill="#07110E">LS</text>
      </svg>
      <span class="brand-name"><b>LOTTERYSAMBAD</b><span>.HELP</span></span>
    </a>
    <nav class="nav" aria-label="${lang === "bn" ? "প্রধান মেনু" : "Primary"}">
      ${items}
      <a class="nav-cta" href="/checker/">${cta}</a>
    </nav>
    <button class="theme-btn" type="button" data-theme-toggle aria-label="Switch to dark theme" aria-pressed="false" title="Light / dark theme">
      <span class="t-moon">${icon("moon")}</span><span class="t-sun">${icon("sun")}</span>
    </button>
    <button class="menu-btn" type="button" data-menu-open aria-label="Open menu" aria-expanded="false" aria-controls="drawer">
      ${icon("menu")}
    </button>
  </div>
</header>
<div class="drawer" id="drawer" data-drawer aria-hidden="true">
  <div class="drawer-scrim" data-menu-close></div>
  <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">
    <button class="drawer-close" type="button" data-menu-close aria-label="Close menu">×</button>
    ${navItems(lang)
      .map(([href, label]) => `<a href="${href}">${label}</a>`)
      .join("")}
    <a href="/checker/">${cta}</a>
    <a href="${lang === "bn" ? "/" : "/bn/"}">${lang === "bn" ? "English" : "বাংলা"}</a>
  </div>
</div>`;
}

function footer(lang = "en") {
  const bn = lang === "bn";
  return `
<footer class="footer">
  <div class="wrap">
    <div class="footer-main">
      <div class="footer-brand">
        <a class="brand" href="${bn ? "/bn/" : "/"}">
          <svg class="brand-mark" viewBox="0 0 46 32" aria-hidden="true">
            <rect x="1" y="1" width="44" height="30" rx="7" fill="#E9B949"/>
            <circle cx="1" cy="16" r="5.5" fill="#07110E"/>
            <circle cx="45" cy="16" r="5.5" fill="#07110E"/>
            <text x="23" y="21" text-anchor="middle" font-family="Sora, sans-serif" font-size="11" font-weight="800" fill="#07110E">LS</text>
          </svg>
          <span class="brand-name"><b>LOTTERYSAMBAD</b><span>.HELP</span></span>
        </a>
        <p>${bn ? "নাগাল্যান্ড ও সিকিম স্টেট লটারির দৈনিক ফলাফল — অফিসিয়াল গেজেটের সঙ্গে যাচাই করা, ছবি ও PDF সহ।" : "Independent, gazette-verified results for the Nagaland and Sikkim state lotteries — with full prize tables, free result images and PDFs."}</p>
        <div class="pill-row" style="margin-top:16px">
          <span class="pill">${icon("shield")} Gazette verified</span>
          <span class="pill">${icon("lock")} No signup</span>
          <span class="pill">${icon("download")} Free downloads</span>
        </div>
      </div>
      <div>
        <h2>${bn ? "রেজাল্ট" : "Results"}</h2>
        <div class="footer-links">
          <a href="/">${bn ? "আজকের ফলাফল" : "Today’s results"}</a>
          ${SLOTS.map((s) => `<a href="/${s}/">${SLOT[s].label} ${bn ? "রেজাল্ট" : "result"}</a>`).join("")}
          <a href="/yesterday/">${bn ? "গতকালের ফলাফল" : "Yesterday"}</a>
          <a href="/daily/">${bn ? "দৈনিক আপডেট" : "Daily update"}</a>
          <a href="/results/">${bn ? "পুরোনো ফলাফল" : "Old results"}</a>
        </div>
      </div>
      <div>
        <h2>${bn ? "টুলস" : "Tools"}</h2>
        <div class="footer-links">
          <a href="/checker/">${bn ? "টিকিট চেকার" : "Ticket checker"}</a>
          <a href="/statistics/">${bn ? "নম্বর পরিসংখ্যান" : "Number statistics"}</a>
          <a href="/how-to-check/">${bn ? "কীভাবে যাচাই করবেন" : "How to check"}</a>
          <a href="/faq/">${bn ? "প্রশ্নোত্তর" : "FAQ"}</a>
        </div>
      </div>
      <div>
        <h2>${bn ? "সাইট" : "Site"}</h2>
        <div class="footer-links">
          <a href="/about/">${bn ? "আমাদের সম্পর্কে" : "About & methodology"}</a>
          <a href="/blog/">${bn ? "গাইড ও ব্লগ" : "Guides & blog"}</a>
          <a href="/contact/">${bn ? "যোগাযোগ" : "Contact"}</a>
          <a href="/disclaimer/">${bn ? "ডিসক্লেইমার" : "Disclaimer"}</a>
          <a href="/privacy/">${bn ? "প্রাইভেসি" : "Privacy"}</a>
          <a href="/terms/">${bn ? "শর্তাবলী" : "Terms"}</a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <p><strong>${SITE_NAME}</strong> is an independent result archive. We are not affiliated with, endorsed by, or operated by the Nagaland State Lotteries, Sikkim State Lotteries, or any government body. We do not sell lottery tickets and never ask for money to release a prize. Results are transcribed from official gazettes and provided for information only — always confirm with the official source. Lottery participation is restricted to adults 18+ and is prohibited in several Indian states. Play responsibly.</p>
      <p class="footer-updated">Results through ${esc(prettyDate(LATEST_DATE))} · Page built ${esc(timeLabel(STATS.generatedAt))} · Archive covers ${ARCHIVE_DATES.length} dates · <a href="/blog/">Guides updated 4 December 2026</a></p>
      <span class="age-badge">18+</span>
    </div>
  </div>
</footer>
<div class="toast" data-toast role="status" aria-live="polite"></div>
<canvas class="confetti-canvas" data-confetti aria-hidden="true"></canvas>`;
}

const DEFAULT_KEYWORDS = [
  "lottery sambad",
  "lottery sambad result",
  "lottery sambad result today",
  "lottery sambad 1pm result",
  "lottery sambad 6pm result",
  "lottery sambad 8pm result",
  "lottery sambad old results",
  "lottery sambad result 2026",
  "lottery sambad ticket checker",
  "lottery sambad winning numbers",
  "lottery sambad prize list",
  "lottery sambad 1 pm nagaland",
  "lottery sambad 6 pm sikkim",
  "lottery sambad 8 pm nagaland",
  "dear lottery result today",
  "dear lottery 1pm result",
  "dear lottery 6pm result",
  "dear lottery 8pm result",
  "nagaland state lottery result",
  "sikkim state lottery result",
  "nagaland lottery result today",
  "sikkim lottery result today",
  "lottery result today",
  "today lottery result",
  "lottery sambad live result",
  "lottery sambad result pdf",
  "lottery sambad result image",
  "lottery sambad gazette",
  "lottery sambad verification",
  "lottery sambad 30 day archive",
  "lottery sambad result date wise",
  "lottery sambad first prize",
  "lottery sambad second prize",
  "lottery sambad consolation prize",
  "lottery sambad series number",
  "lottery sambad result time",
  "lottery sambad thursday result",
  "lottery sambad result today 1pm 6pm 8pm",
  "lottery sambad result today live",
  "lottery sambad result today nagaland sikkim",
  "lottery sambad result today 2026",
  "lottery sambad result yesterday",
  "lottery sambad result archive",
  "lottery sambad old result",
  "lottery sambad old result 2026",
  "lottery sambad previous result",
  "dear lottery old result",
  "lottery sambad old result image",
  "lottery sambad old result pdf",
  "lottery sambad result check",
  "lottery sambad ticket check",
  "lottery sambad prize claim",
  "lottery sambad tax",
  "lottery sambad guides",
];

function bottomNav(lang = "en", pagePath = "/") {
  const bn = lang === "bn";
  const items = [
    ["/", bn ? "আজ" : "Today", "spark"],
    ["/1pm/", bn ? "১টা" : "1 PM", "sun"],
    ["/6pm/", bn ? "৬টা" : "6 PM", "clock"],
    ["/8pm/", bn ? "৮টা" : "8 PM", "moon"],
  ];
  const isActive = (href) =>
    href === "/" ? pagePath === "/" || pagePath === "/bn/" : pagePath.startsWith(href);
  return `<nav class="bottom-nav" aria-label="${bn ? "দ্রুত নেভিগেশন" : "Quick navigation"}">
    ${items
      .map(
        ([href, label, iconName]) =>
          `<a href="${href}"${isActive(href) ? ' class="active" aria-current="page"' : ""}>${icon(iconName)}<span>${label}</span></a>`,
      )
      .join("")}
    <button type="button" data-menu-open aria-label="${bn ? "আরও মেনু" : "More menu"}" aria-expanded="false" aria-controls="drawer">${icon("menu")}<span>${bn ? "আরও" : "More"}</span></button>
  </nav>`;
}

function layout({
  lang = "en",
  title,
  description,
  path: pagePath,
  body,
  ogImage = "/assets/og/default.png",
  ogType = "website",
  jsonLd = [],
  noindex = false,
  active = "",
  preload = [],
  keywords = [],
  article = null,
  modified = null,
  scripts = "",
}) {
  const url = canonical(pagePath);
  const og = ogImage.startsWith("http") ? ogImage : SITE + ogImage;
  const metaTitle = fitMeta(title, 60);
  const metaDescription = fitMeta(description, 155);
  const keywordList = [...new Set([...DEFAULT_KEYWORDS, ...keywords])].join(", ");
  const modifiedTime = article?.modified || modified;
  const articleMeta = [
    article ? `<meta property="article:published_time" content="${attr(article.published)}">` : "",
    modifiedTime ? `<meta property="article:modified_time" content="${attr(modifiedTime)}">` : "",
    modifiedTime ? `<meta property="og:updated_time" content="${attr(modifiedTime)}">` : "",
    article ? `<meta property="article:section" content="${attr(article.section || "Lottery results")}">` : "",
    article ? (article.tags || []).slice(0, 8).map((tag) => `<meta property="article:tag" content="${attr(tag)}">`).join("\n") : "",
  ]
    .filter(Boolean)
    .join("\n");
  const schema = jsonLd.length
    ? `<script type="application/ld+json">${JSON.stringify(
        jsonLd.length === 1 ? jsonLd[0] : { "@context": "https://schema.org", "@graph": jsonLd },
      ).replaceAll("<", "\\u003c")}</script>`
    : "";
  const preloads = preload
    .map((entry) => {
      const f = typeof entry === "string" ? { href: entry, as: "font", type: "font/woff2" } : entry;
      const type = f.type ? ` type="${attr(f.type)}"` : "";
      const priority = f.as === "image" ? ` fetchpriority="${attr(f.fetchpriority || "high")}"` : "";
      const crossorigin = f.as === "font" || f.crossorigin ? " crossorigin" : "";
      return `<link rel="preload" href="${attr(f.href)}" as="${attr(f.as || "font")}"${type}${priority}${crossorigin}>`;
    })
    .join("\n");
  const altLinks =
    pagePath === "/"
      ? `<link rel="alternate" hreflang="en-IN" href="${url}"><link rel="alternate" hreflang="bn-IN" href="${SITE}/bn/"><link rel="alternate" hreflang="x-default" href="${SITE}/">`
      : pagePath === "/bn/"
        ? `<link rel="alternate" hreflang="bn-IN" href="${url}"><link rel="alternate" hreflang="en-IN" href="${SITE}/"><link rel="alternate" hreflang="x-default" href="${SITE}/">`
        : "";
  const htmlLang = lang === "bn" ? "bn-IN" : "en-IN";
  return `<!doctype html>
<html lang="${htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>(function(){try{if(localStorage.getItem("ls-theme")==="dark"){document.documentElement.setAttribute("data-theme","dark")}}catch(e){}})();</script>
<title>${esc(metaTitle)}</title>
<meta name="description" content="${attr(metaDescription)}">
<meta name="keywords" content="${attr(keywordList)}">
<meta name="news_keywords" content="${attr(keywordList)}">
<meta name="author" content="${SITE_NAME} editorial team">
<link rel="canonical" href="${url}">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-image-preview:large,max-snippet:-1"}">
<meta name="theme-color" content="#f5f2e9" data-theme-color>
<meta name="format-detection" content="telephone=no">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${attr(metaTitle)}">
<meta property="og:description" content="${attr(metaDescription)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(metaTitle)}">
${articleMeta}
<meta property="og:locale" content="${lang === "bn" ? "bn_IN" : "en_IN"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(metaTitle)}">
<meta name="twitter:description" content="${attr(metaDescription)}">
<meta name="twitter:image" content="${og}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="Lottery Sambad results" href="/feed.xml">
${preloads}
<link rel="stylesheet" href="/assets/site.css?v=${CSS_VER}">
${altLinks}
${schema}
</head>
<body class="${lang === "bn" ? "lang-bn" : ""}" data-result-date="${TARGET_DATE}" data-result-slots="${TARGET_SLOTS.join(",")}">
<a class="skip-link" href="#main">${lang === "bn" ? "মূল কনটেন্টে যান" : "Skip to content"}</a>
${header(lang, active)}
<main id="main">${body}</main>
${footer(lang)}
${bottomNav(lang, pagePath)}
${scripts}
<script src="/assets/site.js?v=${JS_VER}" defer></script>
<script src="/assets/live.js?v=${LIVE_VER}" defer></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* shared components                                                   */
/* ------------------------------------------------------------------ */

function breadcrumb(items) {
  return `<nav class="breadcrumb" aria-label="Breadcrumb">${items
    .map(([href, label], i) => {
      const last = i === items.length - 1;
      return last
        ? `<span aria-current="page">${esc(label)}</span>`
        : `<a href="${href}">${esc(label)}</a>${icon("chevronRight")}`;
    })
    .join("")}</nav>`;
}

function tickerSlot(date, slot) {
  const record = RECORDS.get(date);
  const draw = record?.slots?.[slot];
  const meta = SLOT[slot];
  if (draw) {
    return `<a class="ticker-slot" style="${slotStyle(slot)}" href="/result/${date}/${slot}/" data-live-slot="${slot}">
      <span class="t-label"><span class="live-dot gold"></span>${meta.label} · ${meta.state}</span>
      <span class="t-number" data-live-number="${slot}">${esc(draw.series)} ${esc(draw.first)}</span>
      <span class="t-meta" data-live-meta="${slot}">${esc(shortName(draw))} · ${draw.verified ? "verified" : "published"}</span>
    </a>`;
  }
  return `<a class="ticker-slot pending" style="${slotStyle(slot)}" href="/results/${date}/#${slot}" data-live-slot="${slot}" data-live-pending="${slot}">
    <span class="t-label"><span class="live-dot gold"></span>${meta.label} · ${meta.state}</span>
    <span class="t-number" data-live-number="${slot}">Awaited</span>
    <span class="t-meta" data-live-meta="${slot}">Draw at ${meta.time} IST</span>
  </a>`;
}

function ticker(date) {
  return `<div class="ticker" data-ticker data-date="${date}">${SLOTS.map((s) => tickerSlot(date, s)).join("")}</div>`;
}

function drawCard(date, slot) {
  const record = RECORDS.get(date);
  const draw = record?.slots?.[slot];
  const meta = SLOT[slot];
  if (!draw) {
    return `<article class="draw-card pending" style="${slotStyle(slot)}" id="card-${slot}">
      <div class="draw-card-top"><span class="slot-pill">${meta.label}</span><span class="state">${meta.state}</span>${statusBadge(null, { compact: true })}</div>
      <h3>${meta.label} ${meta.state} draw</h3>
      <div class="first-line"><span class="first-number pending">Result awaited</span></div>
      <p class="amount">Draw at <b>${meta.time} IST</b> · we publish within minutes of the announcement.</p>
      <div class="draw-card-foot"><a class="link-arrow" href="/results/${date}/#${slot}">Open date page ${icon("arrow")}</a></div>
    </article>`;
  }
  const a = assetPaths(date, slot);
  const second = draw.prizes?.["2nd"] || [];
  const thumbOk = hasFile(a.thumb);
  return `<article class="draw-card" style="${slotStyle(slot)}" id="card-${slot}">
    <div class="draw-card-top"><span class="slot-pill">${meta.label}</span><span class="state">${meta.state}</span>${statusBadge(draw, { compact: true, live: date === istDateString() })}</div>
    <h3><a href="/result/${date}/${slot}/">${esc(displayName(draw))}</a></h3>
    <div class="first-line"><span class="series-badge">${esc(draw.series)}</span><span class="first-number">${esc(draw.first)}</span></div>
    ${thumbOk ? `<a class="draw-card-media" href="/result/${date}/${slot}/" tabindex="-1" aria-hidden="true"><picture><source srcset="${a.thumb}" type="image/webp"><img src="${a.png}" alt="${esc(meta.label)} ${esc(meta.state)} Lottery Sambad result for ${esc(shortDate(date))}" width="540" height="810" loading="lazy" decoding="async"></picture></a>` : ""}
    <div class="amount">1st prize <b>${AMOUNTS["1st"]}</b> · Draw ${esc(draw.drawNumber)}</div>
    <div class="mini-numbers" aria-label="Second prize numbers">
      ${second.slice(0, 4).map((n) => `<span>${esc(n)}</span>`).join("")}
      ${second.length > 4 ? `<span>+${second.length - 4}</span>` : ""}
    </div>
    <div class="draw-card-foot">
      <a class="link-arrow" href="/result/${date}/${slot}/">Full result ${icon("arrow")}</a>
      <div class="actions">
        <a class="icon-btn" href="${a.png}" download aria-label="Download ${meta.label} result image">${icon("image")}</a>
        <a class="icon-btn" href="${a.pdf}" download aria-label="Download ${meta.label} result PDF">${icon("pdf")}</a>
      </div>
    </div>
  </article>`;
}

function archiveChip(date) {
  const record = RECORDS.get(date);
  const month = new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "short",
  });
  const today = date === TODAY;
  const dots = SLOTS.map((s) => {
    const on = record?.slots?.[s] ? "on" : "";
    return `<i class="${on} s${s.replace("pm", "")}"></i>`;
  }).join("");
  return `<a class="date-chip${today ? " today" : ""}" href="/results/${date}/">
    <span class="d-day">${date.slice(8, 10)}</span>
    <span class="d-month">${month}</span>
    <span class="dots" aria-hidden="true">${dots}</span>
    <span class="sr-only">${shortDate(date)} — ${record?.slotCount || 0} of 3 results</span>
  </a>`;
}

function archiveStrip(dates = LAST7) {
  return `<div class="archive-strip">${dates.map(archiveChip).join("")}</div>`;
}

function hasFile(webPath) {
  return fs.existsSync(path.join(ROOT, String(webPath).replace(/^\/+/, "")));
}

function downloadButtons(date, slot, { compact = false } = {}) {
  const a = assetPaths(date, slot);
  const daily = hasFile(a.dailyPdf);
  return `<div class="download-list">
    <a class="btn btn-primary${compact ? " btn-small" : ""}" href="${a.png}" download>${icon("image")} Download image (PNG)</a>
    <a class="btn btn-ghost${compact ? " btn-small" : ""}" href="${a.pdf}" download>${icon("pdf")} Download PDF</a>
    ${daily ? `<a class="btn btn-ghost${compact ? " btn-small" : ""}" href="${a.dailyPdf}" download>${icon("layers")} All three draws (PDF)</a>` : ""}
  </div>`;
}

function shareButtons(url, text) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return `<div class="share-row">
    <a class="icon-btn" href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener nofollow" aria-label="Share on WhatsApp">${icon("whatsapp")}</a>
    <a class="icon-btn" href="https://t.me/share/url?url=${u}&text=${t}" target="_blank" rel="noopener nofollow" aria-label="Share on Telegram">${icon("telegram")}</a>
    <a class="icon-btn" href="https://twitter.com/intent/tweet?text=${t}&url=${u}" target="_blank" rel="noopener nofollow" aria-label="Share on X">${icon("x")}</a>
    <a class="icon-btn" href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener nofollow" aria-label="Share on Facebook">${icon("facebook")}</a>
    <button class="icon-btn" type="button" data-copy-link="${url}" aria-label="Copy link">${icon("link")}</button>
    <button class="icon-btn" type="button" data-share-url="${url}" data-share-text="${attr(text)}" aria-label="Share using your device">${icon("share")}</button>
  </div>`;
}

function numberGrid(numbers, cols = 5, cls = "") {
  return `<div class="numbers ${cls}" style="--cols:${cols}">${numbers
    .map(
      (n) =>
        `<button class="number" type="button" data-copy="${n}" aria-label="Copy number ${n}">${esc(n)}</button>`,
    )
    .join("")}</div>`;
}

function prizeTable() {
  return `<table class="prize-table" tabindex="0" aria-label="Lottery Sambad prize structure">
    <thead><tr><th>Prize</th><th>Winners</th><th>How it matches</th><th>Amount</th></tr></thead>
    <tbody>${PRIZE_ROWS.map(
      ([tier, winners, match, amount]) =>
        `<tr><td><b>${tier}</b></td><td>${winners}</td><td>${match}</td><td><b>${amount}</b></td></tr>`,
    ).join("")}</tbody>
  </table>`;
}

function verificationBox(draw, date, slot) {
  const v = draw?.verification;
  const official = officialPdfUrl(draw, date);
  const rows = [];
  if (v?.seriesMatch != null) {
    rows.push(
      `<div class="row"><span>Series in gazette</span><b class="${v.seriesMatch ? "ok" : ""}">${v.seriesMatch ? "Found" : "Not found"}</b></div>`,
    );
  }
  if (v?.firstMatch != null) {
    rows.push(
      `<div class="row"><span>1st prize in gazette</span><b class="${v.firstMatch ? "ok" : ""}">${v.firstMatch ? "Found" : "Not found"}</b></div>`,
    );
  }
  if (v?.secondMatches != null) {
    rows.push(
      `<div class="row"><span>2nd prize numbers</span><b class="${v.secondMatches >= 8 ? "ok" : ""}">${v.secondMatches}/${v.secondTotal}</b></div>`,
    );
  }
  if (v?.fourMatches != null) {
    rows.push(
      `<div class="row"><span>3rd–5th numbers</span><b class="${v.fourMatches >= v.fourTotal * 0.9 ? "ok" : ""}">${v.fourMatches}/${v.fourTotal}</b></div>`,
    );
  }
  if (draw?.verifiedAt) {
    rows.push(`<div class="row"><span>Checked</span><b>${esc(timeLabel(draw.verifiedAt))}</b></div>`);
  }
  return `<div class="side-card">
    <h3>${icon("shield")} Verification</h3>
    <div class="verify-box">
      ${rows.join("") || `<p style="margin:0 0 10px">Official gazette verification is pending for this draw. The numbers are published from the result feed and will be cross-checked automatically.</p>`}
      ${
        official
          ? `<div class="source-link" style="margin-top:12px">${icon("external")}<a href="${official}" target="_blank" rel="noopener nofollow">Official gazette PDF</a></div>`
          : ""
      }
    </div>
  </div>`;
}

function drawDetail(date, slot, draw, { heading = "h2", showHead = true, posterPriority = false } = {}) {
  const meta = SLOT[slot];
  const a = assetPaths(date, slot);
  const record = RECORDS.get(date);
  const H = heading;
  return `<section class="draw-section" id="${slot}" style="${slotStyle(slot)}">
    ${
      showHead
        ? `<div class="draw-head">
      <span class="slot-badge">${meta.label}</span>
      <div>
        <${H}>${esc(displayName(draw))}</${H}>
        <p class="sub">${meta.state} State Lottery · Draw ${esc(draw.drawNumber)} · ${esc(record.dateLabel)} · ${esc(record.weekday)}</p>
      </div>
      ${statusBadge(draw)}
    </div>`
        : ""
    }
    ${showHead ? "" : `<h2 class="sr-only">Winning numbers and prize breakdown</h2>`}
    <div class="result-layout">
      <div class="prize-card">
        <div class="prize-hero">
          <div>
            <div class="label">1st prize · 1 winner</div>
            <div class="first-line" style="margin-top:8px">
              <span class="series-badge">${esc(draw.series)}</span>
              <span class="big">${esc(draw.first)}</span>
            </div>
          </div>
          <div class="amt">1st prize amount<b>${AMOUNTS["1st"]}</b></div>
        </div>
        <div class="prize-block">
          <div class="consolation-note">${icon("info")}<span><b>Consolation prize ${AMOUNTS.consolation}</b> is paid on the same 5-digit number in the remaining series. The 1st prize itself needs the exact series shown above.</span></div>
        </div>
        <div class="prize-block">
          <div class="prize-block-head"><h3>2nd prize</h3><span>${AMOUNTS["2nd"]} · all 5 digits · 10 winners</span></div>
          ${numberGrid(draw.prizes["2nd"], 5)}
        </div>
        <div class="prize-block">
          <div class="prize-block-head"><h3>3rd prize</h3><span>${AMOUNTS["3rd"]} · last 4 digits · 10 winners</span></div>
          ${numberGrid(draw.prizes["3rd"], 5)}
        </div>
        <div class="prize-block">
          <div class="prize-block-head"><h3>4th prize</h3><span>${AMOUNTS["4th"]} · last 4 digits · 10 winners</span></div>
          ${numberGrid(draw.prizes["4th"], 5)}
        </div>
        <div class="prize-block">
          <div class="prize-block-head"><h3>5th prize</h3><span>${AMOUNTS["5th"]} · last 4 digits · 100 winners</span></div>
          ${numberGrid(draw.prizes["5th"], 10, "cols-10")}
        </div>
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("image")} Result image</h3>
          <a class="preview-img" href="${a.png}" download>
            <img src="${a.thumb}" width="540" height="810" loading="${posterPriority ? "eager" : "lazy"}"${posterPriority ? ' fetchpriority="high"' : ""} decoding="async" alt="${esc(displayName(draw))} ${esc(record.dateLabel)} result card">
          </a>
          <div style="margin-top:12px">${downloadButtons(date, slot, { compact: true })}</div>
        </div>
        <div class="side-card">
          <h3>${icon("share")} Share this result</h3>
          ${shareButtons(canonical(`/result/${date}/${slot}/`), `${displayName(draw)} ${record.dateShort}: ${draw.series} ${draw.first}`)}
          <p class="checker-note" style="margin-top:10px">Share the full prize table — screenshots of just the first prize often miss the 2nd–5th prize numbers.</p>
        </div>
        ${verificationBox(draw, date, slot)}
      </aside>
    </div>
  </section>`;
}

function checkerForm({ id = "checker", dates = ARCHIVE_DATES, lang = "en" } = {}) {
  const bn = lang === "bn";
  const t = {
    number: bn ? "টিকিট নম্বর" : "Ticket number",
    series: bn ? "সিরিজ" : "Series",
    optional: bn ? "(ঐচ্ছিক)" : "(optional)",
    seriesPh: bn ? "যেমন 64G" : "e.g. 64G",
    date: bn ? "ড্রয়ের তারিখ" : "Draw date",
    slot: bn ? "ড্রয়ের সময়" : "Draw time",
    submit: bn ? "আমার টিকিট চেক করুন" : "Check my ticket",
    note: bn
      ? "পুরো আর্কাইভে কাজ করে। আপনার টিকিট নম্বর ব্রাউজারেই থাকে — আমরা তা আপলোড বা সংরক্ষণ করি না।"
      : "Works across the full archive. Your ticket number stays in your browser — we never upload or store it.",
  };
  return `<form class="checker-form" data-checker id="${id}" novalidate>
    <div class="input-row">
      <div class="field">
        <label for="${id}-number">${t.number}</label>
        <input class="input" id="${id}-number" name="number" inputmode="numeric" autocomplete="off" maxlength="5" pattern="[0-9]{5}" placeholder="${bn ? "৫ সংখ্যার নম্বর" : "5-digit number"}" required>
      </div>
      <div class="field">
        <label for="${id}-series">${t.series} <span class="muted">${t.optional}</span></label>
        <input class="input" id="${id}-series" name="series" autocomplete="off" maxlength="3" placeholder="${t.seriesPh}">
      </div>
    </div>
    <div class="input-row">
      <div class="field">
        <label for="${id}-date">${t.date}</label>
        <select class="select" id="${id}-date" name="date">
          ${dates
            .map(
              (d) =>
                `<option value="${d}"${d === TODAY ? " selected" : ""}>${shortDate(d)}</option>`,
            )
            .join("")}
        </select>
      </div>
      <div class="field">
        <label for="${id}-slot">${t.slot}</label>
        <select class="select" id="${id}-slot" name="slot">
          ${SLOTS.map(
            (s) => `<option value="${s}">${SLOT[s].label} · ${SLOT[s].state}</option>`,
          ).join("")}
        </select>
      </div>
    </div>
    <button class="btn btn-primary btn-block" type="submit">${icon("search")} ${t.submit}</button>
    <p class="checker-note">${t.note}</p>
    <div class="checker-result" data-checker-result role="status" aria-live="polite"></div>
  </form>`;
}

function faqList(items, { limit } = {}) {
  return `<div class="faq-list">${items
    .slice(0, limit || items.length)
    .map(
      ([q, a], i) =>
        `<details class="faq-item"${i === 0 ? " open" : ""}><summary>${q}</summary><div class="answer">${a}</div></details>`,
    )
    .join("")}</div>`;
}

const FAQ_ITEMS = [
  [
    "What time are the Lottery Sambad results published?",
    "The three draws are held at 1:00 PM (Nagaland), 6:00 PM (Sikkim) and 8:00 PM (Nagaland). Results usually reach the official feed between 15 and 45 minutes after each draw. We publish the winning numbers as soon as they appear and cross-check them against the scanned gazette when it is uploaded.",
  ],
  [
    "Is LOTTERYSAMBAD.HELP the official Lottery Sambad website?",
    "No. We are an independent archive and are not affiliated with the Nagaland or Sikkim state lotteries. Every result page links to the official gazette PDF so you can confirm the numbers at the source. We do not sell tickets, accept payments, or run any kind of lottery.",
  ],
  [
    "How do you verify the winning numbers?",
    "We compare the structured result feed with the official scanned gazette. A draw is marked “Gazette verified” only when OCR finds the series, the first-prize number, and at least 8 of the 10 second-prize numbers in the official PDF. We also count how many of the 120 four-digit prize numbers are present and show that count on every result page.",
  ],
  [
    "Can I download the result as an image or PDF?",
    "Yes. Every draw has a print-ready PDF and a high-resolution PNG image, both free and without a login. Each date also has a combined PDF containing all three draws. The files are generated from the same verified data shown on the page.",
  ],
  [
    "How do I check if my ticket won?",
    "Open the ticket checker, choose the draw date and time, then enter your 5-digit ticket number and (optionally) the series. The checker compares all five prize tiers: the last four digits for 3rd, 4th and 5th prizes; all five digits for 2nd; and all five digits plus the series for 1st. You can also check manually against the full prize table on each result page.",
  ],
  [
    "What is the last date to claim a prize?",
    "The gazette states that claims must be submitted within 30 days of the draw. The exact process, office and documents vary by state, so confirm with the official Nagaland or Sikkim lottery department before travelling. Never pay an agent to “release” a prize.",
  ],
  [
    "Why does a result say “verification pending”?",
    "The official gazette is a scanned PDF and is sometimes uploaded hours after the draw. We publish the numbers immediately and keep the page marked as pending until the OCR cross-check succeeds. We never show a “verified” badge unless the series, first prize and second-prize numbers are found in the gazette.",
  ],
  [
    "Do you charge for result images or PDFs?",
    "No. All result pages, images, PDFs, the ticket checker and the statistics are free. There is no account, no subscription, and no payment step anywhere on the site.",
  ],
  [
    "Which draws do you cover?",
    "Three daily draws: Nagaland Dear 1 PM, Sikkim Dear 6 PM, and Nagaland Dear 8 PM. The archive keeps every published date, and each one can be opened directly from the archive page.",
  ],
  [
    "I found a mistake. How do I report it?",
    "Email contact@lotterysambad.help with the date, draw time and the number you believe is wrong. Include a screenshot of the official gazette if you can. We investigate corrections the same day and update the verification note on the result page.",
  ],
];

export {
  ROOT,
  DIST,
  STATIC,
  DATA,
  ASSETS,
  CSS_VER,
  JS_VER,
  OLD_VER,
  SITE,
  SITE_NAME,
  EMAIL,
  SLOTS,
  SLOT,
  AMOUNTS,
  PRIZE_ROWS,
  index,
  latest,
  DATES,
  RECORDS,
  LATEST_DATE,
  LATEST_RECORD,
  TODAY,
  TODAY_RECORD,
  TARGET_DATE,
  TARGET_RECORD,
  YESTERDAY_DATE,
  LATEST_BY_SLOT,
  istDateString,
  shiftIsoDate,
  ARCHIVE_DATES,
  LAST7,
  VERIFIED_TOTAL,
  DRAW_TOTAL,
  STATS,
  esc,
  attr,
  inr,
  titleCase,
  displayName,
  shortName,
  ddmmyyyy,
  prettyDate,
  shortDate,
  weekdayOf,
  timeLabel,
  isoAt,
  pct,
  canonical,
  officialPdfUrl,
  assetPaths,
  slotStyle,
  statusBadge,
  verificationSummary,
  hasFile,
  icon,
  layout,
  breadcrumb,
  ticker,
  tickerSlot,
  drawCard,
  archiveChip,
  archiveStrip,
  downloadButtons,
  shareButtons,
  numberGrid,
  prizeTable,
  verificationBox,
  drawDetail,
  checkerForm,
  faqList,
  FAQ_ITEMS,
};
