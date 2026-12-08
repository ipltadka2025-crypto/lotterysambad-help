import {
  SITE,
  SITE_NAME,
  EMAIL,
  SLOTS,
  SLOT,
  AMOUNTS,
  PRIZE_ROWS,
  index,
  latest,
  RECORDS,
  LATEST_DATE,
  LATEST_RECORD,
  TODAY,
  TODAY_RECORD,
  TARGET_DATE,
  TARGET_RECORD,
  istDateString,
  shiftIsoDate,
  ARCHIVE_DATES,
  LAST7,
  VERIFIED_TOTAL,
  DRAW_TOTAL,
  OLD_VER,
  STATS,
  esc,
  attr,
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
  hasFile,
  icon,
  layout,
  breadcrumb,
  ticker,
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
} from "./site.mjs";

import { POSTS as BLOG_POSTS, postUrl as blogPostUrl } from "./blog.mjs";

/* ------------------------------------------------------------------ */
/* shared page pieces                                                  */
/* ------------------------------------------------------------------ */

function pageHero({ eyebrow, title, lede, meta = "", actions = "" }) {
  return `<section class="page-hero">
    <div class="wrap">
      ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ""}
      <h1>${title}</h1>
      ${lede ? `<p>${lede}</p>` : ""}
      ${meta ? `<div class="meta-row">${meta}</div>` : ""}
      ${actions ? `<div class="hero-actions" style="margin-top:18px">${actions}</div>` : ""}
    </div>
  </section>`;
}

function dateNav(date) {
  const i = ARCHIVE_DATES.indexOf(date);
  const newer = i > 0 ? ARCHIVE_DATES[i - 1] : null;
  const older = i >= 0 && i < ARCHIVE_DATES.length - 1 ? ARCHIVE_DATES[i + 1] : null;
  return `<div class="date-nav">
    ${newer ? `<a href="/results/${newer}/">${icon("chevronLeft")} ${shortDate(newer)}</a>` : ""}
    <a href="/results/">All dates</a>
    ${older ? `<a href="/results/${older}/">${shortDate(older)} ${icon("chevronRight")}</a>` : ""}
  </div>`;
}

function stickySlots(date, activeSlot) {
  return `<div class="sticky-nav" aria-label="Draw times">
    ${SLOTS.map((s) => {
      const has = RECORDS.get(date)?.slots?.[s];
      const href = has ? `/result/${date}/${s}/` : `/results/${date}/#${s}`;
      return `<a href="${href}"${s === activeSlot ? ' class="active"' : ""}${has ? "" : ` aria-disabled="true" data-live-sticky="${s}"`}>
        <span class="dot" style="${slotStyle(s)}"></span>${SLOT[s].label}<span class="slot-state">· ${SLOT[s].state}</span>
      </a>`;
    }).join("")}
    <a href="/results/${date}/">All draws<span class="slot-date">on ${shortDate(date)}</span></a>
  </div>`;
}

function stepsGrid(steps) {
  return `<div class="steps-grid">${steps
    .map(
      ([n, title, text], i) =>
        `<div class="step"><span class="step-n">${i + 1}</span><h3>${title}</h3><p>${text}</p></div>`,
    )
    .join("")}</div>`;
}

function barRow(label, count, max, suffix = "") {
  const w = max ? Math.max(2, Math.round((count / max) * 100)) : 0;
  return `<div class="bar-row"><span class="n">${esc(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${w}%"></div></div><span class="c">${count}${suffix}</span></div>`;
}

function homeJsonLd() {
  const faq = FAQ_ITEMS.slice(0, 5).map(([q, a]) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") },
  }));
  return [
    {
      "@type": "WebSite",
      "@id": SITE + "/#website",
      name: SITE_NAME,
      url: SITE + "/",
      description:
        "Gazette-verified Lottery Sambad results for the 1 PM, 6 PM and 8 PM draws, with full prize tables, free images and PDFs.",
      inLanguage: ["en-IN", "bn-IN"],
      publisher: { "@id": SITE + "/#organization" },
    },
    {
      "@type": "WebPage",
      "@id": SITE + "/#webpage",
      url: SITE + "/",
      name: `Lottery Sambad Result Today ${shortDate(TARGET_DATE)} — 1, 6 & 8 PM`,
      headline: `Lottery Sambad Result Today ${shortDate(TARGET_DATE)} — 1, 6 & 8 PM`,
      description: `Lottery Sambad result today (${shortDate(TARGET_DATE)}): 1 PM, 6 PM and 8 PM winning numbers, prize tables, result images and PDFs.`,
      datePublished: `${ARCHIVE_DATES[ARCHIVE_DATES.length - 1]}T00:00:00+05:30`,
      dateModified: index.generatedAt,
      isPartOf: { "@id": SITE + "/#website" },
      publisher: { "@id": SITE + "/#organization" },
      inLanguage: "en-IN",
    },
    {
      "@type": "Organization",
      "@id": SITE + "/#organization",
      name: SITE_NAME,
      url: SITE + "/",
      logo: SITE + "/assets/icons/icon-512.png",
      email: EMAIL,
      description:
        "Independent archive of Nagaland and Sikkim state lottery results, cross-checked against official gazettes.",
    },
    { "@type": "FAQPage", mainEntity: faq },
  ];
}

/* ------------------------------------------------------------------ */
/* home                                                                */
/* ------------------------------------------------------------------ */

function boardTimer(slot) {
  const meta = SLOT[slot];
  return `<div class="board-wait" data-board-timer data-draw-at="${meta.time24}" data-draw-label="${meta.label}">
        <div class="bw-head">
          <span class="board-wait-label">Result awaited</span>
          <span class="board-wait-time">Draw at ${meta.time} IST</span>
        </div>
        <div class="bw-clock" role="timer" aria-label="Countdown to the ${meta.label} draw">
          <span class="bw-tile"><b data-t-h>--</b><i>hrs</i></span>
          <span class="bw-tile"><b data-t-m>--</b><i>min</i></span>
          <span class="bw-tile"><b data-t-s>--</b><i>sec</i></span>
        </div>
        <div class="bw-track" aria-hidden="true"><i class="bw-fill" data-t-fill></i></div>
        <p class="bw-status" data-t-status>Numbers usually land 15&ndash;45 minutes after the draw closes.</p>
      </div>`;
}

export function homePage() {
  const date = TARGET_DATE;
  const record =
    TARGET_RECORD || {
      date,
      dateLabel: prettyDate(date),
      dateShort: shortDate(date),
      weekday: weekdayOf(date),
      slots: {},
      slotCount: 0,
    };
  const todaySlots = SLOTS.filter((s) => record.slots?.[s]);
  const verifiedToday = todaySlots.filter((s) => record.slots[s].verified).length;
  const top = STATS.top4.slice(0, 6);
  const max = top[0]?.count || 1;

  const boardCards = SLOTS.map((slot) => {
    const draw = record.slots?.[slot];
    const meta = SLOT[slot];
    const a = assetPaths(date, slot);
    const stateClass = draw ? (draw.verified ? "is-verified" : "is-live") : "is-waiting";
    const second = draw?.prizes?.["2nd"] || [];
    const thumbOk = draw && hasFile(a.thumb);
    const latestSlot = ["8pm", "6pm", "1pm"].find((s) => record.slots?.[s]);
    const thumb = thumbOk
      ? `<a class="board-thumb" href="/result/${date}/${slot}/" tabindex="-1" aria-hidden="true"><picture><source srcset="${a.thumb}" type="image/webp"><img src="${a.png}" alt="" width="540" height="810" loading="lazy" decoding="async"></picture></a>`
      : "";

    if (!draw) {
      return `<article class="board-card is-waiting" style="${slotStyle(slot)}" id="board-${slot}" data-live-pending="${slot}">
      <header class="board-top">
        <span class="slot-pill">${meta.label}</span>
        <span class="board-state">${meta.state}</span>
        <span class="status awaiting"><span class="dot"></span>Awaiting</span>
      </header>
      <p class="board-draw">${meta.state} ${meta.label} draw</p>
      ${boardTimer(slot)}
      <footer class="board-foot">
        <a class="btn btn-ghost btn-small" href="/results/${date}/#${slot}">Date page ${icon("arrow")}</a>
      </footer>
    </article>`;
    }

    return `<article class="board-card ${stateClass}${slot === latestSlot ? " is-latest" : ""}" style="${slotStyle(slot)}" id="board-${slot}" data-live-slot="${slot}">
      <header class="board-top">
        <span class="slot-pill">${meta.label}</span>
        <span class="board-state">${meta.state}</span>
        ${statusBadge(draw, { compact: true, live: date === istDateString() })}
      </header>
      <p class="board-draw">${slot === latestSlot ? `<span class="latest-tag">Latest</span> ` : ""}<a href="/result/${date}/${slot}/">${esc(displayName(draw))}</a></p>
      <div class="board-main">
        <div class="board-info">
          <div class="board-first">
            <span class="board-series">${esc(draw.series)}</span>
            <a class="board-number" href="/result/${date}/${slot}/" data-live-number="${slot}">${esc(draw.first)}</a>
          </div>
          <p class="board-prize">1st Prize · <b>${AMOUNTS["1st"]}</b> · Draw ${esc(draw.drawNumber)}</p>
          <div class="board-second" aria-label="Second prize numbers">
            ${second.slice(0, 5).map((n) => `<span>${esc(n)}</span>`).join("")}
            ${second.length > 5 ? `<span class="more">+${second.length - 5}</span>` : ""}
          </div>
        </div>
        ${thumb}
      </div>
      <footer class="board-foot">
        <a class="btn btn-primary btn-small" href="/result/${date}/${slot}/">Full chart ${icon("arrow")}</a>
        <div class="actions">
          <a class="icon-btn" href="${a.png}" download aria-label="Download ${meta.label} result image">${icon("image")}</a>
          <a class="icon-btn" href="${a.pdf}" download aria-label="Download ${meta.label} result PDF">${icon("pdf")}</a>
        </div>
      </footer>
    </article>`;
  }).join("");

  const dateStrip = `<div class="board-strip" role="navigation" aria-label="Recent result dates">
    ${ARCHIVE_DATES.slice(0, 8)
      .map((d) => {
        const rec = RECORDS.get(d);
        const count = rec?.slotCount || 0;
        const dots = SLOTS.map((s) => `<i class="${rec?.slots?.[s] ? "on" : ""} s${s.replace("pm", "")}"${d === date ? ` data-live-dot="${s}"` : ""}></i>`).join("");
        const month = new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "short" });
        return `<a class="strip-date${d === date ? " today" : ""}" href="/results/${d}/">
        <span class="sd-day">${d.slice(8, 10)}</span>
        <span class="sd-month">${month}</span>
        <span class="sd-dots" aria-hidden="true">${dots}</span>
        <span class="sd-count">${d === date ? `<span data-live-count>${count}</span>` : count}/3</span>
      </a>`;
      })
      .join("")}
    <a class="strip-more" href="/results/">Full archive ${icon("arrow")}</a>
  </div>`;

  const posterTiles = [];
  for (const d of ARCHIVE_DATES) {
    const rec = RECORDS.get(d);
    if (!rec) continue;
    for (const s of ["8pm", "6pm", "1pm"]) {
      const draw = rec.slots?.[s];
      if (!draw) continue;
      const a = assetPaths(d, s);
      if (!hasFile(a.thumb)) continue;
      posterTiles.push({ d, s, draw, a });
      if (posterTiles.length >= 6) break;
    }
    if (posterTiles.length >= 6) break;
  }

  const posterWall = posterTiles.length
    ? `<section class="poster-wall" id="posters" aria-labelledby="posters-title">
  <div class="wrap">
    <div class="wall-head">
      <div>
        <span class="eyebrow">Result posters</span>
        <h2 id="posters-title">The full prize chart for every draw</h2>
        <p>Each verified result is published as a full poster and a print-ready PDF, with the series, first prize, all ten second-prize numbers and the 2nd–5th prize table. Tap a poster to open the chart.</p>
      </div>
      <a class="link-arrow" href="/results/">Browse the archive ${icon("arrow")}</a>
    </div>
    <div class="wall-grid">
      ${posterTiles
        .map(
          ({ d, s, draw, a }) => `<a class="wall-card" style="${slotStyle(s)}" href="/result/${d}/${s}/">
        <span class="wall-media"><img src="${a.thumb}" alt="${esc(SLOT[s].label)} ${esc(SLOT[s].state)} Lottery Sambad result poster for ${esc(shortDate(d))}" width="540" height="810" loading="lazy" decoding="async"></span>
        <span class="wall-body">
          <span class="wall-top"><span class="slot-pill">${SLOT[s].label}</span><span class="wall-date">${esc(shortDate(d))}</span></span>
          <b class="wall-num">${esc(draw.series)} ${esc(draw.first)}</b>
          <span class="wall-meta">${esc(SLOT[s].state)} · ${draw.verified ? "Gazette verified" : "Published"}</span>
        </span>
      </a>`,
        )
        .join("")}
    </div>
  </div>
</section>`
    : "";

  const publishedLine = todaySlots.length
    ? todaySlots
        .map(
          (s) =>
            `the ${SLOT[s].label} ${SLOT[s].state} draw (series <strong>${esc(record.slots[s].series)}</strong>, first prize <strong>${esc(record.slots[s].first)}</strong>)`,
        )
        .join(", ")
    : "no draw has been published yet";
  const pendingSlots = SLOTS.filter((s) => !record.slots?.[s]);
  const nextDrawText = pendingSlots.length
    ? `The ${SLOT[pendingSlots[0]].label} ${SLOT[pendingSlots[0]].state} draw is next at ${SLOT[pendingSlots[0]].time} IST, and its result is expected by ${SLOT[pendingSlots[0]].result} IST.`
    : `All three draws for ${record.dateLabel} are published. The next result is the 1 PM Nagaland draw on the following day.`;
  const brief = `<section class="section" id="brief">
  <div class="wrap">
    <div class="two-col brief">
      <div class="prose">
        <span class="eyebrow">Updated <time datetime="${attr(index.generatedAt)}">${esc(index.generatedAtLabel || `${timeLabel(index.generatedAt)} IST`)}</time></span>
        <h2>Lottery Sambad result ${esc(record.dateLabel)}: the full picture</h2>
        <p>Every Lottery Sambad day carries three separate draws, and they do not share numbers. On ${esc(record.weekday)}, ${esc(record.dateLabel)}, the published results are <span data-live-published-line>${publishedLine}</span>. Each draw has its own series letter, its own five-digit first prize, ten second-prize numbers and a full 2nd–5th prize table. Treat them as three different lotteries that happen to run on the same day.</p>
        <p><span data-live-next>${nextDrawText}</span> Results usually appear 15–45 minutes after a draw closes, and the board above refreshes automatically, so there is no need to reload this page repeatedly or chase screenshots on social media. If you only need one number, the <a href="/checker/">free ticket checker</a> compares your five digits against all five prize tiers in a single step.</p>
        <p>Verification matters more than speed. A result is marked <strong>gazette verified</strong> only after our OCR pass finds the series, the first-prize number and at least eight of the ten second-prize numbers in the official state PDF. Until then the draw is shown as <em>verification pending</em> — the numbers are still usable, but we do not put a verified badge on them. The <a href="/about/#methodology">methodology page</a> explains the exact thresholds, and every draw page links to the source gazette so you can confirm it yourself.</p>
        <p>If you do win, keep the original ticket safe and claim within 30 days at the official lottery office of the state printed on your ticket. No legitimate agent will ask for a fee before releasing a prize. The <a href="/blog/how-to-claim-lottery-sambad-prize/">prize claim walkthrough</a> lists the documents you actually need, and the <a href="/blog/lottery-sambad-result-time-table/">time table guide</a> covers holiday timings.</p>
      </div>
      <aside class="panel brief-facts" aria-label="Today at a glance">
        <span class="eyebrow muted">At a glance</span>
        <dl>
          <div><dt>Result date</dt><dd>${esc(prettyDate(date))}</dd></div>
          <div><dt>Weekday</dt><dd>${esc(record.weekday)}</dd></div>
          <div><dt>Draws published</dt><dd><span data-live-count>${todaySlots.length}</span> of 3</dd></div>
          <div><dt>Verification</dt><dd data-live-verification>${todaySlots.length === 0 ? "Awaiting first draw" : verifiedToday === todaySlots.length ? "Gazette-checked" : "Pending official gazette"}</dd></div>
          <div><dt>Archive depth</dt><dd>${ARCHIVE_DATES.length} dates · ${STATS.draws} draws</dd></div>
          <div><dt>Next draw</dt><dd>${pendingSlots.length ? `${SLOT[pendingSlots[0]].time} IST` : "Tomorrow · 1:00 PM IST"}</dd></div>
        </dl>
        <div class="brief-links">
          <a class="link-arrow" href="/results/${date}/">All draws for ${esc(shortDate(date))} ${icon("arrow")}</a>
          <a class="link-arrow" href="/results/">Old result archive ${icon("arrow")}</a>
          <a class="link-arrow" href="/statistics/">Number frequency report ${icon("arrow")}</a>
        </div>
      </aside>
    </div>
  </div>
</section>`;

  const body = `
<section class="board" id="today">
  <div class="wrap">
    <div class="board-head">
      <div class="board-title">
        <span class="board-eyebrow"><span class="live-dot gold"></span> Lottery Sambad · ${esc(record.weekday)}</span>
        <h1>Lottery Sambad result <em>${esc(record.dateLabel)}</em></h1>
        <p class="board-sub"><span data-live-count>${todaySlots.length}</span> of 3 draws published · updated ${esc(index.generatedAtLabel || timeLabel(index.generatedAt))}</p>
      </div>
      <div class="countdown board-countdown" data-countdown>
        <span class="live-dot gold"></span>
        <span data-countdown-text>Calculating the next draw…</span>
      </div>
    </div>
    <div class="board-grid">${boardCards}</div>
    ${dateStrip}
    <div class="board-meta-row">
      <div class="notice board-notice">
        ${icon("info")}
        <span><b><span data-live-count>${todaySlots.length}</span> of 3 results published</b> for ${esc(record.dateLabel)}. Results usually appear 15–45 minutes after each draw and this board updates automatically.</span>
      </div>
      <div class="board-checker" aria-labelledby="board-checker-title">
        <span class="eyebrow muted">Ticket checker</span>
        <h2 id="board-checker-title">Did your number win?</h2>
        ${checkerForm({ id: "board-checker" })}
      </div>
    </div>
  </div>
</section>

${posterWall}

<section class="quick-section" id="quick">
  <div class="wrap">
    <div class="quick-grid">
      <a class="quick-card" href="/1pm/"><span class="ic">${icon("sun")}</span><span><b>1 PM result</b><span>Nagaland · today</span></span></a>
      <a class="quick-card" href="/6pm/"><span class="ic">${icon("clock")}</span><span><b>6 PM result</b><span>Sikkim · today</span></span></a>
      <a class="quick-card" href="/8pm/"><span class="ic">${icon("moon")}</span><span><b>8 PM result</b><span>Nagaland · today</span></span></a>
      <a class="quick-card" href="/yesterday/"><span class="ic">${icon("calendar")}</span><span><b>Yesterday</b><span>All three draws</span></span></a>
    </div>
    <p class="fresh-line">${icon("clock")} Page updated <strong>${esc(index.generatedAtLabel || timeLabel(index.generatedAt) || prettyDate(date))}</strong> · Guides reviewed <strong>${esc(prettyDate(BLOG_POSTS[0]?.updated || date))}</strong> · <a href="/daily/">Today's daily update</a></p>
  </div>
</section>

${brief}

<section class="section section-alt" id="archive">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Last 7 days</span>
        <h2>Lottery Sambad old results</h2>
        <p>Every date keeps the 1 PM, 6 PM and 8 PM draws together, with an image and PDF for each. The archive covers every date we have published.</p>
      </div>
      <a class="link-arrow" href="/results/">All old results ${icon("arrow")}</a>
    </div>
    ${archiveStrip(LAST7)}
    <div class="archive-legend">
      <span><i class="s1"></i> 1 PM published</span>
      <span><i class="s6"></i> 6 PM published</span>
      <span><i class="s8"></i> 8 PM published</span>
      <span class="muted">Grey dot = result not published yet</span>
    </div>
  </div>
</section>

<section class="section" id="why">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Why this archive</span>
        <h2>Every number, checked twice.</h2>
        <p>Lottery result sites are easy to copy and hard to trust. We show our work: the feed timestamp, the OCR cross-check counts, and a direct link to the official gazette on every draw.</p>
      </div>
    </div>
    <div class="trust-grid">
      <article class="trust-card">
        <span class="ic">${icon("shield")}</span>
        <h3>Gazette cross-check</h3>
        <p>A draw is marked verified only when OCR finds the series, the first-prize number and at least 8 of the 10 second-prize numbers in the official PDF. We also publish the 4-digit match count. <a href="/about/#methodology">Read the methodology</a>.</p>
      </article>
      <article class="trust-card">
        <span class="ic">${icon("clock")}</span>
        <h3>Published in minutes</h3>
        <p>The result feed is checked every few minutes during draw hours. The moment a draw appears, the page, image and PDF are generated. Official gazette verification follows automatically when the scanned PDF is uploaded.</p>
      </article>
      <article class="trust-card">
        <span class="ic">${icon("download")}</span>
        <h3>Free image &amp; PDF</h3>
        <p>Every result has a high-resolution PNG, a print-ready PDF and a combined daily PDF. No login, no subscription, no payment. Each PDF carries a QR code back to the live result page so the numbers stay connected to the source.</p>
      </article>
    </div>
    <div class="notice" style="margin-top:20px">
      ${icon("alert")}
      <span><b>Independent archive.</b> We are not affiliated with any state lottery and we do not sell tickets. Always confirm a prize with the <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland</a> or <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim</a> lottery department before paying anyone a fee.</span>
    </div>
  </div>
</section>

<section class="section section-alt" id="stats">
  <div class="wrap stats-teaser">
    <div>
      <span class="eyebrow">Full archive</span>
      <h2>The numbers that keep showing up.</h2>
      <p>We index every 3rd, 4th and 5th prize number across the archive. These are the most frequent last-4-digit endings. Frequency is not a prediction — every draw is independent — but it is a useful way to sanity-check a number you see shared online.</p>
      <a class="btn btn-ghost" href="/statistics/">Explore all statistics ${icon("arrow")}</a>
    </div>
    <div class="panel" style="padding:24px">
      <div class="bars">
        ${top.map((t) => barRow(t.n, t.count, max)).join("")}
      </div>
      <p class="checker-note">Across ${STATS.numbers.toLocaleString("en-IN")} winning numbers from ${STATS.draws} draws. Updated with every build.</p>
    </div>
  </div>
</section>

<section class="section" id="schedule">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Draw schedule · ${esc(prettyDate(date))}</span>
        <h2>Lottery Sambad result time table for ${esc(weekdayOf(date))}</h2>
        <p>All three draws run every day, including Sundays and public holidays. Results normally appear 15–45 minutes after the draw; the table below shows today’s status and where each result is published.</p>
      </div>
      <a class="link-arrow" href="/blog/lottery-sambad-result-time-table/">Full timetable guide ${icon("arrow")}</a>
    </div>
    <div class="table-scroll">
      <table class="post-table schedule-table">
        <caption>Schedule for ${esc(prettyDate(date))} · all times IST</caption>
        <thead><tr><th scope="col">Draw</th><th scope="col">State</th><th scope="col">Draw time</th><th scope="col">Result by</th><th scope="col">Status on ${esc(shortDate(date))}</th><th scope="col">Open</th></tr></thead>
        <tbody>
          ${SLOTS.map((s) => {
            const d = record.slots?.[s];
            return `<tr><td><strong>${SLOT[s].label}</strong></td><td>${SLOT[s].state}</td><td>${SLOT[s].time}</td><td>${SLOT[s].result}</td><td>${d ? (d.verified ? "Published · gazette verified" : "Published · verification pending") : "Awaiting publication"}</td><td>${d ? `<a href="/result/${date}/${s}/">Result</a>` : `<a href="/results/${date}/#${s}">Date page</a>`}</td></tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  </div>
</section>

<section class="section" id="how">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Ticket guide</span>
        <h2>How to check your Lottery Sambad ticket</h2>
        <p>Four steps, no agent, no fee. The same rules are printed on the back of every ticket and in the official gazette.</p>
      </div>
      <a class="link-arrow" href="/how-to-check/">Full guide ${icon("arrow")}</a>
    </div>
    ${stepsGrid([
      ["Find your draw", "Match the draw time and date printed on your ticket to the 1 PM, 6 PM or 8 PM result.", "Open the result page for that date."],
      ["Check the last 4 digits", "For 3rd, 4th and 5th prizes, only the last four digits of your ticket need to match.", "The first digit and series do not matter for these tiers."],
      ["Check all 5 digits", "For the 2nd prize, all five digits must match. For the 1st prize, the series must match too.", "Other series on the same 5 digits win the consolation prize."],
      ["Claim within 30 days", "Take the original ticket and ID to the official state lottery office. Never pay an agent to release a prize.", "Confirm the address with the official department."],
    ])}
  </div>
</section>

<section class="section" id="guides">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">Guides · reviewed ${esc(prettyDate(BLOG_POSTS[0]?.updated || LATEST_DATE))}</span>
        <h2>Understand the result before you trust it</h2>
        <p>Long-form explainers on ticket checking, prize claims, gazette verification and tax — written for Indian readers, with real dates and no “sure shot” predictions.</p>
      </div>
      <a class="link-arrow" href="/blog/">All ${BLOG_POSTS.length} guides ${icon("arrow")}</a>
    </div>
    <div class="post-grid">
      ${BLOG_POSTS.slice(0, 3)
        .map(
          (post) => `<article class="post-card">
        <a class="post-card-media" href="${blogPostUrl(post)}" tabindex="-1" aria-hidden="true"><img class="post-cover" src="${esc(post.hero)}" alt="${esc(post.heroAlt || post.title)}" width="1200" height="630" loading="lazy" decoding="async"></a>
        <div class="post-card-body">
          <div class="post-meta compact"><span class="post-cat">${esc(post.category)}</span><time datetime="${esc(post.updated)}">Updated ${esc(shortDate(post.updated))}</time><span>${post.readingTime || 9} min</span></div>
          <h3><a href="${blogPostUrl(post)}">${esc(post.title)}</a></h3>
          <p>${esc(post.description)}</p>
          <a class="link-arrow" href="${blogPostUrl(post)}">Read the guide ${icon("arrow")}</a>
        </div>
      </article>`,
        )
        .join("")}
    </div>
  </div>
</section>

<section class="section section-alt" id="faq">
  <div class="wrap faq">
    <div>
      <span class="eyebrow">Questions</span>
      <h2>Lottery Sambad result FAQ</h2>
      <p>Short answers to the questions people ask before trusting a result. The full FAQ covers verification, downloads, claims and corrections.</p>
      <a class="btn btn-ghost" href="/faq/" style="margin-top:18px">Read all answers ${icon("arrow")}</a>
    </div>
    ${faqList(FAQ_ITEMS, { limit: 5 })}
  </div>
</section>`;

  return layout({
    title: `Lottery Sambad Result Today ${shortDate(date)} — 1, 6 & 8 PM`,
    description: `Lottery Sambad result today (${shortDate(date)}): 1 PM, 6 PM and 8 PM winning numbers, prize tables, result images and PDFs.`,
    path: "/",
    body,
    ogImage: "/assets/og/default.png",
    keywords: [
      `lottery sambad result today ${shortDate(date)}`,
      `lottery sambad result ${ddmmyyyy(date)}`,
      `lottery sambad 1pm result today`,
      `lottery sambad 6pm result today`,
      `lottery sambad 8pm result today`,
      "dear lottery result today",
      "nagaland lottery result today",
      "sikkim lottery result today",
      "lottery sambad live result today",
      "lottery sambad result image",
    ],
    jsonLd: homeJsonLd(),
    modified: index.generatedAt,
    preload: ["/assets/fonts/sora-latin.woff2", "/assets/fonts/fraunces-semibold.woff2"],
  });
}

/* ------------------------------------------------------------------ */
/* date page                                                           */
/* ------------------------------------------------------------------ */

/**
 * Placeholder for the current day before the first draw has been published.
 * It keeps every "today" link on the homepage working after the midnight
 * rollover (00:05 IST) and gives date-searchers an honest page instead of a 404.
 */
export function pendingDatePage(date) {
  if (RECORDS.get(date)) return null;
  const path = `/results/${date}/`;
  const dateLabel = prettyDate(date);
  const weekday = weekdayOf(date);
  const yesterday = shiftIsoDate(date, -1);
  const yRecord = RECORDS.get(yesterday);
  const title = `Lottery Sambad Result ${shortDate(date)} — 1 PM, 6 PM & 8 PM draws`;
  const description = `Lottery Sambad result for ${shortDate(date)}, updated as each draw closes: 1 PM, 6 PM and 8 PM winning numbers, images and PDFs.`;

  const body = `
${breadcrumb([["/", "Home"], ["/results/", "Old result"], [path, shortDate(date)]])}
${pageHero({
  eyebrow: `Lottery Sambad · ${weekday}`,
  title: `Lottery Sambad result — ${dateLabel}`,
  lede: `All three draws run today. This page switches from “awaiting publication” to the verified winning numbers the moment each result is released, so you can bookmark it and refresh instead of hunting for a new link.`,
  meta: `<span>${icon("clock")} Draws at 1:00, 6:00 and 8:00 PM IST</span><span>${icon("shield")} Gazette-verified</span>`,
  actions: `<a class="btn btn-primary" href="/1pm/">${icon("sun")} 1 PM hub</a><a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>`,
})}
<div class="wrap">
  ${SLOTS.map(
    (s) => `<section class="draw-section" id="${s}" style="${slotStyle(s)}" data-live-pending="${s}" data-live-date-section="${s}">
      <div class="draw-head">
        <span class="slot-badge">${SLOT[s].label}</span>
        <div>
          <h2>${esc(SLOT[s].state)} ${esc(SLOT[s].label)} draw — ${shortDate(date)}</h2>
          <p class="sub">Draw at ${esc(SLOT[s].time)} IST · result expected by ${esc(SLOT[s].result)} IST</p>
        </div>
        ${statusBadge(null)}
      </div>
      <div class="empty-state" style="margin-top:18px">
        Not published yet. When the draw closes, the series and all five prize tiers appear here with the result image and a free PDF.
        You can also watch the <a href="/${s}/" style="color:var(--gold)">${esc(SLOT[s].label)} result hub</a>, which always shows the newest published chart for this slot.
      </div>
    </section>`,
  ).join("")}

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>What happens at the ${weekday} draw</h2>
        <p>The Nagaland State Lottery runs the 1 PM and 8 PM draws, and the Sikkim State Lottery runs the 6 PM draw. Each one is a five-digit number drawn in a three-letter series, with the same prize structure every day: one first prize of ₹1 crore, then consolation, 2nd, 3rd, 4th and 5th prizes.</p>
        <p>Results are transcribed from the official result feed and then checked against the published gazette before the “verified” badge appears. If a number looks different from a screenshot circulating on social media, the unsigned paper list on this page is the one that matters — social forwards are frequently mistyped within the first few minutes.</p>
        <h2>Why the result is not instant</h2>
        <p>The draw itself takes a few minutes, but the result list has to be signed and released by the lottery department. In practice the 1 PM result is out by about 13:45 IST, the 6 PM result by about 18:45 IST and the 8 PM result by about 20:45 IST. On festival days or when the draw is delayed it can take up to an hour; the page updates automatically on the next refresh after the release.</p>
        <h2>Where to go right now</h2>
        <p>If you are checking a ticket from an earlier draw, the fastest route is the <a href="/checker/">ticket checker</a>, which compares a five-digit number against all five prize tiers. Yesterday’s full set of three results lives on the <a href="/yesterday/">yesterday page</a>${
          yRecord
            ? `, and every archived draw is listed in the <a href="/results/">date archive</a>`
            : ""
        }. Today’s running commentary — timing, series notes and the moment each result lands — is on the <a href="/daily/${date}/">daily update for ${shortDate(date)}</a>.</p>
        ${
          yRecord
            ? `<h2>Still comparing with yesterday?</h2>
        <p>Yesterday, ${esc(yRecord.dateLabel)}, the first prizes were ${SLOTS.filter((s) => yRecord.slots?.[s])
                .map((s) => `${SLOT[s].label} <strong class="paper">${esc(yRecord.slots[s].series)} ${esc(yRecord.slots[s].first)}</strong>`)
                .join(", ")}. Series letters rotate every draw, so a first prize from yesterday will never repeat today — but the last two digits of a number do recur in the 5th prize tier, which is why old result lists are still worth keeping.</p>`
            : ""
        }
      </div>
      <aside class="panel">
        <h3>Today’s draws</h3>
        <ul class="mini-list">
          ${SLOTS.map(
            (s) => `<li><span>${esc(SLOT[s].label)} · ${esc(SLOT[s].state)}</span><b>${esc(SLOT[s].result)} IST</b></li>`,
          ).join("")}
        </ul>
        <p class="checker-note">All times are Indian Standard Time. The lottery is drawn every day of the year, including Sundays and public holidays.</p>
        <a class="btn btn-ghost btn-small btn-block" href="${
          yRecord ? `/results/${yesterday}/` : "/results/"
        }" style="margin-top:14px">${yRecord ? `Open ${shortDate(yesterday)}` : "Open the archive"}</a>
      </aside>
    </div>
  </section>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: "/assets/og/default.png",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": canonical(path) + "#page",
        name: title,
        description,
        url: canonical(path),
        datePublished: `${date}T05:00:00+05:30`,
        dateModified: `${date}T05:00:00+05:30`,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Results", item: SITE + "/results/" },
          { "@type": "ListItem", position: 3, name: shortDate(date), item: canonical(path) },
        ],
      },
    ],
  });
}

export function datePage(date) {
  const record = RECORDS.get(date);
  if (!record) return null;
  const draws = SLOTS.filter((s) => record.slots[s]);
  const a = assetPaths(date, draws[0] || "1pm");
  const path = `/results/${date}/`;
  const title = `Lottery Sambad Result ${record.dateShort} — 1 PM, 6 PM & 8 PM`;
  const description = draws.length
    ? `Lottery Sambad results for ${record.dateShort}: ${draws
        .map((s) => `${SLOT[s].label} ${record.slots[s].series} ${record.slots[s].first}`)
        .join(", ")}. Prize tables, posters and PDFs.`
    : `Lottery Sambad result for ${record.dateShort}: 1 PM, 6 PM and 8 PM winning numbers, prize tables, posters and PDFs.`;

  const body = `
${breadcrumb([["/", "Home"], ["/results/", "Old result"], [path, record.dateShort]])}
${pageHero({
  eyebrow: `Lottery Sambad · ${record.weekday}`,
  title: `Lottery Sambad result — ${record.dateLabel}`,
  lede: `All three draws for ${record.weekday}, ${record.dateLabel}. <span data-live-count>${draws.length}</span> of 3 results published. Open a draw for the full 2nd–5th prize tables, or download the combined daily PDF.`,
  meta: `${draws.map((s) => statusBadge(record.slots[s])).join("")}<span>${icon("clock")} <span data-live-count>${draws.length}</span> of 3 draws published</span>`,
  actions: `${hasFile(a.dailyPdf) ? `<a class="btn btn-primary" href="${a.dailyPdf}" download>${icon("layers")} Download all draws (PDF)</a>` : `<a class="btn btn-primary" href="${assetPaths(date, draws[0]).pdf}" download>${icon("pdf")} Download result PDF</a>`}<a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>`,
})}
${stickySlots(date, "")}
<div class="wrap">
  ${draws.map((s) => drawDetail(date, s, record.slots[s])).join("")}
  ${SLOTS.filter((s) => !record.slots[s])
    .map(
      (s) => `<section class="draw-section" id="${s}" style="${slotStyle(s)}" data-live-pending="${s}" data-live-date-section="${s}">
      <div class="draw-head"><span class="slot-badge">${SLOT[s].label}</span><div><h2>${SLOT[s].state} ${SLOT[s].label} draw</h2><p class="sub">${esc(record.dateLabel)} · ${esc(record.weekday)}</p></div>${statusBadge(null)}</div>
      <div class="empty-state" style="margin-top:22px">This result has not been published yet. The draw is held at ${SLOT[s].time} IST and the result usually appears within 15–45 minutes. Refresh this page or check the <a href="/checker/" style="color:var(--gold)">ticket checker</a>.</div>
    </section>`,
    )
    .join("")}
  <div class="section-tight" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center">
    ${dateNav(date)}
    <a class="link-arrow" href="/results/">Back to old results ${icon("arrow")}</a>
  </div>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: draws[0] ? assetPaths(date, draws[0]).og : "/assets/og/default.png",
    ogType: "article",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": canonical(path) + "#page",
        name: `Lottery Sambad result ${record.dateLabel}`,
        description,
        url: canonical(path),
        datePublished: isoAt(date, "05:00"),
        dateModified: record.generatedAt || isoAt(date, "23:59"),
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: draws.length,
          itemListElement: draws.map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: `${SLOT[s].label} — ${displayName(record.slots[s])}`,
            url: canonical(`/result/${date}/${s}/`),
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Results", item: SITE + "/results/" },
          { "@type": "ListItem", position: 3, name: record.dateShort, item: canonical(path) },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* result page                                                         */
/* ------------------------------------------------------------------ */

/**
 * Placeholder for today's result URL before the build has a draw for that
 * slot. `/assets/live.js` swaps the mount for the full prize chart as soon as
 * the official feed publishes the result, so shares and bookmarks to
 * /result/<today>/<slot>/ never 404 while the rebuild is late. The next build
 * overwrites this file with the normal, indexable result page.
 */
export function pendingResultPage(date, slot) {
  if (date !== TARGET_DATE) return null;
  if (RECORDS.get(date)?.slots?.[slot]) return null;
  const meta = SLOT[slot];
  const path = `/result/${date}/${slot}/`;
  const dateLabel = prettyDate(date);
  const title = `Lottery Sambad ${meta.label} Result ${shortDate(date)} — Live Updates`;
  const description = `Lottery Sambad ${meta.label} result for ${dateLabel} is updating. The draw closes at ${meta.time} IST; winning numbers appear within 15–45 minutes.`;

  const body = `
${breadcrumb([
  ["/", "Home"],
  ["/results/", "Old result"],
  [`/results/${date}/`, shortDate(date)],
  [path, `${meta.label} result`],
])}
${pageHero({
  eyebrow: `${meta.state} State Lottery · ${meta.label} draw`,
  title: `Lottery Sambad ${meta.label} result — ${dateLabel}`,
  lede: `<span data-live-page-lede>The ${meta.label} draw is held at ${meta.time} IST and the result usually appears within 15–45 minutes. This page switches to the winning numbers automatically — no refresh or new link needed.</span>`,
  meta: `<span class="status awaiting" data-live-page-status><span class="dot"></span>Awaiting publication</span><span>${icon("clock")} ${meta.time} IST</span><span>${icon("globe")} ${meta.state}</span><span>${icon("calendar")} ${weekdayOf(date)}</span>`,
  actions: `<a class="btn btn-primary" href="/checker/">${icon("ticket")} Check a ticket</a><a class="btn btn-ghost" href="/results/${date}/">All draws on ${shortDate(date)}</a>`,
})}
<div class="wrap">
  <div class="live-mount" data-live-pending-result="${slot}" style="${slotStyle(slot)}">
    <div class="empty-state" style="margin-top:4px">
      <b>Result awaited.</b> The ${meta.label} draw closes at ${meta.time} IST. The winning series and all five prize tiers appear here the moment the official feed publishes them; the result image and PDF follow with the next build.
    </div>
  </div>

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>How the ${meta.label} result is published</h2>
        <p>The ${meta.state} State Lottery draws five digits in a three-character series. Once the draw is signed off, the result list reaches the official feed — usually between ${meta.result} IST. This page checks that feed directly in your browser, so it can show the numbers before the full site rebuild finishes.</p>
        <p>Social-media forwards are often mistyped in the first few minutes. The numbers shown here are read from the official feed and then cross-checked against the ${meta.state} gazette before the “verified” badge appears. If the two disagree, the gazette is final.</p>
        <h2>How to check a ticket</h2>
        <ol>
          <li><strong>1st prize:</strong> all five digits and the exact series must match. The consolation prize is paid on the same five digits in every other series.</li>
          <li><strong>2nd prize:</strong> all five digits, in any series.</li>
          <li><strong>3rd, 4th and 5th prizes:</strong> the last four digits, in any series.</li>
        </ol>
        <p>Use the free <a href="/checker/">Lottery Sambad ticket checker</a> to compare all five tiers at once, or open the <a href="/${slot}/">${meta.label} result hub</a> for the newest published chart.</p>
        <div class="callout warn"><b>Independent archive.</b> This page is not an official lottery website. Confirm the winning numbers with the <a href="${meta.state === "Sikkim" ? "https://www.sikkimlotteries.com/" : "https://nagalandlotteries.com/"}" target="_blank" rel="noopener nofollow">official ${meta.state} gazette</a> before making a claim.</div>
      </div>
      <aside class="panel">
        <h3>${icon("clock")} ${meta.label} draw</h3>
        <ul class="mini-list">
          <li><span>Draw time</span><b>${meta.time} IST</b></li>
          <li><span>Result window</span><b>${meta.result} IST</b></li>
          <li><span>State</span><b>${meta.state}</b></li>
          <li><span>Prize tiers</span><b>1st–5th + consolation</b></li>
        </ul>
        <p class="checker-note">All times are Indian Standard Time. The draw runs every day, including Sundays and public holidays.</p>
        <a class="btn btn-ghost btn-small btn-block" href="/results/${date}/" style="margin-top:14px">All draws on ${shortDate(date)}</a>
      </aside>
    </div>
  </section>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: "/assets/og/default.png",
    noindex: true,
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": canonical(path) + "#page",
        name: title,
        description,
        url: canonical(path),
        datePublished: `${date}T05:00:00+05:30`,
        dateModified: `${date}T05:00:00+05:30`,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Results", item: SITE + "/results/" },
          { "@type": "ListItem", position: 3, name: shortDate(date), item: canonical(`/results/${date}/`) },
          { "@type": "ListItem", position: 4, name: `${meta.label} result`, item: canonical(path) },
        ],
      },
    ],
  });
}

export function resultPage(date, slot) {
  const record = RECORDS.get(date);
  const draw = record?.slots?.[slot];
  if (!draw) return null;
  const meta = SLOT[slot];
  const path = `/result/${date}/${slot}/`;
  const a = assetPaths(date, slot);
  const verifiedText = draw.verified
    ? `Verified ${timeLabel(draw.verifiedAt)}`
    : "Gazette verification pending";
  const title = `Lottery Sambad ${meta.label} Result ${record.dateShort} — ${draw.series} ${draw.first}`;
  const description = `Lottery Sambad ${meta.label} result for ${record.dateShort}: series ${draw.series}, first prize ${draw.first}. Full 2nd–5th prize numbers, poster and PDF.`;
  const drawTime = slot === "1pm" ? "13:30" : slot === "6pm" ? "18:30" : "20:30";

  const body = `
${breadcrumb([
  ["/", "Home"],
  ["/results/", "Old result"],
  [`/results/${date}/`, record.dateShort],
  [path, `${meta.label} result`],
])}
${pageHero({
  eyebrow: `${meta.state} State Lottery · ${meta.label} draw`,
  title: `${displayName(draw)} result — ${record.dateLabel}`,
  lede: `${meta.label} draw held on ${record.weekday}, ${record.dateLabel}. Series <strong class="paper">${esc(draw.series)}</strong>, first prize <strong class="paper">${esc(draw.first)}</strong>. Every number below is transcribed from the result feed and cross-checked against the official gazette.`,
  meta: `${statusBadge(draw)}<span>${icon("clock")} ${verifiedText}</span><span>${icon("ticket")} Draw ${esc(draw.drawNumber)}</span><span>${icon("globe")} ${meta.state}</span>`,
  actions: `<a class="btn btn-primary" href="${a.png}" download>${icon("image")} Download result image</a><a class="btn btn-ghost" href="${a.pdf}" download>${icon("pdf")} Download PDF</a>`,
})}
${stickySlots(date, slot)}
<div class="wrap">
  ${drawDetail(date, slot, draw, { showHead: false, posterPriority: true })}

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>How to check this ${meta.label} result</h2>
        <p>Your ticket has a five-digit number and a three-character series. The prize tier depends on how many digits match — not on the order of the numbers on your ticket.</p>
        <ol>
          <li><strong>1st prize:</strong> all five digits and the exact series must match. The consolation prize is paid on the same five digits in every other series.</li>
          <li><strong>2nd prize:</strong> all five digits must match, in any series.</li>
          <li><strong>3rd, 4th and 5th prizes:</strong> only the last four digits need to match, in any series.</li>
        </ol>
        <p>Tap any number on this page to copy it. To check a ticket automatically, use the <a href="/checker/">Lottery Sambad ticket checker</a> — it compares all five tiers and adds up every match.</p>
        <h3>Claim window</h3>
        <p>The gazette states that claims must be submitted within <strong>30 days</strong> of the draw. Take the original ticket and a government ID to the official state lottery office. Never pay an agent, “release fee” or courier charge to receive a prize.</p>
        <div class="callout warn"><b>Independent archive.</b> This page is not an official lottery website. Confirm the winning numbers with the <a href="${officialPdfUrl(draw, date) || (meta.state === "Sikkim" ? "https://www.sikkimlotteries.com/" : "https://nagalandlotteries.com/")}" target="_blank" rel="noopener nofollow">official gazette</a> before making a claim.</div>
        <h2>Prize structure</h2>
        ${prizeTable()}
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("calendar")} Same day</h3>
          <div class="history-list">
            ${SLOTS.map((s) => {
              const d = record.slots[s];
              const href = d ? `/result/${date}/${s}/` : `/results/${date}/#${s}`;
              return `<a class="history-row" href="${href}"${s === slot ? ' style="border-color:rgba(233,185,73,.35)"' : ""}>
                <span style="width:46px;color:var(--${s}-ink)">${SLOT[s].label}</span>
                ${d ? `<span class="mono">${esc(d.series)} ${esc(d.first)}</span><b>${d.verified ? "✓" : "…"}</b>` : `<span>Awaited</span><b>—</b>`}
              </a>`;
            }).join("")}
          </div>
          <a class="btn btn-ghost btn-small btn-block" href="/results/${date}/" style="margin-top:12px">All draws on ${shortDate(date)}</a>
        </div>
        <div class="side-card">
          <h3>${icon("calendar")} Archive</h3>
          <p class="checker-note" style="margin:0 0 10px">Every archived result, with image and PDF downloads.</p>
          <a class="btn btn-ghost btn-small btn-block" href="/results/">Open the archive</a>
        </div>
        <div class="side-card">
          <h3>${icon("chart")} Number stats</h3>
          <p class="checker-note" style="margin:0 0 10px">See how often your last four digits have appeared across the archive.</p>
          <a class="btn btn-ghost btn-small btn-block" href="/statistics/">Explore statistics</a>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:16px">
      <div><span class="eyebrow">Keep going</span><h2 style="font-size:28px">Other draws on ${shortDate(date)}</h2></div>
      <a class="link-arrow" href="/results/">All old results ${icon("arrow")}</a>
    </div>
    <div class="draw-grid">
      ${SLOTS.filter((s) => s !== slot)
        .map((s) => drawCard(date, s))
        .join("")}
    </div>
  </section>

  <div class="section-tight" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center">
    ${dateNav(date)}
    <a class="link-arrow" href="/results/${date}/">All draws on ${shortDate(date)} ${icon("arrow")}</a>
  </div>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: a.og,
    ogType: "article",
    article: {
      published: isoAt(date, drawTime),
      modified: draw.verifiedAt || draw.verification?.checkedAt || record.generatedAt || isoAt(date, drawTime),
      section: "Lottery Results",
      tags: [`Lottery Sambad ${meta.label}`, `${meta.state} lottery`, record.dateShort],
    },
    preload: [{ href: a.thumb, as: "image", type: "image/webp", fetchpriority: "high" }],
    jsonLd: [
      {
        "@type": "NewsArticle",
        "@id": canonical(path) + "#article",
        headline: `${displayName(draw)} ${meta.label} result — ${record.dateLabel}`,
        description,
        image: [SITE + a.og, SITE + a.png],
        datePublished: isoAt(date, drawTime),
        dateModified: draw.verifiedAt || draw.verification?.checkedAt || record.generatedAt,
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
        about: { "@type": "Thing", name: `${meta.state} State Lottery` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Results", item: SITE + "/results/" },
          { "@type": "ListItem", position: 3, name: record.dateShort, item: canonical(`/results/${date}/`) },
          { "@type": "ListItem", position: 4, name: `${meta.label} result`, item: canonical(path) },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* archive                                                             */
/* ------------------------------------------------------------------ */

export function archivePage() {
  const groups = new Map();
  for (const date of ARCHIVE_DATES) {
    const key = new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(date);
  }

  const card = (date) => {
    const record = RECORDS.get(date);
    if (!record) return "";
    const rows = SLOTS.map((s) => {
      const d = record.slots[s];
      if (!d) {
        return `<div class="slot-row missing" data-slot-row="${s}" style="${slotStyle(s)}"><span class="s-label"><i></i>${SLOT[s].label}</span><span class="s-num">Awaited</span><span class="s-dl"><a href="/results/${date}/#${s}" aria-label="Open date page">${icon("clock")}</a></span></div>`;
      }
      const a = assetPaths(date, s);
      return `<div class="slot-row" data-slot-row="${s}" style="${slotStyle(s)}">
        <span class="s-label"><i></i>${SLOT[s].label}</span>
        <a class="s-num" href="/result/${date}/${s}/" title="${esc(displayName(d))}">${esc(d.series)} ${esc(d.first)}</a>
        <span class="s-dl">
          <a href="${a.png}" download aria-label="Download ${SLOT[s].label} image">${icon("image")}</a>
          <a href="${a.pdf}" download aria-label="Download ${SLOT[s].label} PDF">${icon("pdf")}</a>
        </span>
      </div>`;
    }).join("");
    return `<article class="archive-card" data-archive-card data-slots="${Object.keys(record.slots).join(" ")}">
      <div class="archive-card-head"><a href="/results/${date}/"><b>${shortDate(date)}</b></a><span>${record.weekday.slice(0, 3)} · ${record.slotCount}/3</span></div>
      ${rows}
    </article>`;
  };

  /* Newest old results with a generated poster on disk, for the 3D gallery. */
  const gallery = [];
  for (const date of ARCHIVE_DATES) {
    const record = RECORDS.get(date);
    if (!record) continue;
    for (const slot of [...SLOTS].reverse()) {
      const draw = record.slots?.[slot];
      if (!draw) continue;
      const a = assetPaths(date, slot);
      if (!hasFile(a.thumb)) continue;
      gallery.push({
        date,
        slot,
        draw,
        record,
        a,
        href: `/result/${date}/${slot}/`,
        label: `${SLOT[slot].label} · ${shortDate(date)}`,
      });
      if (gallery.length >= 12) break;
    }
    if (gallery.length >= 12) break;
  }
  const latestOld = gallery[0] || null;
  const archiveDrawCount = ARCHIVE_DATES.reduce(
    (n, date) => n + Object.keys(RECORDS.get(date)?.slots || {}).length,
    0,
  );

  const galleryCard = ({ date, slot, draw, a, href, label }) => {
    const alt = `Old Lottery Sambad ${SLOT[slot].label} result for ${prettyDate(date)}: ${displayName(draw)}, series ${draw.series}, first prize ${draw.first}`;
    return `<a class="old-card" href="${href}" data-old-card data-label="${attr(label)}" data-name="${attr(displayName(draw))}" data-series="${attr(draw.series)}" data-first="${attr(draw.first)}">
      <img src="${a.thumb}" alt="${attr(alt)}" width="540" height="810" loading="lazy" decoding="async">
      <span class="old-card-tag">${esc(label)}</span>
      <span class="old-card-open">Open result ${icon("arrow")}</span>
    </a>`;
  };

  const latestForSlot = (slot) => {
    for (const date of ARCHIVE_DATES) {
      const draw = RECORDS.get(date)?.slots?.[slot];
      if (draw) return { date, draw };
    }
    return null;
  };

  const slotCard = (slot) => {
    const found = latestForSlot(slot);
    if (!found) return "";
    const meta = SLOT[slot];
    return `<a class="old-slot-card" href="/${slot}/" style="${slotStyle(slot)}">
      <span class="old-slot-top"><span class="old-slot-time">${meta.label}</span><span class="old-slot-state">${meta.state}</span></span>
      <b>${esc(found.draw.series)} ${esc(found.draw.first)}</b>
      <span class="old-slot-date">${shortDate(found.date)} · ${esc(displayName(found.draw))}</span>
      <span class="old-slot-link">Old ${meta.label} results ${icon("arrow")}</span>
    </a>`;
  };

  const faqs = [
    [
      "How far back do old Lottery Sambad results go?",
      `The archive keeps every date the source feed published, currently back to ${shortDate(ARCHIVE_DATES[ARCHIVE_DATES.length - 1])}. Each date holds up to three draws: 1 PM Nagaland, 6 PM Sikkim and 8 PM Nagaland. Dates the feed never published are not guessed or reconstructed.`,
    ],
    [
      "Can I download an old result image or PDF?",
      "Yes. Every draw in the old result list has a high-resolution PNG poster and a print-ready PDF, both free and without a login. Each date also has a combined PDF with all three draws, linked from the date page.",
    ],
    [
      "Where do I find the old 1 PM, 6 PM or 8 PM result?",
      "Use the draw-time cards on this page to open the 1 PM, 6 PM or 8 PM hub, or filter the date list by slot. If you know the date, the date jump control opens that day's page with all three results together.",
    ],
    [
      "Do old results include the full prize table and series?",
      "Yes. Every old result page shows the draw name, draw number, series, first prize, all second to fifth prize numbers and the consolation note. The series matters for the first prize, so compare it as carefully as the five digits.",
    ],
    [
      "Can old winning numbers predict the next draw?",
      "No. Each draw is independent, and a number that appeared last week has exactly the same chance next week. This page is a dated record for checking tickets and claims. We do not publish predictions, leaked numbers or paid tips.",
    ],
    [
      "What if the date I need is not in the archive?",
      "Use the official gazette: the Nagaland or Sikkim lottery department publishes every draw. We do not guess or reconstruct missing dates. If you spot an error in an archived result, email contact@lotterysambad.help with the date and slot.",
    ],
  ];

  const plain = (html) =>
    String(html)
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const body = `
${breadcrumb([["/", "Home"], ["/results/", "Old result"]])}
${pageHero({
  eyebrow: "Old results · previous draws",
  title: "Lottery Sambad old result",
  lede: latestOld
    ? `Every published Lottery Sambad draw in the archive, with the result poster, full 2nd-5th prize table and a PDF download. Newest old result: <strong>${esc(SLOT[latestOld.slot].label)} · ${esc(shortDate(latestOld.date))} - ${esc(latestOld.draw.series)} ${esc(latestOld.draw.first)}</strong>.`
    : "Every published Lottery Sambad draw in the archive, with the result poster, full 2nd-5th prize table and a PDF download.",
  meta: `<span>${icon("refresh")} Updated ${esc(prettyDate(LATEST_DATE))}</span><span>${icon("calendar")} ${ARCHIVE_DATES.length} dates</span><span>${icon("ticket")} ${archiveDrawCount} draws</span><span>${icon("image")} Posters + PDF</span><span>${icon("clock")} 1 PM · 6 PM · 8 PM</span>`,
  actions: `<a class="btn btn-primary" href="#old-results-by-date">${icon("calendar")} Browse by date</a><a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>`,
})}
<div class="wrap">
  ${
    gallery.length
      ? `<section class="old-gallery-section" aria-labelledby="old-gallery-title">
    <div class="section-head old-gallery-head">
      <div><span class="eyebrow">Result images</span><h2 id="old-gallery-title">Old result posters, swipe to browse</h2></div>
      <p>Every poster is generated from the published draw — series, first prize and all five tiers. Open a card for the full old result.</p>
    </div>
    <div class="old-stage" data-old-stage>
      <canvas class="old-canvas" data-old-canvas aria-hidden="true"></canvas>
      <div class="old-fallback" data-old-fallback>
        <div class="old-grid">${gallery.map(galleryCard).join("")}</div>
      </div>
      <div class="old-hud" data-old-hud hidden>
        <button class="old-nav" type="button" data-old-prev aria-label="Previous old result"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="old-caption">
          <a data-old-open href="${latestOld.href}">${esc(latestOld.label)} · ${esc(latestOld.draw.series)} ${esc(latestOld.draw.first)}</a>
          <span data-old-meta>${esc(displayName(latestOld.draw))}</span>
        </div>
        <button class="old-nav" type="button" data-old-next aria-label="Next old result"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>
      <div class="old-dots" data-old-dots hidden></div>
    </div>
    <p class="old-hint">Swipe or drag the posters, use the arrow keys, or tap one to open its prize table, image and PDF.</p>
  </section>`
      : ""
  }

  <section class="section-tight" id="old-results-by-date">
    <div class="section-head">
      <div><span class="eyebrow">By date</span><h2>Old results by date</h2></div>
      <p>Newest first. Filter by draw time or jump straight to a date — every row opens the full result, not just the first prize.</p>
    </div>
    <div class="archive-toolbar" data-archive-toolbar>
      <div class="segmented" role="group" aria-label="Filter by draw time">
        <button type="button" class="active" data-filter="all">All draws</button>
        ${SLOTS.map((s) => `<button type="button" data-filter="${s}">${SLOT[s].label}</button>`).join("")}
      </div>
      <div class="date-jump">
        <label class="sr-only" for="date-jump">Jump to an old result date</label>
        <input id="date-jump" type="date" min="${ARCHIVE_DATES[ARCHIVE_DATES.length - 1]}" max="${ARCHIVE_DATES[0]}" data-date-jump>
        <button class="btn btn-ghost btn-small" type="button" data-date-go>Go</button>
      </div>
    </div>
    <p class="checker-note" style="margin-top:10px">The list covers every date in the archive. Use the date jump for a specific day, or the official gazette for a date we do not hold.</p>
    ${[...groups.entries()]
      .map(
        ([month, dates]) => `<section class="archive-month" data-archive-month>
        <h3>${esc(month)}</h3>
        <div class="archive-grid">${dates.map(card).join("")}</div>
      </section>`,
      )
      .join("")}
  </section>

  <section class="section-tight">
    <div class="section-head">
      <div><span class="eyebrow">By draw time</span><h2>Old 1 PM, 6 PM and 8 PM results</h2></div>
      <p>Each draw has its own name, series and prize table. Pick the time printed on your ticket.</p>
    </div>
    <div class="old-slot-grid">${SLOTS.map(slotCard).join("")}</div>
  </section>

  <section class="section-tight">
    <div class="old-copy-grid">
      <div class="prose">
        <h2>How to check an old Lottery Sambad result</h2>
        <p>An old result is any draw that has already been published and dated. This page keeps every date we hold, so the list grows as new draws are added at the top. Each date holds up to three draws — the Nagaland 1 PM, Sikkim 6 PM and Nagaland 8 PM.</p>
        <ol>
          <li><strong>Find the date.</strong> Use the date jump, the month headings or the draw-time filter. Every date card shows how many of the three draws were published.</li>
          <li><strong>Match the draw time.</strong> Open the 1 PM, 6 PM or 8 PM result printed on your ticket. A number from one slot never applies to another.</li>
          <li><strong>Check every tier.</strong> The first prize needs the correct series and all five digits. The 2nd prize uses five digits; the 3rd, 4th and 5th prizes use the last four digits. The <a href="/checker/">ticket checker</a> does all five tiers at once.</li>
          <li><strong>Save the proof.</strong> Download the poster image or PDF, then confirm the series and first prize in the official gazette linked from the result page.</li>
        </ol>

        <h2>Old result images and PDFs</h2>
        <p>Every old result on this site has a poster generated from the same data as the table: draw name, date, draw number, series, first prize and the complete 2nd–5th prize lists. The PNG is useful for sharing, the PDF is laid out for printing, and the HTML page stays readable on a phone and with a screen reader. Each date also has a combined PDF with all three draws.</p>
        <p>Posters are our own design in the dark-and-gold Lottery Sambad style. They are not copied from another result site, and every image carries the draw date so a forwarded card can be traced back to the correct day.</p>

        <h2>Old numbers are a record, not a prediction</h2>
        <p>Old results help you check a ticket found in a drawer, confirm a claim, or compare the three slots on a date you missed. They cannot predict the next draw. Every draw is independent, and no chart, pattern or “leaked” list changes the odds. This page publishes dated numbers and sources, not tips.</p>

        <h2>Looking for today or yesterday instead?</h2>
        <p>Today's live board is on the <a href="/">homepage</a>, with the <a href="/1pm/">1 PM</a>, <a href="/6pm/">6 PM</a> and <a href="/8pm/">8 PM</a> hubs updating through the day. The most recent complete day is on the <a href="/yesterday/">yesterday page</a>, and the <a href="/daily/">daily update</a> collects each date as it happens. If a result is missing from the archive, the official state gazette is the only safe source.</p>
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("search")} Quick links</h3>
          <div class="old-links">
            <a href="/">Today's result ${icon("arrow")}</a>
            <a href="/yesterday/">Yesterday's result ${icon("arrow")}</a>
            <a href="/1pm/">Old 1 PM results ${icon("arrow")}</a>
            <a href="/6pm/">Old 6 PM results ${icon("arrow")}</a>
            <a href="/8pm/">Old 8 PM results ${icon("arrow")}</a>
            <a href="/daily/">Daily update ${icon("arrow")}</a>
            <a href="/statistics/">Number statistics ${icon("arrow")}</a>
            <a href="/blog/lottery-sambad-old-results-archive/">Old results guide ${icon("arrow")}</a>
            <a href="/about/#methodology">How we verify results ${icon("arrow")}</a>
          </div>
        </div>
        ${
          latestOld
            ? `<div class="side-card old-side-latest">
          <h3>${icon("image")} Latest old result</h3>
          <a class="old-side-poster" href="${latestOld.href}"><img src="${latestOld.a.thumb}" width="540" height="810" loading="lazy" alt="${attr(`Old Lottery Sambad ${SLOT[latestOld.slot].label} result ${shortDate(latestOld.date)} poster`)}"></a>
          <p class="checker-note" style="margin:10px 0 0">${esc(SLOT[latestOld.slot].label)} · ${shortDate(latestOld.date)}<br><b>${esc(latestOld.draw.series)} ${esc(latestOld.draw.first)}</b> · ${esc(displayName(latestOld.draw))}</p>
          <a class="btn btn-ghost btn-small btn-block" style="margin-top:12px" href="${latestOld.href}">Open this result</a>
        </div>`
            : ""
        }
        <div class="side-card">
          <h3>${icon("shield")} Before you claim</h3>
          <p class="checker-note" style="margin:0 0 10px">Claims normally close 30 days after the draw. Keep the original ticket and never pay an agent a release fee.</p>
          <a class="btn btn-ghost btn-small btn-block" href="/blog/how-to-claim-lottery-sambad-prize/">Claim walkthrough</a>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head">
      <div><span class="eyebrow">Questions</span><h2>Old result FAQ</h2></div>
      <p>Dates, downloads and the limits of the old result window.</p>
    </div>
    ${faqList(faqs)}
  </section>

  <div class="section-tight">
    <div class="notice">${icon("info")}<span>Need today's numbers? <a href="/">Open the live board</a>. Need to check a ticket against an old draw? The <a href="/checker/">ticket checker</a> covers every date on this page.</span></div>
  </div>
</div>`;

  return layout({
    title: "Lottery Sambad Old Results — Images, Tables & PDFs",
    description:
      "Old Lottery Sambad results: poster images, prize tables and PDFs for every 1 PM, 6 PM and 8 PM draw in the archive, by date.",
    ogImage: latestOld ? (hasFile(latestOld.a.og) ? latestOld.a.og : latestOld.a.png) : "/assets/og/default.png",
    keywords: [
      "lottery sambad old result",
      "old lottery sambad result",
      "lottery sambad previous result",
      "dear lottery old result",
      "lottery sambad old result image",
      "lottery sambad old result pdf",
      "lottery sambad 1 pm old result",
      "lottery sambad 6 pm old result",
      "lottery sambad 8 pm old result",
    ],
    path: "/results/",
    body,
    scripts: `<script type="module" src="/assets/old-results.js?v=${OLD_VER}"></script>`,
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": SITE + "/results/#page",
        name: "Lottery Sambad old result — previous draws",
        description:
          "Old Lottery Sambad results with poster images, prize tables and PDF downloads for every date in the archive.",
        url: SITE + "/results/",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: ARCHIVE_DATES.length,
          itemListElement: ARCHIVE_DATES.map((date, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: `Lottery Sambad old result ${shortDate(date)}`,
            url: canonical(`/results/${date}/`),
          })),
        },
      },
      {
        "@type": "FAQPage",
        "@id": SITE + "/results/#faq",
        mainEntity: faqs.map(([q, a]) => ({
          "@type": "Question",
          name: plain(q),
          acceptedAnswer: { "@type": "Answer", text: plain(a) },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Old result", item: SITE + "/results/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* checker                                                             */
/* ------------------------------------------------------------------ */

export function checkerPage() {
  const body = `
${breadcrumb([["/", "Home"], ["/checker/", "Ticket checker"]])}
${pageHero({
  eyebrow: "Free · No signup · Full archive",
  title: "Lottery Sambad ticket checker",
  lede: "Enter your ticket number and choose the draw. The checker compares all five prize tiers, adds up every match, and tells you exactly which prize you won — in your browser, without uploading your ticket.",
  meta: `<span>${icon("lock")} Runs locally</span><span>${icon("clock")} Instant result</span><span>${icon("calendar")} ${ARCHIVE_DATES.length} dates of old results</span>`,
})}
<div class="wrap">
  <div class="checker-page">
    <div>
      <div class="checker-panel">
        <div class="mode-toggle" role="group" aria-label="Check mode">
          <button type="button" class="active" data-mode="single">Single ticket</button>
          <button type="button" data-mode="saved">Saved tickets</button>
        </div>
        ${checkerForm({ id: "checker-page" })}
        <div class="check-results" data-check-results></div>
      </div>

      <section class="section-tight">
        <div class="section-head" style="margin-bottom:16px"><div><span class="eyebrow">The rules</span><h2 style="font-size:28px">How the prize tiers match</h2></div></div>
        ${prizeTable()}
        <p class="checker-note" style="margin-top:10px">A single ticket can match more than one tier. The checker adds every match. The 1st prize needs the exact series; the same five digits in another series win the ₹1,000 consolation prize.</p>
      </section>

      <section class="section-tight">
        <div class="section-head" style="margin-bottom:16px"><div><span class="eyebrow">Good to know</span><h2 style="font-size:28px">Before you claim</h2></div></div>
        ${stepsGrid([
          ["Keep the original ticket", "A photo or screenshot is not enough. The physical ticket is the claim instrument.", "Sign the back of the ticket and store it safely."],
          ["Check the claim window", "Claims must be submitted within 30 days of the draw, as printed on the gazette.", "Weekends and public holidays can affect the deadline."],
          ["Go to the official office", "Claims are handled by the state lottery department, not by this website or any agent.", "Carry a government photo ID and the ticket."],
          ["Never pay a fee", "No genuine prize requires an advance payment, courier charge or “tax clearance” via a stranger.", "Report suspicious calls to the official department."],
        ])}
      </section>

      <section class="section-tight">
        <div class="section-head" style="margin-bottom:16px"><div><span class="eyebrow">Questions</span><h2 style="font-size:28px">Ticket checker FAQ</h2></div></div>
        ${faqList(
          [
            FAQ_ITEMS[4],
            [
              "Does the checker store my ticket number?",
              "No. The comparison runs in your browser. If you choose to save a ticket, it is stored in your browser’s localStorage on your own device and is never sent to our server. Clearing your browser data removes it.",
            ],
            FAQ_ITEMS[7],
            [
              "Why does the checker say “result not published”?",
              "The draw may not have been held yet, or the result feed may still be updating. The 1 PM, 6 PM and 8 PM draws usually appear within 15–45 minutes. Try the date page or refresh after a few minutes.",
            ],
          ],
          { limit: 4 },
        )}
      </section>
    </div>
    <aside class="side-stack">
      <div class="side-card">
        <h3>${icon("ticket")} Saved tickets</h3>
        <div class="saved-tickets" data-saved-tickets></div>
        <p class="checker-note" style="margin-top:10px">Saved only on this device. Up to 12 tickets.</p>
      </div>
      <div class="side-card">
        <h3>${icon("shield")} Fair check</h3>
        <p class="checker-note" style="margin:0">The checker uses the same verified numbers shown on the result pages. It does not predict, generate or sell numbers.</p>
        <a class="btn btn-ghost btn-small btn-block" href="/how-to-check/" style="margin-top:12px">Read the full guide</a>
      </div>
      <div class="side-card">
        <h3>${icon("calendar")} Latest draw</h3>
        <p class="checker-note" style="margin:0 0 10px">${esc(LATEST_RECORD.dateLabel)} · ${LATEST_RECORD.slotCount} of 3 results published.</p>
        <a class="btn btn-ghost btn-small btn-block" href="/results/${LATEST_DATE}/">Open ${shortDate(LATEST_DATE)}</a>
      </div>
    </aside>
  </div>
</div>`;

  return layout({
    title: "Lottery Sambad Ticket Checker — Check 1 PM, 6 PM & 8 PM",
    description:
      "Free Lottery Sambad ticket checker for the full archive. Enter your 5-digit number and series to check every prize tier instantly — no signup.",
    path: "/checker/",
    body,
    jsonLd: [
      {
        "@type": "WebApplication",
        name: "Lottery Sambad Ticket Checker",
        url: SITE + "/checker/",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        description:
          "Check a Lottery Sambad ticket against the 1 PM, 6 PM and 8 PM results in the archive.",
        publisher: { "@type": "Organization", name: SITE_NAME, url: SITE + "/" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Ticket checker", item: SITE + "/checker/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* statistics                                                          */
/* ------------------------------------------------------------------ */

export function statisticsPage() {
  const top = STATS.top4;
  const max = top[0]?.count || 1;
  const digitMax = Math.max(...STATS.lastDigit, 1);
  const unique4 = Object.keys(STATS.four).length;
  const unique5 = Object.keys(STATS.five).length;

  const body = `
${breadcrumb([["/", "Home"], ["/statistics/", "Number statistics"]])}
${pageHero({
  eyebrow: "Full archive · 3 draws a day",
  title: "Lottery Sambad number statistics",
  lede: "Every winning number in the archive, indexed. Search your last four digits, see the most frequent endings, and understand how the 1st-prize final digit is distributed. These are descriptive statistics, not predictions.",
  meta: `<span>${icon("chart")} ${STATS.numbers.toLocaleString("en-IN")} winning numbers</span><span>${icon("ticket")} ${STATS.draws} draws</span><span>${icon("shield")} ${STATS.verified} verified</span>`,
})}
<div class="wrap">
  <div class="stat-cards">
    <div class="stat-card"><div class="k">Draws indexed</div><div class="v">${STATS.draws}</div><div class="s">1 PM · 6 PM · 8 PM</div></div>
    <div class="stat-card"><div class="k">Winning numbers</div><div class="v">${STATS.numbers.toLocaleString("en-IN")}</div><div class="s">2nd to 5th prizes</div></div>
    <div class="stat-card"><div class="k">Unique 4-digit</div><div class="v">${unique4.toLocaleString("en-IN")}</div><div class="s">of 10,000 possible</div></div>
    <div class="stat-card"><div class="k">Gazette verified</div><div class="v">${STATS.verified}<span style="font-size:16px;color:var(--muted)">/${STATS.draws}</span></div><div class="s">${pct(STATS.verified, STATS.draws)} of draws</div></div>
  </div>

  <section class="section-tight">
    <div class="lookup-panel">
      <h2>${icon("search")} Search a number</h2>
      <p>Enter the last four digits of your ticket to see every 3rd, 4th or 5th prize match across the archive. Enter all five digits to search 2nd prizes and 1st-prize numbers.</p>
      <form class="input-row" data-number-search style="grid-template-columns:1fr auto;max-width:520px">
        <div class="field">
          <label class="sr-only" for="number-search">4 or 5 digit number</label>
          <input class="input" id="number-search" name="number" inputmode="numeric" maxlength="5" pattern="[0-9]{4,5}" placeholder="e.g. 4823 or 81527" autocomplete="off">
        </div>
        <button class="btn btn-primary" type="submit">Search</button>
      </form>
      <div class="lookup-result" data-number-result role="status" aria-live="polite"></div>
    </div>
  </section>

  <div class="two-col" style="grid-template-columns:1fr 1fr">
    <section class="section-tight">
      <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Frequency</span><h2 style="font-size:26px">Most frequent last-4 endings</h2></div></div>
      <div class="panel" style="padding:20px">
        <div class="bars">${top.map((t) => barRow(t.n, t.count, max)).join("")}</div>
        <p class="checker-note">Counts include 3rd, 4th and 5th prize numbers. A number can appear more than once in the same draw.</p>
      </div>
    </section>
    <section class="section-tight">
      <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Distribution</span><h2 style="font-size:26px">1st prize final digit</h2></div></div>
      <div class="panel" style="padding:20px">
        <div class="bars">${STATS.lastDigit.map((c, d) => barRow(String(d), c, digitMax)).join("")}</div>
        <p class="checker-note">Across ${STATS.draws} first prizes. With a small sample, some unevenness is normal — it is not a signal for the next draw.</p>
      </div>
    </section>
  </div>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Coverage</span><h2 style="font-size:28px">Draws by time</h2></div></div>
    <div class="panel" style="padding:0;overflow:hidden">
      <table class="prize-table">
        <thead><tr><th>Draw</th><th>State</th><th>Draws indexed</th><th>Gazette verified</th><th>Share</th></tr></thead>
        <tbody>${SLOTS.map((s) => {
          const c = STATS.slotCounts[s];
          return `<tr><td><b>${SLOT[s].label}</b></td><td>${SLOT[s].state}</td><td>${c.draws}</td><td>${c.verified}</td><td>${pct(c.verified, c.draws)}</td></tr>`;
        }).join("")}</tbody>
      </table>
    </div>
  </section>

  <div class="notice" style="margin:10px 0 30px">
    ${icon("alert")}
    <span><b>Statistics are not predictions.</b> Every lottery draw is independent. A number being “hot” or “due” does not change its probability. Use these pages to verify a result or understand the archive — not to choose a ticket. If gambling is causing harm, stop and seek support. 18+ only.</span>
  </div>
</div>`;

  return layout({
    title: "Lottery Sambad Number Statistics — Full Archive",
    description:
      "Search Lottery Sambad winning numbers and explore archive stats: frequent last-4 endings, first-prize digit spread and draw coverage.",
    path: "/statistics/",
    body,
    jsonLd: [
      {
        "@type": "Dataset",
        name: "Lottery Sambad winning numbers — full archive",
        description:
          "Indexed 2nd–5th prize winning numbers from the Nagaland and Sikkim state lottery draws, with date and draw-time metadata.",
        url: SITE + "/statistics/",
        temporalCoverage: `${ARCHIVE_DATES[ARCHIVE_DATES.length - 1]}/${ARCHIVE_DATES[0]}`,
        creator: { "@type": "Organization", name: SITE_NAME, url: SITE + "/" },
        isAccessibleForFree: true,
        license: SITE + "/terms/",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Number statistics", item: SITE + "/statistics/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* how to check                                                        */
/* ------------------------------------------------------------------ */

export function howToCheckPage() {
  const body = `
${breadcrumb([["/", "Home"], ["/how-to-check/", "How to check"]])}
${pageHero({
  eyebrow: "Step-by-step guide",
  title: "How to check a Lottery Sambad ticket",
  lede: "A clear, no-nonsense guide to reading the result, matching the prize tiers, and claiming a prize without paying an agent. The same rules apply to the Nagaland 1 PM, Sikkim 6 PM and Nagaland 8 PM draws.",
  meta: `<span>${icon("clock")} 5 minute read</span><span>${icon("shield")} Official-source checked</span>`,
  actions: `<a class="btn btn-primary" href="/checker/">${icon("ticket")} Check a ticket now</a><a class="btn btn-ghost" href="/results/">Browse the archive</a>`,
})}
<div class="wrap">
  <div class="two-col">
    <div class="prose">
      <h2>1. Match the draw date and time</h2>
      <p>Every Lottery Sambad ticket belongs to one draw: <strong>1 PM Nagaland</strong>, <strong>6 PM Sikkim</strong> or <strong>8 PM Nagaland</strong>. Start with the date and time printed on the ticket. A 6 PM number cannot win a 1 PM prize, even if the digits are identical.</p>
      <p>Open the <a href="/results/">old result page</a>, choose the date, then open the correct draw. Each result page shows the draw number, series, first prize and the complete 2nd–5th prize tables.</p>

      <h2>2. Read the prize tiers correctly</h2>
      <p>The number of matching digits decides the tier. The position of the digits on your ticket does not matter — only the digits themselves.</p>
      <table>
        <thead><tr><th>Prize</th><th>What must match</th><th>Amount</th></tr></thead>
        <tbody>
          <tr><td><strong>1st</strong></td><td>All 5 digits + the exact series</td><td>₹1,00,00,000</td></tr>
          <tr><td><strong>Consolation</strong></td><td>Same 5 digits as the 1st prize, any other series</td><td>₹1,000</td></tr>
          <tr><td><strong>2nd</strong></td><td>All 5 digits, any series</td><td>₹10,000</td></tr>
          <tr><td><strong>3rd</strong></td><td>Last 4 digits, any series</td><td>₹500</td></tr>
          <tr><td><strong>4th</strong></td><td>Last 4 digits, any series</td><td>₹250</td></tr>
          <tr><td><strong>5th</strong></td><td>Last 4 digits, any series</td><td>₹120</td></tr>
        </tbody>
      </table>
      <div class="callout"><b>Example.</b> If your ticket is <strong>48231</strong> and the 3rd prize list contains <strong>8231</strong>, you win ₹500 — even though the first digit is different. If the 2nd prize list contains <strong>48231</strong>, you win ₹10,000. If the 1st prize is <strong>48231</strong> in series <strong>64G</strong> and your series is <strong>64G</strong>, you win the 1st prize.</div>

      <h2>3. Check every tier, not just the first prize</h2>
      <p>Most shared result images show only the first prize. That is why people miss smaller wins. Check all five tiers on the result page, or use the <a href="/checker/">ticket checker</a>, which compares the 2nd, 3rd, 4th and 5th prize lists and adds up every match.</p>

      <h2>4. Confirm with the official gazette</h2>
      <p>Every result page links to the official scanned gazette. The gazette is the source of record. If our page and the gazette disagree, the gazette wins. Email <a href="mailto:${EMAIL}">${EMAIL}</a> with the date, draw time and number so we can correct the archive.</p>

      <h2>5. Claim within 30 days</h2>
      <p>The gazette states that claims must be submitted within <strong>30 days</strong> of the draw. The exact office and documents depend on the state:</p>
      <ul>
        <li><strong>Nagaland:</strong> Directorate of State Lotteries, Kohima. Confirm the current claim procedure at <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">nagalandlotteries.com</a>.</li>
        <li><strong>Sikkim:</strong> Sikkim State Lotteries. Confirm the current claim procedure at <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">sikkimlotteries.com</a>.</li>
      </ul>
      <p>Carry the original ticket, a government photo ID, and any form the department asks for. Sign the back of the ticket and keep a photocopy. Do not hand the ticket to an agent who asks for an advance fee.</p>

      <h2>Red flags: how prize scams work</h2>
      <ul>
        <li><strong>“Pay a release fee.”</strong> No genuine lottery asks for money before paying a prize.</li>
        <li><strong>“Send your OTP.”</strong> Nobody needs your OTP, UPI PIN or bank password to verify a ticket.</li>
        <li><strong>“Claim through this WhatsApp number.”</strong> Official claims happen at the state lottery office, not in a chat.</li>
        <li><strong>“Your ticket expires today.”</strong> The 30-day window is printed on the gazette; verify it yourself.</li>
        <li><strong>“Buy this lucky number.”</strong> Numbers have no memory. Nobody can predict a draw.</li>
      </ul>
      <div class="callout warn"><b>We never call you about a prize.</b> LOTTERYSAMBAD.HELP is an information archive. We do not sell tickets, hold prizes, or ask for payments of any kind.</div>

      <h2>If you think you have a winning ticket</h2>
      <ol>
        <li>Photograph the front and back of the ticket.</li>
        <li>Write your name and signature on the back.</li>
        <li>Check the result page and the official gazette.</li>
        <li>Contact the official state lottery department during working hours.</li>
        <li>Keep the original ticket safe until the claim is complete.</li>
      </ol>
      <p>If you are not sure, email us with the date, draw time and ticket number (do not send a photo of the ticket to anyone you do not trust). We can help you read the result, but we cannot claim a prize on your behalf.</p>
    </div>
    <aside class="side-stack">
      <div class="side-card">
        <h3>${icon("ticket")} Quick check</h3>
        <p class="checker-note" style="margin:0 0 12px">The checker covers every draw on the old result page and runs entirely in your browser.</p>
        <a class="btn btn-primary btn-small btn-block" href="/checker/">Open ticket checker</a>
      </div>
      <div class="side-card">
        <h3>${icon("shield")} Official sources</h3>
        <div class="footer-links">
          <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries ↗</a>
          <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries ↗</a>
        </div>
      </div>
      <div class="side-card">
        <h3>${icon("calendar")} Latest results</h3>
        <div class="history-list">
          ${SLOTS.map((s) => {
            const d = LATEST_RECORD.slots[s];
            const href = d ? `/result/${LATEST_DATE}/${s}/` : `/results/${LATEST_DATE}/#${s}`;
            return `<a class="history-row" href="${href}"><span style="width:46px;color:var(--${s}-ink)">${SLOT[s].label}</span>${d ? `<span class="mono">${esc(d.series)} ${esc(d.first)}</span>` : "<span>Awaited</span>"}</a>`;
          }).join("")}
        </div>
      </div>
    </aside>
  </div>
</div>`;

  return layout({
    title: "How to Check a Lottery Sambad Ticket — Prize Rules",
    description:
      "Step-by-step Lottery Sambad ticket guide: match 4 digits for 3rd–5th prizes, all 5 for 2nd, series plus 5 for 1st, then verify and claim within 30 days.",
    path: "/how-to-check/",
    body,
    jsonLd: [
      {
        "@type": "HowTo",
        name: "How to check a Lottery Sambad ticket",
        description:
          "Match your ticket against the 1 PM, 6 PM or 8 PM result, check every prize tier, confirm with the official gazette and claim within 30 days.",
        totalTime: "PT5M",
        step: [
          ["Match the draw date and time", "Identify whether the ticket belongs to the 1 PM Nagaland, 6 PM Sikkim or 8 PM Nagaland draw."],
          ["Read the prize tiers", "1st needs all 5 digits and the series; 2nd needs all 5; 3rd–5th need the last 4."],
          ["Check every tier", "Open the full result or use the ticket checker to compare all five prize lists."],
          ["Confirm with the official gazette", "Open the official PDF linked on the result page; the gazette is the source of record."],
          ["Claim within 30 days", "Take the original ticket and ID to the official state lottery office. Never pay an agent."],
        ].map(([name, text]) => ({
          "@type": "HowToStep",
          name,
          text,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "How to check", item: SITE + "/how-to-check/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* about                                                               */
/* ------------------------------------------------------------------ */

export function aboutPage() {
  const body = `
${breadcrumb([["/", "Home"], ["/about/", "About & methodology"]])}
${pageHero({
  eyebrow: "Transparency",
  title: "About LOTTERYSAMBAD.HELP",
  lede: "An independent, ad-light archive of Nagaland and Sikkim state lottery results. We publish the numbers fast, show our verification, and link every draw back to the official gazette.",
  meta: `<span>${icon("calendar")} ${ARCHIVE_DATES.length} dates archived</span><span>${icon("ticket")} ${DRAW_TOTAL} draws</span><span>${icon("shield")} ${VERIFIED_TOTAL} gazette-verified</span>`,
})}
<div class="wrap">
  <div class="two-col">
    <div class="prose">
      <h2 id="why">Why this site exists</h2>
      <p>Lottery Sambad is published three times a day, and the first version of a result is often a screenshot with missing prize tiers, a wrong series, or no date. People share it before anyone checks it. The cost of a wrong number is high: someone travels to a claim office, pays an agent, or misses a real prize.</p>
      <p>This site was built around one rule: <strong>show the evidence, not just the number</strong>. Every result page carries the series, the first prize, the full 2nd–5th prize tables, a verification panel, the official gazette link, and a timestamp. If we cannot verify a draw yet, the page says so.</p>

      <h2 id="methodology">How verification works</h2>
      <p>The pipeline runs in four steps:</p>
      <ol>
        <li><strong>Collect.</strong> A structured result feed is checked every few minutes during draw hours. Each draw is validated for the five-digit first prize, ten five-digit second prizes, ten 4-digit third prizes, ten 4-digit fourth prizes and one hundred 4-digit fifth prizes.</li>
        <li><strong>Publish.</strong> The page, result image and PDF are generated from the validated record. The timestamp on the page is the time the record was written, not a vague “updated today”.</li>
        <li><strong>Cross-check.</strong> When the official scanned gazette is uploaded, it is rendered and OCR’d. A draw is marked <strong>Gazette verified</strong> only when the series, the first-prize number and at least 8 of the 10 second-prize numbers are found. We also count how many of the 120 four-digit prize numbers are present and display that count.</li>
        <li><strong>Correct.</strong> If a verification fails, the draw stays published but visibly pending. Corrections are applied to the data, the image, the PDF and the page in the same build.</li>
      </ol>
      <div class="callout"><b>Current status:</b> ${VERIFIED_TOTAL} of ${DRAW_TOTAL} draws in the archive are gazette-verified. The remaining draw${DRAW_TOTAL - VERIFIED_TOTAL === 1 ? " is" : "s are"} waiting for the official PDF or a clean OCR pass. Verification counts are shown on every result page.</div>

      <h2>What we publish — and what we do not</h2>
      <table>
        <thead><tr><th>We publish</th><th>We do not</th></tr></thead>
        <tbody>
          <tr><td>Winning numbers from the result feed</td><td>Sell lottery tickets or numbers</td></tr>
          <tr><td>Full 2nd–5th prize tables</td><td>Accept payments for prizes</td></tr>
          <tr><td>Result images and PDFs</td><td>Ask for OTPs, UPI PINs or bank passwords</td></tr>
          <tr><td>Official gazette links</td><td>Claim to be a government website</td></tr>
          <tr><td>Verification counts and timestamps</td><td>Guarantee that a number is a winning ticket</td></tr>
        </tbody>
      </table>

      <h2 id="sources">Official sources</h2>
      <p>The only sources of record are the state lottery departments. We link to them on every result page and keep the links stable:</p>
      <ul>
        <li><a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries</a> — 1 PM and 8 PM draws, official gazette PDFs under <code>/old_results/</code>.</li>
        <li><a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries</a> — 6 PM draw, official gazette PDFs under <code>/old_results/</code>.</li>
      </ul>
      <p>We are not affiliated with either department. If a link changes, email us and we will update it.</p>

      <h2>Independence and site safety</h2>
      <ul>
        <li><strong>No ticket sales.</strong> There is no checkout, wallet, deposit or “buy ticket” button anywhere on this site.</li>
        <li><strong>No prize handling.</strong> We never hold, transfer or release prize money. We cannot claim a prize for you.</li>
        <li><strong>No account.</strong> The ticket checker runs in your browser. Saved tickets stay in your browser’s localStorage.</li>
        <li><strong>No executable downloads.</strong> The only downloads are PNG images and PDF documents generated from the result data.</li>
        <li><strong>No pop-ups or redirects.</strong> Outbound links go to the official lottery departments or to the social share URLs you choose.</li>
        <li><strong>HTTPS everywhere.</strong> The site is served over HTTPS and does not ask for personal information.</li>
      </ul>

      <h2>Corrections policy</h2>
      <p>If you find a discrepancy, email <a href="mailto:${EMAIL}">${EMAIL}</a> with the date, draw time and the number. Include a screenshot of the official gazette if possible. We investigate the same day, correct the data and regenerate the image/PDF, and add a note to the result page when the correction is material. The official gazette always prevails over this archive.</p>

      <h2>Editorial contact</h2>
      <p><strong>Email:</strong> <a href="mailto:${EMAIL}">${EMAIL}</a><br>
      <strong>Corrections:</strong> same address, subject line “Correction — [date] [draw]”.<br>
      <strong>Response time:</strong> usually within one working day. We cannot answer questions about individual claims; please contact the official state lottery department for those.</p>

      <div class="callout warn"><b>Play responsibly.</b> Lottery participation is restricted to adults 18+. It is prohibited in several Indian states. Never spend money you cannot afford to lose, and never borrow to buy a ticket. If gambling is causing harm, stop and seek local support.</div>
    </div>
    <aside class="side-stack">
      <div class="side-card">
        <h3>${icon("shield")} Verification at a glance</h3>
        <div class="verify-box">
          <div class="row"><span>Draws archived</span><b>${DRAW_TOTAL}</b></div>
          <div class="row"><span>Gazette verified</span><b class="ok">${VERIFIED_TOTAL}</b></div>
          <div class="row"><span>Awaiting gazette check</span><b>${DRAW_TOTAL - VERIFIED_TOTAL}</b></div>
          <div class="row"><span>Archive window</span><b>${ARCHIVE_DATES.length} days</b></div>
          <div class="row"><span>Last build</span><b>${esc(timeLabel(index.generatedAt))}</b></div>
        </div>
      </div>
      <div class="side-card">
        <h3>${icon("external")} Official links</h3>
        <div class="footer-links">
          <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries ↗</a>
          <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries ↗</a>
        </div>
      </div>
      <div class="side-card">
        <h3>${icon("mail")} Contact</h3>
        <p class="checker-note" style="margin:0 0 10px">Corrections, source changes or accessibility issues.</p>
        <a class="btn btn-ghost btn-small btn-block" href="mailto:${EMAIL}">${EMAIL}</a>
      </div>
    </aside>
  </div>
</div>`;

  return layout({
    title: "About & Verification Methodology — LOTTERYSAMBAD.HELP",
    description:
      "How LOTTERYSAMBAD.HELP collects, verifies and corrects Lottery Sambad results, with gazette OCR checks, official sources and a corrections policy.",
    path: "/about/",
    body,
    jsonLd: [
      {
        "@type": "AboutPage",
        name: "About LOTTERYSAMBAD.HELP",
        url: SITE + "/about/",
        description:
          "Independent Lottery Sambad result archive with gazette verification, official source links and a corrections policy.",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "About & methodology", item: SITE + "/about/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

export function faqPage() {
  const body = `
${breadcrumb([["/", "Home"], ["/faq/", "FAQ"]])}
${pageHero({
  eyebrow: "Answers",
  title: "Lottery Sambad result FAQ",
  lede: "Verification, downloads, ticket checking, claim deadlines and corrections — the questions readers ask most, answered without the runaround.",
  meta: `<span>${icon("clock")} 4 minute read</span><span>${icon("shield")} Official-source checked</span>`,
})}
<div class="wrap">
  <div class="two-col">
    <div>${faqList(FAQ_ITEMS)}</div>
    <aside class="side-stack">
      <h2 class="sr-only">Help and official sources</h2>
      <div class="side-card">
        <h3>${icon("ticket")} Still unsure?</h3>
        <p class="checker-note" style="margin:0 0 12px">Run your number through the checker. It compares all five prize tiers and shows every match.</p>
        <a class="btn btn-primary btn-small btn-block" href="/checker/">Open ticket checker</a>
      </div>
      <div class="side-card">
        <h3>${icon("mail")} Report a mistake</h3>
        <p class="checker-note" style="margin:0 0 10px">Include the date, draw time and number. A gazette screenshot helps.</p>
        <a class="btn btn-ghost btn-small btn-block" href="mailto:${EMAIL}">${EMAIL}</a>
      </div>
      <div class="side-card">
        <h3>${icon("shield")} Official sources</h3>
        <div class="footer-links">
          <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries ↗</a>
          <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries ↗</a>
        </div>
      </div>
    </aside>
  </div>
</div>`;

  return layout({
    title: "Lottery Sambad FAQ — Results, Verification & Claims",
    description:
      "Answers to common Lottery Sambad questions: result timings, gazette verification, free image and PDF downloads, ticket checking and claim deadlines.",
    path: "/faq/",
    body,
    jsonLd: [
      {
        "@type": "FAQPage",
        mainEntity: FAQ_ITEMS.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "FAQ", item: SITE + "/faq/" },
        ],
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* legal + contact                                                     */
/* ------------------------------------------------------------------ */

export function legalPage(kind) {
  const pages = {
    disclaimer: {
      title: "Disclaimer — LOTTERYSAMBAD.HELP",
      h1: "Disclaimer",
      description:
        "LOTTERYSAMBAD.HELP is an independent information archive. It is not affiliated with any state lottery and does not sell tickets or handle prize claims.",
      body: `
        <p>LOTTERYSAMBAD.HELP is an independent, privately operated information archive. It is <strong>not</strong> affiliated with, endorsed by, sponsored by, or operated by the Nagaland State Lotteries, the Sikkim State Lotteries, the Government of Nagaland, the Government of Sikkim, or any other government body.</p>
        <h2>No ticket sales or prize handling</h2>
        <p>We do not sell lottery tickets, accept deposits, run draws, hold prize money, or process claims. We cannot release a prize, expedite a claim, or act as an agent for any lottery department. Anyone who claims otherwise while using our name is not acting on our behalf.</p>
        <h2>Information only</h2>
        <p>Results are transcribed from a structured feed and cross-checked against official scanned gazettes. They are provided for information only. Despite our verification process, errors, omissions and delays are possible. The <strong>official gazette published by the state lottery department is the source of record</strong> and prevails over this archive in every case.</p>
        <h2>No guarantee of winning</h2>
        <p>Nothing on this site is a prediction, recommendation or guarantee. Lottery draws are independent events. A number’s past frequency does not change its future probability. Do not use this site to decide whether to buy a ticket.</p>
        <h2>Eligibility</h2>
        <p>Lottery participation is restricted to adults aged 18 or older and is prohibited in several Indian states. It is your responsibility to comply with the laws that apply to you. If you are under 18, do not use this site to participate in any lottery.</p>
        <h2>External links</h2>
        <p>We link to official lottery departments and social sharing services. We do not control those sites and are not responsible for their content, availability or privacy practices.</p>
        <h2>Responsible play</h2>
        <p>Lotteries are a form of gambling. Never spend money you cannot afford to lose, never borrow to buy a ticket, and never chase losses. If gambling is causing harm to you or someone you know, stop and seek local support.</p>
        <h2>Contact</h2>
        <p>Questions about this disclaimer: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`,
    },
    privacy: {
      title: "Privacy Policy — LOTTERYSAMBAD.HELP",
      h1: "Privacy policy",
      description:
        "What LOTTERYSAMBAD.HELP does and does not collect. No accounts, no ticket uploads, no advertising trackers; saved tickets stay in your browser.",
      body: `
        <p>This policy explains what happens to information when you use LOTTERYSAMBAD.HELP. The short version: we do not ask for an account, we do not upload your ticket, and the ticket checker runs in your browser.</p>
        <h2>Information you enter</h2>
        <p>The ticket checker accepts a five-digit number, an optional series, a date and a draw time. The comparison is performed locally in your browser against a result file. The number is <strong>not sent to our server</strong> and is not stored by us.</p>
        <p>If you choose “Save ticket”, the number and draw details are written to your browser’s <code>localStorage</code>. That data stays on your device, is visible only to you, and can be removed with the delete button or by clearing your browser data.</p>
        <h2>Server logs</h2>
        <p>Our hosting provider may keep standard access logs (IP address, user agent, requested URL, timestamp) for security and reliability. We do not use these logs to identify individual readers or to build profiles.</p>
        <h2>Cookies and analytics</h2>
        <p>We do not set advertising cookies and we do not run third-party advertising or cross-site tracking scripts. If we add privacy-respecting analytics in the future, this policy will be updated before it goes live.</p>
        <h2>Downloads</h2>
        <p>Result images and PDFs are served as static files. Downloading them does not require an account and does not trigger a payment.</p>
        <h2>Children</h2>
        <p>The site is intended for adults 18+. We do not knowingly collect personal information from children.</p>
        <h2>Your choices</h2>
        <p>You can clear saved tickets at any time from the ticket checker page, or by clearing site data in your browser. You can email <a href="mailto:${EMAIL}">${EMAIL}</a> with privacy questions.</p>
        <h2>Changes</h2>
        <p>If this policy changes materially, the “last updated” date below will change and the new policy will be published on this page.</p>
        <p class="muted"><em>Last updated: 2 December 2026.</em></p>`,
    },
    terms: {
      title: "Terms of Use — LOTTERYSAMBAD.HELP",
      h1: "Terms of use",
      description:
        "Terms governing the use of LOTTERYSAMBAD.HELP, an independent Lottery Sambad result archive. Information only; official gazette prevails.",
      body: `
        <p>By using LOTTERYSAMBAD.HELP you agree to these terms. If you do not agree, please do not use the site.</p>
        <h2>1. Information service</h2>
        <p>The site provides an independent archive of lottery results, statistics and downloadable result documents. It is an information service, not a lottery operator, ticket seller, payment processor or claim agent.</p>
        <h2>2. Accuracy and the official gazette</h2>
        <p>We work to publish accurate results and show our verification. However, the site is provided “as is” and “as available”, without warranties of any kind. The official gazette published by the relevant state lottery department is the source of record and prevails over this archive. Always confirm a winning number with the official source before making a claim or paying any fee.</p>
        <h2>3. Acceptable use</h2>
        <p>You may view, download and share result images and PDFs for personal, non-commercial use. You may not scrape the site at a rate that degrades service, misrepresent the site as official, remove attribution, or use the content to defraud anyone.</p>
        <h2>4. Intellectual property</h2>
        <p>The site’s design, generated result cards, PDF layout and original text are owned by LOTTERYSAMBAD.HELP. Winning numbers and official gazettes are public records of the respective state lottery departments. Our use of those records is for reporting and verification.</p>
        <h2>5. Limitation of liability</h2>
        <p>To the maximum extent permitted by law, LOTTERYSAMBAD.HELP and its operators are not liable for any indirect, incidental or consequential loss arising from the use of the site, including missed claims, travel costs, or reliance on an unverified result. Nothing in these terms limits liability that cannot be limited by law.</p>
        <h2>6. Third-party links</h2>
        <p>Links to official lottery departments and social sharing services are provided for convenience. We do not control and are not responsible for those services.</p>
        <h2>7. Changes</h2>
        <p>We may update these terms. The current version is always published on this page. Continued use after a change constitutes acceptance of the updated terms.</p>
        <h2>8. Governing law</h2>
        <p>These terms are governed by the laws of India. Any dispute is subject to the exclusive jurisdiction of the courts at Kohima, Nagaland.</p>
        <p class="muted"><em>Last updated: 2 December 2026.</em></p>`,
    },
  };
  const page = pages[kind];
  if (!page) return null;
  return layout({
    title: page.title,
    description: page.description,
    path: `/${kind}/`,
    body: `${breadcrumb([["/", "Home"], [`/${kind}/`, page.h1]])}${pageHero({
      eyebrow: "Legal",
      title: page.h1,
      lede: page.description,
    })}<div class="wrap"><div class="prose" style="padding-bottom:40px">${page.body}</div></div>`,
  });
}

export function contactPage() {
  const body = `
${breadcrumb([["/", "Home"], ["/contact/", "Contact"]])}
${pageHero({
  eyebrow: "Contact",
  title: "Talk to the archive",
  lede: "Corrections, source changes, accessibility issues or press questions. We read every email, but we cannot process prize claims or give legal advice.",
  meta: `<span>${icon("mail")} ${EMAIL}</span><span>${icon("clock")} Usually within one working day</span>`,
})}
<div class="wrap">
  <div class="two-col">
    <div class="prose">
      <h2>Email us</h2>
      <p><a href="mailto:${EMAIL}" style="font-size:18px">${EMAIL}</a></p>
      <p>To help us respond quickly, use one of these subject lines:</p>
      <ul>
        <li><strong>Correction — [date] [1 PM / 6 PM / 8 PM]</strong> — a number looks wrong. Include the number and, if possible, a screenshot of the official gazette.</li>
        <li><strong>Source link — [state]</strong> — an official gazette URL has changed or is broken.</li>
        <li><strong>Accessibility</strong> — something on the site is hard to use with a keyboard, screen reader or small screen.</li>
        <li><strong>Press / research</strong> — questions about the archive or methodology.</li>
      </ul>
      <h2>What we cannot do</h2>
      <ul>
        <li>We cannot check a ticket you have not described (send the date, draw time and number — never send OTPs or bank details).</li>
        <li>We cannot claim a prize, release a prize, or contact a lottery office on your behalf.</li>
        <li>We cannot tell you which number to buy, or predict a draw.</li>
      </ul>
      <h2>Official lottery departments</h2>
      <p>For claims and official confirmations, contact the source:</p>
      <ul>
        <li><a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries</a> — 1 PM and 8 PM draws.</li>
        <li><a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries</a> — 6 PM draw.</li>
      </ul>
      <div class="callout warn"><b>Beware of impersonation.</b> We will never call, WhatsApp or Telegram you about a prize, ask for an OTP, or request a fee. If someone does, stop the conversation and report it to the official department.</div>
    </div>
    <aside class="side-stack">
      <div class="side-card">
        <h3>${icon("mail")} Direct email</h3>
        <p class="checker-note" style="margin:0 0 10px">One address, no ticket form, no account.</p>
        <a class="btn btn-primary btn-small btn-block" href="mailto:${EMAIL}">${EMAIL}</a>
      </div>
      <div class="side-card">
        <h3>${icon("shield")} Official sources</h3>
        <div class="footer-links">
          <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">Nagaland State Lotteries ↗</a>
          <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">Sikkim State Lotteries ↗</a>
        </div>
      </div>
      <div class="side-card">
        <h3>${icon("info")} Corrections</h3>
        <p class="checker-note" style="margin:0">We investigate corrections the same day and regenerate the image and PDF when a fix is confirmed. See the <a href="/about/#methodology">methodology</a>.</p>
      </div>
    </aside>
  </div>
</div>`;

  return layout({
    title: "Contact — LOTTERYSAMBAD.HELP",
    description:
      "Contact LOTTERYSAMBAD.HELP for result corrections, official source changes, accessibility issues or press questions. We cannot process prize claims.",
    path: "/contact/",
    body,
    jsonLd: [
      {
        "@type": "ContactPage",
        name: "Contact LOTTERYSAMBAD.HELP",
        url: SITE + "/contact/",
        mainEntity: {
          "@type": "Organization",
          name: SITE_NAME,
          email: EMAIL,
          url: SITE + "/",
        },
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* Bengali home                                                        */
/* ------------------------------------------------------------------ */

const BN_FAQ = [
  [
    "লটারি সংবাদের ফলাফল কখন প্রকাশিত হয়?",
    "প্রতিদিন তিনটি ড্র হয়: দুপুর ১টা (নাগাল্যান্ড), সন্ধ্যা ৬টা (সিকিম) এবং রাত ৮টা (নাগাল্যান্ড)। ড্রয়ের ১৫–৪৫ মিনিটের মধ্যে ফলাফল সাধারণত প্রকাশিত হয়। আমরা ফলাফল পাওয়ার সঙ্গে সঙ্গে পেজ, ছবি ও PDF প্রকাশ করি এবং অফিসিয়াল গেজেট এলে যাচাই করি।",
  ],
  [
    "এই সাইটটি কি অফিসিয়াল লটারি সংবাদ ওয়েবসাইট?",
    "না। এটি একটি স্বতন্ত্র আর্কাইভ। আমরা নাগাল্যান্ড বা সিকিম রাজ্য লটারির সঙ্গে যুক্ত নই। আমরা টিকিট বিক্রি করি না, টাকা নিই না এবং কোনো পুরস্কার হস্তান্তর করি না। প্রতিটি পেজে অফিসিয়াল গেজেটের লিঙ্ক থাকে।",
  ],
  [
    "আমার টিকিট জিতেছে কিনা কীভাবে দেখব?",
    "টিকিট চেকারে তারিখ ও ড্রয়ের সময় বেছে নিয়ে ৫ সংখ্যার টিকিট নম্বর ও সিরিজ লিখুন। ৩য়, ৪র্থ ও ৫ম পুরস্কারের জন্য শেষ ৪ সংখ্যা, ২য় পুরস্কারের জন্য সব ৫ সংখ্যা, এবং ১ম পুরস্কারের জন্য ৫ সংখ্যা ও সঠিক সিরিজ মিলতে হবে।",
  ],
  [
    "ফলাফলের ছবি বা PDF কি ফ্রি?",
    "হ্যাঁ। প্রতিটি ড্রয়ের উচ্চ-রেজোলিউশন PNG, প্রিন্ট-রেডি PDF এবং প্রতিদিনের সব ড্রয়ের একটি কম্বাইন্ড PDF সম্পূর্ণ ফ্রি। কোনো লগইন, সাবস্ক্রিপশন বা পেমেন্ট লাগে না।",
  ],
];

function bnDrawCard(date, slot) {
  const record = RECORDS.get(date);
  const draw = record?.slots?.[slot];
  const meta = SLOT[slot];
  if (!draw) {
    return `<article class="draw-card pending" style="${slotStyle(slot)}" data-live-pending="${slot}">
      <div class="draw-card-top"><span class="slot-pill">${meta.label}</span><span class="state">${meta.state}</span>${statusBadge(null, { compact: true })}</div>
      <h3>${meta.label} ড্র</h3>
      <div class="first-line"><span class="first-number pending">অপেক্ষমাণ</span></div>
      <p class="amount">ড্র হয় <b>${meta.time} IST</b>-এ। ফলাফল কয়েক মিনিটের মধ্যে প্রকাশ করা হবে।</p>
    </article>`;
  }
  const a = assetPaths(date, slot);
  return `<article class="draw-card" style="${slotStyle(slot)}">
    <div class="draw-card-top"><span class="slot-pill">${meta.label}</span><span class="state">${meta.state}</span>${statusBadge(draw, { compact: true, live: date === istDateString() })}</div>
    <h3><a href="/result/${date}/${slot}/">${esc(displayName(draw))}</a></h3>
    <div class="first-line"><span class="series-badge">${esc(draw.series)}</span><span class="first-number">${esc(draw.first)}</span></div>
    <div class="amount">১ম পুরস্কার <b>${AMOUNTS["1st"]}</b> · ড্র ${esc(draw.drawNumber)}</div>
    <div class="mini-numbers">${(draw.prizes?.["2nd"] || []).slice(0, 4).map((n) => `<span>${esc(n)}</span>`).join("")}</div>
    <div class="draw-card-foot">
      <a class="link-arrow" href="/result/${date}/${slot}/">সম্পূর্ণ ফলাফল ${icon("arrow")}</a>
      <div class="actions">
        <a class="icon-btn" href="${a.png}" download aria-label="ফলাফলের ছবি ডাউনলোড">${icon("image")}</a>
        <a class="icon-btn" href="${a.pdf}" download aria-label="ফলাফলের PDF ডাউনলোড">${icon("pdf")}</a>
      </div>
    </div>
  </article>`;
}

export function bengaliPage() {
  const date = TARGET_DATE;
  const record =
    TARGET_RECORD || {
      date,
      dateLabel: prettyDate(date),
      dateShort: shortDate(date),
      weekday: weekdayOf(date),
      slots: {},
      slotCount: 0,
      complete: false,
      generatedAt: null,
    };
  const body = `
<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <span class="eyebrow"><span class="live-dot"></span> লটারি সংবাদ · ${esc(record.dateLabel)}</span>
      <h1>লটারি সংবাদ রেজাল্ট, <em>যাচাই করে</em> প্রকাশিত।</h1>
      <p class="lede">আজকের ১টা, ৬টা ও ৮টার বিজয়ী নম্বর — নাগাল্যান্ড ও সিকিমের অফিসিয়াল গেজেটের সঙ্গে মিলিয়ে যাচাই করা। সম্পূর্ণ পুরস্কার তালিকা, ফ্রি ছবি ও PDF, এবং ৩০ দিনের টিকিট চেকার।</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#today">আজকের ফলাফল ${icon("arrow")}</a>
        <a class="btn btn-ghost" href="/checker/">${icon("ticket")} টিকিট চেক করুন</a>
      </div>
      ${ticker(date)}
      <div class="countdown" data-countdown><span class="live-dot gold"></span><span data-countdown-text>পরবর্তী ড্র গণনা করা হচ্ছে…</span></div>
      <div class="trust-row">
        <span>${icon("shield")} গেজেট যাচাই</span>
        <span>${icon("clock")} কয়েক মিনিটে প্রকাশ</span>
        <span>${icon("download")} ফ্রি ছবি ও PDF</span>
        <span>${icon("lock")} লগইন নেই, পেমেন্ট নেই</span>
      </div>
    </div>
    <aside class="checker-card">
      <span class="eyebrow muted">টিকিট চেকার</span>
      <h2>আপনার নম্বর জিতেছে কি?</h2>
      <p class="sub">৫ সংখ্যার টিকিট নম্বর ও ড্র বেছে নিন। আপনার ব্রাউজারেই সব পুরস্কার স্তর মিলিয়ে দেখা হবে।</p>
      ${checkerForm({ id: "bn-checker", lang: "bn" })}
    </aside>
  </div>
</section>

<section class="section" id="today">
  <div class="wrap">
    <div class="section-head">
      <div>
        <span class="eyebrow">আজ · ${esc(record.weekday)}, ${esc(record.dateLabel)}</span>
        <h2>আজকের লটারি সংবাদ রেজাল্ট — ১টা, ৬টা ও ৮টা</h2>
        <p>প্রতিটি ড্রয়ে ২য় থেকে ৫ম পুরস্কারের সম্পূর্ণ তালিকা, অফিসিয়াল গেজেটের লিঙ্ক এবং ডাউনলোডযোগ্য রেজাল্ট কার্ড।</p>
      </div>
      <a class="link-arrow" href="/results/${date}/">তারিখ পেজ ${icon("arrow")}</a>
    </div>
    <div class="draw-grid">${SLOTS.map((s) => bnDrawCard(date, s)).join("")}</div>
    <div class="notice" style="margin-top:20px">${icon("info")}<span><b><span data-live-count>${record.slotCount}</span> / ৩টি ফলাফল প্রকাশিত</b>। বাকি ড্রগুলো সাধারণত নির্ধারিত সময়ের ১৫–৪৫ মিনিটের মধ্যে প্রকাশিত হয়। নতুন ফলাফল এলে পেজটি স্বয়ংক্রিয়ভাবে আপডেট হয়।</span></div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head">
      <div><span class="eyebrow">শেষ ৭ দিন</span><h2>পুরনো লটারি সংবাদ ফলাফল</h2><p>যেকোনো তারিখ খুলে ১টা, ৬টা ও ৮টার ড্র একসঙ্গে দেখুন। সম্পূর্ণ আর্কাইভ ৩০ দিনের।</p></div>
      <a class="link-arrow" href="/results/">৩০ দিনের আর্কাইভ ${icon("arrow")}</a>
    </div>
    ${archiveStrip(LAST7)}
    <div class="archive-legend"><span><i class="s1"></i> ১টা প্রকাশিত</span><span><i class="s6"></i> ৬টা প্রকাশিত</span><span><i class="s8"></i> ৮টা প্রকাশিত</span><span class="muted">ধূসর = এখনও প্রকাশিত হয়নি</span></div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head"><div><span class="eyebrow">কেন এই আর্কাইভ</span><h2>প্রতিটি নম্বর, দুবার যাচাই।</h2><p>ফলাফলের ফিড ও অফিসিয়াল গেজেট মিলিয়ে দেখা হয়। যাচাই না হলে পেজে স্পষ্টভাবে “যাচাই বাকি” লেখা থাকে।</p></div></div>
    <div class="trust-grid">
      <article class="trust-card"><span class="ic">${icon("shield")}</span><h3>গেজেট ক্রস-চেক</h3><p>OCR গেজেটে সিরিজ, ১ম পুরস্কার এবং ১০টির মধ্যে অন্তত ৮টি ২য় পুরস্কার খুঁজে পেলেই “যাচাই” ব্যাজ দেওয়া হয়। ৪ সংখ্যার মিলের সংখ্যাও পেজে দেখানো হয়।</p></article>
      <article class="trust-card"><span class="ic">${icon("clock")}</span><h3>দ্রুত প্রকাশ</h3><p>ড্রয়ের সময় কয়েক মিনিট অন্তর ফিড দেখা হয়। ফলাফল এলে সঙ্গে সঙ্গে পেজ, ছবি ও PDF তৈরি হয়।</p></article>
      <article class="trust-card"><span class="ic">${icon("download")}</span><h3>ফ্রি ছবি ও PDF</h3><p>প্রতিটি ড্রয়ের PNG, PDF ও দৈনিক কম্বাইন্ড PDF ফ্রি। কোনো লগইন বা পেমেন্ট নেই।</p></article>
    </div>
    <div class="notice" style="margin-top:20px">${icon("alert")}<span><b>স্বতন্ত্র আর্কাইভ।</b> আমরা কোনো রাজ্য লটারির সঙ্গে যুক্ত নই এবং টিকিট বিক্রি করি না। পুরস্কার দাবি করার আগে <a href="https://nagalandlotteries.com/" target="_blank" rel="noopener nofollow">নাগাল্যান্ড</a> বা <a href="https://www.sikkimlotteries.com/" target="_blank" rel="noopener nofollow">সিকিম</a> লটারি বিভাগে যাচাই করুন।</div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap faq">
    <div><span class="eyebrow">প্রশ্নোত্তর</span><h2>লটারি সংবাদ সম্পর্কে সাধারণ প্রশ্ন</h2><p>যাচাই, ডাউনলোড, টিকিট চেক ও দাবি সম্পর্কে সংক্ষিপ্ত উত্তর।</p><a class="btn btn-ghost" href="/faq/" style="margin-top:18px">সব উত্তর ${icon("arrow")}</a></div>
    ${faqList(BN_FAQ)}
  </div>
</section>`;

  return layout({
    lang: "bn",
    title: "লটারি সংবাদ রেজাল্ট আজ — ১টা, ৬টা ও ৮টা | যাচাই করা ফলাফল",
    description:
      "আজকের লটারি সংবাদ ১টা, ৬টা ও ৮টার ড্র ফলাফল। সম্পূর্ণ বিজয়ী নম্বর, টিকিট চেকার, ফ্রি ছবি ও PDF — অফিসিয়াল গেজেটের সঙ্গে যাচাই করা।",
    path: "/bn/",
    body,
    jsonLd: [
      {
        "@type": "WebPage",
        name: "লটারি সংবাদ রেজাল্ট আজ",
        url: SITE + "/bn/",
        inLanguage: "bn-IN",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE + "/" },
      },
      {
        "@type": "FAQPage",
        mainEntity: BN_FAQ.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  });
}

/* ------------------------------------------------------------------ */
/* 404                                                                 */
/* ------------------------------------------------------------------ */

export function notFoundPage() {
  const body = `
<section class="page-hero">
  <div class="wrap" style="text-align:center;padding:80px 0 40px">
    <span class="eyebrow">404</span>
    <h1 style="margin-left:auto;margin-right:auto">This result slipped off the page.</h1>
    <p style="margin-left:auto;margin-right:auto">The date may be outside the old result window, or the link may be mistyped. Try today’s results, the old result page, or the ticket checker.</p>
    <div class="hero-actions" style="justify-content:center">
      <a class="btn btn-primary" href="/">Today’s results ${icon("arrow")}</a>
      <a class="btn btn-ghost" href="/results/">Old results</a>
      <a class="btn btn-ghost" href="/checker/">Ticket checker</a>
    </div>
  </div>
</section>
<section class="section-tight"><div class="wrap">${archiveStrip(LAST7)}</div></section>`;

  return layout({
    title: "Page not found — LOTTERYSAMBAD.HELP",
    description: "This page could not be found. Browse today’s Lottery Sambad results or the old result page.",
    path: "/404.html",
    body,
    noindex: true,
  });
}
