/**
 * Daily update pages.
 *
 *   /daily/                index of recent days
 *   /daily/YYYY-MM-DD/     one page per day, updated draw by draw
 *
 * The page is the "live blog" surface the site was missing. It is rebuilt
 * every time the results workflow runs, so the 1 PM block appears after the
 * 1 PM draw, the 6 PM block after the 6 PM draw, and the full-day wrap after
 * the 8 PM draw — all on the same stable URL for that date.
 *
 * Every paragraph is generated from the draw records, so two days never carry
 * the same numbers, the same series or the same comparison sentences.
 */
import {
  SITE,
  SITE_NAME,
  EMAIL,
  SLOTS,
  SLOT,
  AMOUNTS,
  RECORDS,
  DATES,
  TARGET_DATE,
  YESTERDAY_DATE,
  ARCHIVE_DATES,
  esc,
  displayName,
  shortName,
  prettyDate,
  shortDate,
  weekdayOf,
  timeLabel,
  canonical,
  assetPaths,
  slotStyle,
  statusBadge,
  hasFile,
  icon,
  layout,
  breadcrumb,
  prizeTable,
  faqList,
  shiftIsoDate,
} from "./site.mjs";

const DAILY_LIMIT = 14;

// Today's page is built even before the first draw so the 5 AM morning brief
// exists on a stable URL. It also keeps /daily/2026-12-05/ links valid after
// the midnight rollover, when the newest data file is still yesterday's.
const DAILY_DATES = [
  ...new Set([
    TARGET_DATE,
    ...ARCHIVE_DATES.filter((d) => (RECORDS.get(d)?.slotCount || 0) > 0),
  ]),
].slice(0, DAILY_LIMIT);

const WEEKDAY_NOTE = {
  Monday: "Monday opens the week with the 1 PM draw at 1:00 PM, the Sikkim 6 PM draw and the Nagaland 8 PM draw. Weekend tickets are already out of the archive window, so check the date printed on the ticket before comparing numbers.",
  Tuesday: "Tuesday is a full three-draw day. The morning result sets the first number of the week's sequence, and the evening draws run independently of it.",
  Wednesday: "Wednesday sits in the middle of the draw week, which makes it the most common day for people to compare two or three days of results side by side.",
  Thursday: "Thursday is the odd one out: the three draws carry three different name families instead of the usual weekday rotation. The times and the prize table do not change, but the names on the ticket will look unfamiliar if you only check one slot.",
  Friday: "Friday closes the working week and is usually the busiest search day for the 1 PM result, because weekly draw names line up with the end of the week.",
  Saturday: "Saturday draws still run at 1:00 PM, 6:00 PM and 8:00 PM. There is no weekend change in timing, and the claim window keeps running through the weekend.",
  Sunday: "Sunday is the quietest search day but not a quiet draw day — all three results are published on schedule, and the 8 PM draw is the last of the week.",
};

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function expectedName(slot, weekday) {
  const counts = new Map();
  for (const record of RECORDS.values()) {
    if (record.weekday !== weekday) continue;
    const draw = record.slots?.[slot];
    if (!draw) continue;
    const name = displayName(draw);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function seriesRun(slot, n = 7) {
  const rows = [];
  for (const d of DATES) {
    const draw = RECORDS.get(d)?.slots?.[slot];
    if (!draw) continue;
    rows.push({ date: d, series: draw.series, first: draw.first });
    if (rows.length >= n) break;
  }
  return rows;
}

function lastDigits(list) {
  return list.map((n) => String(n).slice(-2));
}

function dailyDatesNear(date) {
  const i = DAILY_DATES.indexOf(date);
  return {
    newer: i > 0 ? DAILY_DATES[i - 1] : null,
    older: i >= 0 && i < DAILY_DATES.length - 1 ? DAILY_DATES[i + 1] : null,
  };
}

function countPrizeNumbers(record) {
  let n = 0;
  for (const s of SLOTS) {
    const d = record?.slots?.[s];
    if (!d) continue;
    n += (d.prizes?.["2nd"] || []).length;
    n += (d.prizes?.["3rd"] || []).length;
    n += (d.prizes?.["4th"] || []).length;
    n += (d.prizes?.["5th"] || []).length;
  }
  return n;
}

function previousDay(date) {
  return shiftIsoDate(date, -1);
}

/* ------------------------------------------------------------------ */
/* index                                                               */
/* ------------------------------------------------------------------ */

export function dailyIndexPage() {
  const path = "/daily/";
  const todayRecord = RECORDS.get(TARGET_DATE);
  const todayCount = todayRecord?.slotCount || 0;
  const latest = DAILY_DATES[0];
  const title = "Lottery Sambad Daily Update — Today's Draws & Notes";
  const description =
    "A dated daily update for Lottery Sambad: the 1 PM, 6 PM and 8 PM results as they arrive, the numbers behind each draw, series rotation and a full-day wrap. One page per day.";

  const cards = DAILY_DATES.map((date) => {
    const record = RECORDS.get(date);
    const draws = SLOTS.filter((s) => record?.slots?.[s]);
    return `<a class="daily-card" href="/daily/${date}/">
      <span class="daily-card-date"><b>${date.slice(8, 10)}</b><span>${new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "short" })}</span></span>
      <span class="daily-card-body">
        <b>${esc(record?.weekday || "")} · ${esc(prettyDate(date))}</b>
        <span class="daily-card-nums">${draws.map((s) => `<span style="${slotStyle(s)}"><i>${SLOT[s].label}</i> ${esc(record.slots[s].series)} ${esc(record.slots[s].first)}</span>`).join("")}${draws.length < 3 ? `<span class="muted">${3 - draws.length} result${draws.length === 2 ? "" : "s"} awaited</span>` : ""}</span>
      </span>
      <span class="daily-card-go">${icon("arrow")}</span>
    </a>`;
  }).join("");

  const faq = [
    [
      "What is the Lottery Sambad daily update?",
      "It is a dated page that follows one day of draws from start to finish: what is scheduled in the morning, the 1 PM result when it lands, the 6 PM result, the 8 PM result, and a short wrap of the numbers. One URL per day, updated in place.",
    ],
    [
      "How often is the daily page updated?",
      "Every time the results workflow runs — around 1 PM, 6 PM and 8 PM IST, plus a rebuild just after midnight. The page shows which blocks are already published and which are still awaited, so you never have to guess.",
    ],
    [
      "Does the daily page replace the result pages?",
      "No. The permanent prize tables live on /result/YYYY-MM-DD/slot/ pages and in the 1 PM, 6 PM and 8 PM hubs. The daily page is the narrative layer that ties the three draws of a single day together.",
    ],
    [
      "Are the daily pages archived?",
      `The last ${DAILY_LIMIT} days stay listed here, and every date remains on the old result page at /results/ with its full prize tables, images and PDFs.`,
    ],
  ];

  const todayHref = DAILY_DATES.includes(TARGET_DATE) ? `/daily/${TARGET_DATE}/` : "/1pm/";
  const todayLabel = DAILY_DATES.includes(TARGET_DATE) ? "Open today's update" : "Today's 1 PM result";

  const body = `
${breadcrumb([["/", "Home"], [path, "Daily update"]])}
<section class="page-hero">
  <div class="wrap">
    <span class="eyebrow">Daily update · ${esc(prettyDate(TARGET_DATE))}</span>
    <h1>Lottery Sambad daily update</h1>
    <p>One dated page per day: the morning brief, the 1 PM result as it arrives, the 6 PM and 8 PM draws, the series rotation and a short wrap of the numbers. ${todayCount ? `Today has <strong>${todayCount} of 3</strong> results published.` : `Today's first draw is still ahead.`}</p>
    <div class="meta-row">
      <span>${icon("calendar")} ${esc(prettyDate(TARGET_DATE))}</span>
      <span>${icon("clock")} Rebuilt after every draw</span>
      <span>${icon("image")} Image + PDF for every draw</span>
    </div>
    <div class="hero-actions" style="margin-top:18px">
      <a class="btn btn-primary" href="${todayHref}">${icon("book")} ${todayLabel}</a>
      <a class="btn btn-ghost" href="/results/">${icon("calendar")} Old results</a>
    </div>
  </div>
</section>

<div class="wrap">
  <section class="section-tight">
    <div class="section-head" style="margin-bottom:16px">
      <div><span class="eyebrow">Recent days</span><h2 style="font-size:28px">Daily updates</h2></div>
      <span class="muted" style="font-size:13px">Last ${DAILY_DATES.length} days</span>
    </div>
    <div class="daily-list">${cards}</div>
  </section>

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>Why a daily page instead of a new post every day</h2>
        <p>A results site does not need ten thin posts a day. It needs one page that a reader can trust from the morning brief to the night wrap, and it needs the numbers to be correct when they appear. That is what this section does: each date gets a single page that starts with what is scheduled, adds each draw as it is published, and closes with the numbers behind the day.</p>
        <p>The content is generated from the same records as the result pages. When the 1 PM draw lands, the 1 PM block is filled with the draw name, series, first prize and a link to the full prize table. The 6 PM and 8 PM blocks stay marked as awaited until their draws are published. Nothing is back-filled, and nothing is invented to fill space.</p>
        <p>Because the page is dated and rebuilt in place, returning readers keep the same bookmark and search engines see a genuinely updated document rather than a fresh thin URL. The permanent prize tables remain on the <a href="/1pm/">1 PM</a>, <a href="/6pm/">6 PM</a> and <a href="/8pm/">8 PM</a> hubs.</p>
        <h2>What goes into each day</h2>
        <ul>
          <li><strong>Morning brief</strong> — the three draw names expected for that weekday, the times, and what to have ready before checking.</li>
          <li><strong>Result blocks</strong> — series, first prize, the ten second-prize numbers and a link to the full 2nd–5th table.</li>
          <li><strong>The day in numbers</strong> — how many draws were published, how many passed gazette verification, and the prize-number counts.</li>
          <li><strong>Series rotation</strong> — the last seven series letters for each slot, so you can see how fast the series moves.</li>
          <li><strong>Tomorrow</strong> — the next day's expected draw names and the first draw time.</li>
        </ul>
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("clock")} Today's draws</h3>
          <dl class="mini-facts">
            ${SLOTS.map((s) => `<div><dt>${SLOT[s].label}</dt><dd>${RECORDS.get(TARGET_DATE)?.slots?.[s] ? "Published" : `${SLOT[s].time} IST`}</dd></div>`).join("")}
          </dl>
        </div>
        <div class="side-card">
          <h3>${icon("ticket")} Check a ticket</h3>
          <p class="checker-note" style="margin:0 0 10px">Compare all five prize tiers for any date in the archive.</p>
          <a class="btn btn-primary btn-small btn-block" href="/checker/">Open the checker</a>
        </div>
        <div class="side-card">
          <h3>${icon("calendar")} Permanent pages</h3>
          <div class="history-list">
            <a class="history-row" href="/yesterday/"><span>Yesterday</span><span class="mono">3 draws</span><b>${icon("arrow")}</b></a>
            <a class="history-row" href="/results/"><span>Archive</span><span class="mono">${ARCHIVE_DATES.length} dates</span><b>${icon("arrow")}</b></a>
            <a class="history-row" href="/statistics/"><span>Statistics</span><span class="mono">numbers</span><b>${icon("arrow")}</b></a>
          </div>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Questions</span><h2 style="font-size:28px">Daily update FAQ</h2></div></div>
    ${faqList(faq)}
    <p class="checker-note" style="margin-top:14px">Corrections: <a href="mailto:${EMAIL}">${EMAIL}</a>. The official gazette always prevails over this archive.</p>
  </section>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    active: path,
    keywords: [
      "lottery sambad daily update",
      "lottery sambad today update",
      "lottery sambad result live update",
      "lottery sambad 1pm 6pm 8pm update",
      "dear lottery daily result",
    ],
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": canonical(path) + "#page",
        name: "Lottery Sambad daily update",
        description,
        url: canonical(path),
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: DAILY_DATES.length,
          itemListElement: DAILY_DATES.map((date, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: `Lottery Sambad daily update ${prettyDate(date)}`,
            url: canonical(`/daily/${date}/`),
          })),
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* one day                                                             */
/* ------------------------------------------------------------------ */

export function dailyPage(date) {
  const stored = RECORDS.get(date);
  if (!stored?.slotCount && date !== TARGET_DATE) return null;
  const record = stored?.slotCount
    ? stored
    : {
        date,
        dateLabel: prettyDate(date),
        dateShort: shortDate(date),
        weekday: weekdayOf(date),
        slots: {},
        slotCount: 0,
        complete: false,
        generatedAt: stored?.generatedAt || null,
      };
  const path = `/daily/${date}/`;
  const draws = SLOTS.filter((s) => record.slots?.[s]);
  const verified = draws.filter((s) => record.slots[s].verified).length;
  const pending = SLOTS.filter((s) => !record.slots?.[s]);
  const weekday = record.weekday;
  const note = WEEKDAY_NOTE[weekday] || WEEKDAY_NOTE.Friday;
  const nextDate = shiftIsoDate(date, 1);
  const nextWeekday = weekdayOf(nextDate);
  const { newer, older } = dailyDatesNear(date);
  const prior = RECORDS.get(previousDay(date));

  const title =
    draws.length === 3
      ? `Lottery Sambad Daily Update ${shortDate(date)} — 1 PM, 6 PM & 8 PM Results`
      : draws.length
        ? `Lottery Sambad Daily Update ${shortDate(date)} — ${draws.map((s) => SLOT[s].label).join(" & ")} result${draws.length === 1 ? "" : "s"} & live updates`
        : `Lottery Sambad Daily Update ${shortDate(date)} — 1 PM, 6 PM & 8 PM Draws Today`;
  const description = draws.length
    ? `Lottery Sambad daily update for ${record.dateLabel}: ${draws
        .map((s) => `${SLOT[s].label} ${record.slots[s].series} ${record.slots[s].first}`)
        .join(", ")}${pending.length ? `, ${pending.map((s) => SLOT[s].label).join(" and ")} awaited` : ""}. Draw-by-draw notes, series rotation and full prize tables.`
    : `Lottery Sambad daily update for ${record.dateLabel}: the morning brief, draw times and the 1 PM, 6 PM and 8 PM results as each one is published, with series rotation and links to the full prize tables.`;

  const resultBlock = (slot) => {
    const meta = SLOT[slot];
    const draw = record.slots?.[slot];
    const stamp = slot === "1pm" ? "1:00 PM" : slot === "6pm" ? "6:00 PM" : "8:00 PM";
    if (!draw) {
      return `<article class="daily-block awaited" style="${slotStyle(slot)}" data-live-pending="${slot}" data-live-daily="${slot}">
        <header><span class="daily-stamp">${stamp} IST</span><span class="slot-pill">${meta.label}</span><span class="status awaiting"><span class="dot"></span>Awaited</span></header>
        <h2>${meta.state} ${meta.label} draw — result not published yet</h2>
        <p>The draw closes at ${meta.time} IST and the official result usually appears between ${meta.result} IST. This page is rebuilt within minutes of the feed updating, so there is nothing else to refresh in the meantime.</p>
        <p>When the draw is published, this block will show the draw name, series, first prize, the ten second-prize numbers and a link to the full 2nd–5th prize table.</p>
      </article>`;
    }
    const a = assetPaths(date, slot);
    const second = draw.prizes?.["2nd"] || [];
    return `<article class="daily-block" style="${slotStyle(slot)}">
      <header><span class="daily-stamp">${stamp} IST</span><span class="slot-pill">${meta.label}</span>${statusBadge(draw)}</header>
      <h2>${esc(displayName(draw))} — series ${esc(draw.series)}, first prize ${esc(draw.first)}</h2>
      <p>The ${meta.label} ${esc(meta.state)} draw (number ${esc(draw.drawNumber)}) was published for ${esc(record.dateLabel)}. The first prize is <strong class="paper">${esc(draw.series)} ${esc(draw.first)}</strong>.${draw.verified ? ` It is gazette verified — the series, first prize and at least eight of the ten second-prize numbers were found in the official PDF.` : ` Gazette verification is still pending; the numbers come from the official result feed and are being cross-checked.`}</p>
      <p><strong>Second prize (all five digits, ${AMOUNTS["2nd"]}):</strong> <span class="mono">${second.slice(0, 6).map(esc).join(", ")}</span>${second.length > 6 ? ` and ${second.length - 6} more.` : "."} The 3rd, 4th and 5th prizes use the last four digits and are listed in full on the draw page.</p>
      <div class="daily-links">
        <a class="btn btn-primary btn-small" href="/result/${date}/${slot}/">Full prize table ${icon("arrow")}</a>
        ${hasFile(a.png) ? `<a class="btn btn-ghost btn-small" href="${a.png}" download>${icon("image")} Image</a>` : ""}
        ${hasFile(a.pdf) ? `<a class="btn btn-ghost btn-small" href="${a.pdf}" download>${icon("pdf")} PDF</a>` : ""}
        ${draw.officialPdf ? `<a class="btn btn-ghost btn-small" href="${draw.officialPdf}" target="_blank" rel="noopener nofollow">${icon("external")} Gazette</a>` : ""}
      </div>
    </article>`;
  };

  const seriesRows = SLOTS.map((s) => {
    const rows = seriesRun(s, 7);
    return `<div class="series-row" style="${slotStyle(s)}">
      <b>${SLOT[s].label}</b>
      <span class="series-list">${rows.map((r) => `<span title="${esc(shortDate(r.date))}">${esc(r.series)}</span>`).join("")}</span>
    </div>`;
  }).join("");

  const firstPrizeEndings = draws
    .map((s) => `${SLOT[s].label} <span class="mono">${esc(record.slots[s].first)}</span>`)
    .join(" · ");

  const priorLine = prior
    ? (() => {
        const shared = SLOTS.filter((s) => prior.slots?.[s] && record.slots?.[s]).map((s) => {
          const same = prior.slots[s].series === record.slots[s].series;
          return `${SLOT[s].label} series went from <span class="mono">${esc(prior.slots[s].series)}</span> to <span class="mono">${esc(record.slots[s].series)}</span>${same ? " (unchanged)" : ""}`;
        });
        return shared.length
          ? `<p>Compared with ${esc(prettyDate(previousDay(date)))}, ${shared.join("; ")}. Series letters change on the state department's own schedule, so an unchanged letter is normal and so is a jump.</p>`
          : "";
      })()
    : "";

  const faq = [
    [
      `What were the winning numbers on ${record.dateLabel}?`,
      draws.length
        ? `${draws.map((s) => `The ${SLOT[s].label} ${SLOT[s].state} draw was ${record.slots[s].series} ${record.slots[s].first}`).join(". ")}. Every tier, including the ten second-prize numbers and the 120 four-digit prizes, is on the individual draw pages.`
        : "No draw has been published for this date yet. Check back after the draw time.",
    ],
    [
      "Is this daily page updated or does it get replaced?",
      "It is updated in place. The URL belongs to the date, and each block is filled as soon as its draw is published. There is no new URL for the 6 PM result or the 8 PM result.",
    ],
    [
      "Were the results verified against the official gazette?",
      `${verified} of ${draws.length} published draws on this date passed the OCR cross-check against the official PDF. A draw is marked verified only when the series, first prize and at least eight second-prize numbers are found.`,
    ],
    [
      "Can I download the result images and PDFs?",
      "Yes. Each draw block links to a high-resolution PNG and a print-ready PDF, free and without a login. The date page also has a combined PDF with all three draws.",
    ],
    [
      "What are the draw names for tomorrow?",
      `${["1pm", "6pm", "8pm"].map((s) => `${SLOT[s].label}: ${expectedName(s, nextWeekday) || "rotates by weekday"}`).join(". ")}. The names rotate by weekday; the times and prize table do not change.`,
    ],
  ];

  const body = `
${breadcrumb([["/", "Home"], ["/daily/", "Daily update"], [path, shortDate(date)]])}
<section class="page-hero">
  <div class="wrap">
    <span class="eyebrow">Daily update · ${esc(weekday)}</span>
    <h1>Lottery Sambad daily update — ${prettyDate(date)}</h1>
    <p>${note}</p>
    <div class="meta-row">
      <span>${icon("calendar")} ${esc(record.dateLabel)}</span>
      <span>${icon("clock")} <span data-live-count>${draws.length}</span> of 3 draws published</span>
      ${record.generatedAt ? `<span>${icon("refresh")} Data ${esc(timeLabel(record.generatedAt))}</span>` : ""}
    </div>
    <div class="hero-actions" style="margin-top:18px">
      <a class="btn btn-primary" href="/results/${date}/">${icon("layers")} All draws for this date</a>
      <a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>
    </div>
  </div>
</section>

<div class="wrap">
  <section class="section-tight">
    <div class="section-head" style="margin-bottom:16px">
      <div><span class="eyebrow">Timeline</span><h2 style="font-size:28px">The day, draw by draw</h2></div>
      <span class="muted" style="font-size:13px">All times IST</span>
    </div>
    <div class="daily-timeline">
      <article class="daily-block morning">
        <header><span class="daily-stamp">5:00 AM IST</span><span class="slot-pill">Brief</span></header>
        <h2>Morning brief — what ${esc(weekday)} has scheduled</h2>
        <p>Three draws are scheduled for ${esc(record.dateLabel)}: the Nagaland 1 PM draw at 1:00 PM, the Sikkim 6 PM draw at 6:00 PM and the Nagaland 8 PM draw at 8:00 PM. Each has its own ticket, series and prize table. A ticket from one draw does not enter the other two.</p>
        <p>${["1pm", "6pm", "8pm"].map((s) => `${SLOT[s].label} is usually <strong>${esc(expectedName(s, weekday) || `${SLOT[s].state} ${SLOT[s].label} draw`)}</strong>`).join("; ")}. The draw number and series are printed on the ticket and confirmed by the official gazette.</p>
        <p>Before you check a result, keep the ticket in front of you and note the five-digit number and the three-character series. The series matters for the first prize and the consolation prize; the lower tiers use only the last four digits.</p>
      </article>
      ${resultBlock("1pm")}
      ${resultBlock("6pm")}
      ${resultBlock("8pm")}
      <article class="daily-block wrap-up">
        <header><span class="daily-stamp">8:45 PM IST</span><span class="slot-pill">Wrap</span></header>
        <h2 data-live-wrap>Full-day wrap — ${draws.length === 3 ? "all three draws published" : `${draws.length} of 3 published`}</h2>
        <p data-live-wrap-body>${draws.length === 3 ? `All three draws for ${esc(record.dateLabel)} are now published. ${firstPrizeEndings}.` : `The day is not complete yet. Published so far: ${draws.length ? draws.map((s) => `${SLOT[s].label} ${record.slots[s].series} ${record.slots[s].first}`).join(", ") : "none"}. Still awaited: ${pending.map((s) => SLOT[s].label).join(" and ") || "none"}.`}</p>
        <p>Across the ${draws.length} published draw${draws.length === 1 ? "" : "s"}, this site recorded ${countPrizeNumbers(record)} prize numbers in the 2nd–5th tiers. ${verified === draws.length && draws.length ? "Every draw passed the gazette cross-check." : verified ? `${verified} passed the gazette cross-check; the rest are still marked pending.` : "Gazette verification is pending for the published draws."}</p>
        <p>Tomorrow is ${esc(nextWeekday)}, ${esc(prettyDate(nextDate))}. The first result is the 1 PM Nagaland draw at 1:00 PM IST.</p>
      </article>
    </div>
  </section>

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>The day in numbers</h2>
        <p>${draws.length ? `The three first prizes on ${esc(record.dateLabel)} were ${firstPrizeEndings}. Each is a five-digit number paired with a series letter, and each is checked against a different gazette — Nagaland for the 1 PM and 8 PM draws, Sikkim for the 6 PM draw.` : `No draw has been published for ${esc(record.dateLabel)} yet. This section fills in as results arrive.`}</p>
        <p>${draws.length ? `The lower tiers are where most winners actually are. Every draw carries ten five-digit second prizes worth ${AMOUNTS["2nd"]} each, ten four-digit third prizes, ten fourth prizes and one hundred fifth prizes. That is 130 prize numbers per draw, or ${draws.length * 130} across the published draws for this date.` : ""}</p>
        ${priorLine}
        ${draws.length ? `<div class="callout"><b>Checking tip.</b> If your number matches the last four digits of any 3rd, 4th or 5th prize number, the series does not matter. If it matches all five digits of a 2nd prize number, you win ${AMOUNTS["2nd"]} regardless of series. The exact series only decides the first prize and the ${AMOUNTS.consolation} consolation.</div>` : ""}
        <h2>Series rotation, last seven days</h2>
        <p>The series letter moves as the state department exhausts a print run. These are the last seven published series for each slot, newest first:</p>
        <div class="series-board">${seriesRows}</div>
        <h2>Next draw day — ${esc(nextWeekday)}, ${esc(prettyDate(nextDate))}</h2>
        <p>${["1pm", "6pm", "8pm"].map((s) => `${SLOT[s].label} (${SLOT[s].state}): ${esc(expectedName(s, nextWeekday) || "name rotates by weekday")}, draw at ${SLOT[s].time} IST`).join(". ")}.</p>
        <p>${DAILY_DATES.includes(nextDate) ? `The daily page for ${esc(prettyDate(nextDate))} is at <a href="/daily/${nextDate}/">/daily/${nextDate}/</a> and updates after each draw.` : `The daily page for ${esc(prettyDate(nextDate))} appears here after the first draw of that day is published.`}</p>
        <h2>Prize structure</h2>
        ${prizeTable()}
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("calendar")} This date</h3>
          <div class="history-list">
            ${SLOTS.map((s) => {
              const d = record.slots?.[s];
              const inner = `<span style="width:46px;color:var(--${s}-ink)">${SLOT[s].label}</span>${d ? `<span class="mono">${esc(d.series)} ${esc(d.first)}</span><b>${d.verified ? "✓" : "…"}</b>` : `<span>Awaited</span><b>—</b>`}`;
              return d
                ? `<a class="history-row" href="/result/${date}/${s}/">${inner}</a>`
                : `<span class="history-row" aria-disabled="true" data-live-daily-row="${s}">${inner}</span>`;
            }).join("")}
          </div>
          <a class="btn btn-ghost btn-small btn-block" href="/results/${date}/" style="margin-top:12px">Date page</a>
        </div>
        <div class="side-card">
          <h3>${icon("book")} Other days</h3>
          <div class="history-list">
            ${newer ? `<a class="history-row" href="/daily/${newer}/"><span>Newer</span><span class="mono">${esc(shortDate(newer))}</span><b>${icon("arrow")}</b></a>` : ""}
            ${older ? `<a class="history-row" href="/daily/${older}/"><span>Older</span><span class="mono">${esc(shortDate(older))}</span><b>${icon("arrow")}</b></a>` : ""}
            <a class="history-row" href="/daily/"><span>All updates</span><span class="mono">${DAILY_DATES.length} days</span><b>${icon("arrow")}</b></a>
          </div>
        </div>
        <div class="side-card">
          <h3>${icon("clock")} Result hubs</h3>
          <div class="history-list">
            <a class="history-row" href="/1pm/"><span>1 PM</span><span class="mono">Nagaland</span><b>${icon("arrow")}</b></a>
            <a class="history-row" href="/6pm/"><span>6 PM</span><span class="mono">Sikkim</span><b>${icon("arrow")}</b></a>
            <a class="history-row" href="/8pm/"><span>8 PM</span><span class="mono">Nagaland</span><b>${icon("arrow")}</b></a>
            <a class="history-row" href="/yesterday/"><span>Yesterday</span><span class="mono">3 draws</span><b>${icon("arrow")}</b></a>
          </div>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Questions</span><h2 style="font-size:28px">${esc(shortDate(date))} FAQ</h2></div></div>
    ${faqList(faq)}
    <p class="checker-note" style="margin-top:14px">This daily update is an independent record. Confirm every number with the official gazette before claiming. Corrections: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
  </section>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: draws.length
      ? `https://lotterysambad.help${assetPaths(date, draws[0]).og}`
      : "https://lotterysambad.help/assets/og/default.png",
    ogType: "article",
    active: "/daily/",
    article: {
      published: `${date}T05:00:00+05:30`,
      modified: record.generatedAt || `${date}T05:00:00+05:30`,
      section: "Lottery Results",
      tags: ["Lottery Sambad", "daily update", weekday, "1 PM", "6 PM", "8 PM"],
    },
    keywords: [
      `lottery sambad result ${shortDate(date)}`,
      `lottery sambad ${record.dateLabel}`,
      `dear lottery result ${shortDate(date)}`,
      "lottery sambad daily update",
      "lottery sambad 1pm 6pm 8pm result",
    ],
    jsonLd: [
      {
        "@type": "NewsArticle",
        "@id": canonical(path) + "#article",
        headline: `Lottery Sambad daily update — ${record.dateLabel}`,
        description,
        image: [
          SITE + (draws.length ? assetPaths(date, draws[0]).og : "/assets/og/default.png"),
        ],
        datePublished: `${date}T05:00:00+05:30`,
        dateModified: record.generatedAt || `${date}T05:00:00+05:30`,
        author: { "@type": "Organization", name: SITE_NAME, url: SITE + "/" },
        publisher: {
          "@type": "Organization",
          name: SITE_NAME,
          logo: { "@type": "ImageObject", url: SITE + "/assets/icons/icon-512.png" },
        },
        mainEntityOfPage: { "@type": "WebPage", "@id": canonical(path) },
        articleSection: "Lottery Results",
        inLanguage: "en-IN",
        isAccessibleForFree: true,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Daily update", item: canonical("/daily/") },
          { "@type": "ListItem", position: 3, name: record.dateShort, item: canonical(path) },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  });
}

export function dailyDates() {
  return DAILY_DATES;
}
