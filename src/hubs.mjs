/**
 * Evergreen result hubs.
 *
 *   /1pm/  /6pm/  /8pm/  /yesterday/
 *
 * These four URLs never change. They are rebuilt on every deploy and always
 * date themselves from the IST calendar, so the title, the schema and the
 * numbers roll over at midnight without losing the page's history.
 *
 * The dated pages under /result/YYYY-MM-DD/ remain the permanent archive; the
 * hubs are the "today" surface that search visitors land on.
 */
import {
  SITE,
  SITE_NAME,
  EMAIL,
  SLOTS,
  SLOT,
  AMOUNTS,
  PRIZE_ROWS,
  RECORDS,
  DATES,
  LATEST_DATE,
  LATEST_BY_SLOT,
  TARGET_DATE,
  TARGET_RECORD,
  YESTERDAY_DATE,
  ARCHIVE_DATES,
  esc,
  attr,
  displayName,
  shortName,
  ddmmyyyy,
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
  drawDetail,
  drawCard,
  prizeTable,
  numberGrid,
  downloadButtons,
  faqList,
} from "./site.mjs";

/* ------------------------------------------------------------------ */
/* shared helpers                                                      */
/* ------------------------------------------------------------------ */

function recentForSlot(slot, n = 7) {
  const out = [];
  for (const date of DATES) {
    const draw = RECORDS.get(date)?.slots?.[slot];
    if (!draw) continue;
    out.push({ date, draw, record: RECORDS.get(date) });
    if (out.length >= n) break;
  }
  return out;
}

/** Most common draw name for a weekday + slot pair, from the archive. */
function nameForWeekday(slot, weekday) {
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

function lastVerifiedForSlot(slot) {
  const rows = recentForSlot(slot, 30).filter((r) => r.draw.verified);
  return rows[0] || null;
}

function statusCallout(draw, date, slot) {
  const meta = SLOT[slot];
  if (draw && date === TARGET_DATE) {
    return `<div class="callout ok"><b>Today's ${meta.label} draw is published.</b> Series <strong>${esc(draw.series)}</strong>, first prize <strong>${esc(draw.first)}</strong>. Every number below was transcribed from the result feed and is being cross-checked against the ${esc(meta.state)} gazette.</div>`;
  }
  return `<div class="callout warn"><b>Today's ${meta.label} draw has not been published yet.</b> The draw is held at ${meta.time} IST and the result usually appears between ${meta.result} IST. The most recent published ${meta.label} result${draw ? ` (${esc(prettyDate(date))})` : ""} is shown below — it is not today's winning number.</div>`;
}

function slotHistoryTable(slot, rows) {
  if (!rows.length) return "";
  return `<table class="prize-table" tabindex="0" aria-label="Recent ${SLOT[slot].label} results">
    <thead><tr><th>Date</th><th>Draw</th><th>Series</th><th>1st prize</th><th>Gazette</th></tr></thead>
    <tbody>${rows
      .map(
        ({ date, draw }) => `<tr>
        <td><a href="/result/${date}/${slot}/">${esc(shortDate(date))}</a><br><span class="muted" style="font-size:12px">${esc(weekdayOf(date))}</span></td>
        <td>${esc(displayName(draw))}<br><span class="muted" style="font-size:12px">Draw ${esc(draw.drawNumber)}</span></td>
        <td><b>${esc(draw.series)}</b></td>
        <td class="mono"><b>${esc(draw.first)}</b></td>
        <td>${draw.verified ? `<span class="status verified"><span class="dot"></span>Verified</span>` : `<span class="status pending" title="Published from the result feed; gazette verification pending"><span class="dot"></span>Not yet</span>`}</td>
      </tr>`,
      )
      .join("")}</tbody>
  </table>`;
}

function hubLinks(current) {
  const items = [
    ["/1pm/", "1 PM Nagaland", "1pm"],
    ["/6pm/", "6 PM Sikkim", "6pm"],
    ["/8pm/", "8 PM Nagaland", "8pm"],
    ["/yesterday/", "Yesterday", null],
    ["/results/", "Old result", null],
    ["/daily/", "Daily update", null],
  ].filter(([href]) => href !== current);
  return `<div class="draw-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
    ${items
      .map(
        ([href, label, slot]) =>
          `<a class="side-card" href="${href}" style="text-decoration:none${slot ? `;${slotStyle(slot)}` : ""}">
        <h3>${icon(slot ? "clock" : href === "/results/" ? "calendar" : href === "/daily/" ? "book" : "spark")} ${esc(label)}</h3>
        <p class="checker-note" style="margin:0">${
          href === "/yesterday/"
            ? `All three draws from ${esc(prettyDate(YESTERDAY_DATE))}, with full prize tables.`
            : href === "/results/"
              ? `Every date from the last 30 days, with images and PDFs.`
              : href === "/daily/"
                ? `Today's draw-by-draw update and the numbers behind it.`
                : `Today's ${esc(label)} winning numbers and full 2nd–5th prize table.`
        }</p>
        <span class="link-arrow" style="margin-top:10px">Open ${icon("arrow")}</span>
      </a>`,
      )
      .join("")}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* slot editorial                                                      */
/* ------------------------------------------------------------------ */

function slotEditorial(slot, { draw, date }) {
  const meta = SLOT[slot];
  const weekday = weekdayOf(date);
  const expected = nameForWeekday(slot, weekday);
  const verified = lastVerifiedForSlot(slot);

  if (slot === "1pm") {
    return `
      <h2>What the 1 PM Lottery Sambad draw actually is</h2>
      <p>The 1 PM draw is the first of the three daily Lottery Sambad draws and the one run by the Nagaland State Lotteries department. It is a "Dear" weekly lottery: each weekday has its own named draw, its own draw number and its own series letter. The result is announced at 1:00 PM IST and the winning numbers normally reach the official feed between 1:15 and 1:45 PM.${expected ? ` On a ${weekday}, the 1 PM draw is normally <strong>${esc(expected)}</strong>.` : ""}</p>
      <p>One ticket costs about ₹6 at the printed MRP and carries the fixed prize structure used by all three draws: ₹1,00,00,000 for the first prize, ₹1,000 consolation for the same five digits in the other series, ₹10,000 for the second prize, then ₹500, ₹250 and ₹120 for the 3rd, 4th and 5th prizes. The first prize needs the exact five digits <em>and</em> the exact series printed on your ticket. The lower tiers only need the last four digits, in any series.</p>
      <p>Because 1 PM is the first result of the day, it sets the tone for the rest of the searches. If you are checking at 12:55 PM you will still see yesterday's board, which is why this page keeps the most recent published result visible and labels it with its own date. The moment the new draw is validated, this URL switches to the new numbers — same address, no bookmark to update.</p>
      <h3>Reading the 1 PM result correctly</h3>
      <p>The series (for example <strong class="paper">${draw ? esc(draw.series) : "95G"}</strong>) is not decoration. A five-digit number that matches the first prize but sits in a different series is a consolation winner, not a first-prize winner. Every result page on this site prints the series next to the number for exactly that reason, and the <a href="/checker/">ticket checker</a> asks for it as an optional field.</p>
      <p>The 2nd prize list contains ten five-digit numbers. The 3rd and 4th lists contain ten four-digit numbers each, and the 5th list contains one hundred four-digit numbers. If your number appears in more than one list, the highest applicable tier is normally the one paid — confirm that rule with the state department, because the gazette is the authority, not this page.</p>
      <h3>Why there is no "sure shot" number here</h3>
      <p>Every draw is independent. A number that appeared last week has the same structural chance next week, and no chart, pattern or "leaked" list changes that. This page deliberately does not publish predictions. What it does publish is the complete, dated prize table, the series, the official gazette link and the verification status — the things you actually need when you are holding a ticket.</p>
      <p>If a result looks wrong, compare it with the official PDF linked on the draw page before you act on it. Scanned gazettes occasionally lag by a few hours, and social-media screenshots are the least reliable source of all.</p>`;
  }

  if (slot === "6pm") {
    return `
      <h2>What the 6 PM Lottery Sambad draw actually is</h2>
      <p>The 6 PM draw is the Sikkim State Lottery draw, the middle of the three daily results. It follows the same Dear format and the same prize table as the Nagaland draws, but it is conducted by a different state department, so the draw name, the draw number and the series letter are independent of the 1 PM result.${expected ? ` On a ${weekday}, the 6 PM draw is normally <strong>${esc(expected)}</strong>.` : ""}</p>
      <p>The draw closes at 6:00 PM IST and the result usually appears between 6:15 and 6:45 PM. Because it lands during the evening commute, it is the draw most often checked on a phone — which is also why screenshot fraud spikes around this slot. A screenshot can be cropped, edited or simply invented; the gazette PDF cannot.</p>
      <p>The prize structure is the familiar one: ₹1 crore for the exact five digits in the exact series, ₹1,000 consolation in the other series, ₹10,000 for the five-digit second prize, and ₹500 / ₹250 / ₹120 for the four-digit tiers. One ticket is about ₹6 at MRP. The 6 PM result is not a continuation of the 1 PM draw — the numbers do not carry over, and a ticket bought for the morning draw does not enter the evening draw.</p>
      <h3>What to check before you trust a 6 PM result</h3>
      <p>First, confirm the draw name and number. A genuine 6 PM result names the Sikkim draw and prints a draw number that matches the day's sequence. Second, check the series. Third, compare at least three of the ten second-prize numbers with the official PDF. If a page shows only a first prize and no lower tiers, it is not a complete result.</p>
      <p>This hub always shows the full 2nd–5th prize table, the result poster and a print-ready PDF, so you can verify a ticket without hunting through comments or forwarded images. The <a href="/statistics/">statistics page</a> shows how often each four-digit ending has appeared across the archive if you want context rather than prediction.</p>
      <h3>The evening slot and the claim window</h3>
      <p>Winning tickets must be claimed within 30 days of the draw, at the office of the state that conducted it. Keep the original paper ticket — a photo is not a substitute — and never pay an agent a "release fee" to process a prize. The <a href="/blog/how-to-claim-lottery-sambad-prize/">claim walkthrough</a> sets out the documents and the sequence.</p>`;
  }

  return `
      <h2>What the 8 PM Lottery Sambad draw actually is</h2>
      <p>The 8 PM draw is the last of the day and the second Nagaland draw. It has its own draw name, its own draw number and its own series letter, and it shares nothing with the 1 PM result beyond the prize structure.${expected ? ` On a ${weekday}, the 8 PM draw is normally <strong>${esc(expected)}</strong>.` : ""}</p>
      <p>The draw closes at 8:00 PM IST and the result usually appears between 8:15 and 8:45 PM. It is the slot where the day's searches peak, partly because it is the final chance to check a ticket before the date rolls over, and partly because the 8 PM numbers are what most people mean when they search for "Lottery Sambad result" late at night.</p>
      <p>Prize values are identical to the other two draws: ₹1 crore first prize, ₹1,000 consolation, ₹10,000 second, ₹500 third, ₹250 fourth and ₹120 fifth. The first prize needs all five digits plus the exact series; the lower tiers need only the last four digits. A ₹6 ticket, one draw, one set of numbers.</p>
      <h3>Why the midnight rollover matters</h3>
      <p>At 00:05 IST this page is rebuilt for the new calendar date. The title changes to the new day, the "today" label moves forward, and the previous night's numbers stay available on their own dated page and in the <a href="/yesterday/">yesterday hub</a>. That is deliberate: a page that keeps yesterday's date in its title all morning is a page that search engines treat as stale, and a page that quietly relabels old numbers as "today" is worse.</p>
      <p>So if you arrive here at 6 AM, you will see today's date, a clear note that the 8 PM draw has not run yet, and the most recent published result labelled with its real date. Nothing is disguised.</p>
      <h3>Late-night checks</h3>
      <p>Use the <a href="/checker/">ticket checker</a> rather than eyeballing a long prize list. It compares your five digits against all five tiers for the date and slot you choose, and it runs entirely in your browser. If you are checking a ticket from a previous night, open <a href="/yesterday/">yesterday's results</a> or <a href="/results/">old results</a> — the numbers are the same ones printed in the gazette.</p>`;
}

/* ------------------------------------------------------------------ */
/* slot hub page                                                       */
/* ------------------------------------------------------------------ */

function hubResultPanel(date, slot, draw) {
  const meta = SLOT[slot];
  const record = RECORDS.get(date);
  const a = assetPaths(date, slot);
  const thumb = hasFile(a.thumb) ? a.thumb : a.png;
  return `<section class="section-tight" style="padding-bottom:0">
  <div class="hub-result" style="${slotStyle(slot)}">
    <a class="hub-result-img" href="${a.png}" download>
      <img src="${thumb}" width="540" height="810" loading="eager" fetchpriority="high" decoding="async" alt="${esc(meta.label)} ${esc(meta.state)} Lottery Sambad result chart for ${esc(shortDate(date))}: series ${esc(draw.series)}, first prize ${esc(draw.first)}">
    </a>
    <div class="hub-result-body">
      <div class="hub-result-top">
        <span class="slot-pill">${meta.label} · ${esc(meta.state)}</span>
        ${statusBadge(draw)}
      </div>
      <span class="eyebrow" style="margin:0">First prize · series ${esc(draw.series)}</span>
      <p class="hub-result-num"><span class="series-badge">${esc(draw.series)}</span><b>${esc(draw.first)}</b></p>
      <p class="checker-note" style="margin:0">${esc(displayName(draw))} · Draw ${esc(draw.drawNumber)} · ${esc(record?.dateLabel || prettyDate(date))} · ${esc(record?.weekday || weekdayOf(date))}</p>
      ${downloadButtons(date, slot, { compact: true })}
    </div>
  </div>
</section>`;
}

const HUB_COPY = {
  "1pm": {
    eyebrow: "Nagaland State Lottery · morning draw",
    h1: (d) => `Lottery Sambad 1 PM Result Today — ${d}`,
  },
  "6pm": {
    eyebrow: "Sikkim State Lottery · evening draw",
    h1: (d) => `Lottery Sambad 6 PM Result Today — ${d}`,
  },
  "8pm": {
    eyebrow: "Nagaland State Lottery · night draw",
    h1: (d) => `Lottery Sambad 8 PM Result Today — ${d}`,
  },
};

export function slotHubPage(slot) {
  const meta = SLOT[slot];
  const copy = HUB_COPY[slot];
  const todayDraw = TARGET_RECORD?.slots?.[slot] || null;
  const date = todayDraw ? TARGET_DATE : LATEST_BY_SLOT[slot];
  const draw = todayDraw || RECORDS.get(date)?.slots?.[slot] || null;
  if (!draw) return null;
  const record = RECORDS.get(date);
  const a = assetPaths(date, slot);
  const heroImage = hasFile(a.thumb) ? a.thumb : a.png;
  const path = `/${slot}/`;
  const verifiedLabel = draw.verified
    ? `Gazette verified ${timeLabel(draw.verifiedAt)}`
    : "Gazette verification pending";
  const history = recentForSlot(slot, 7);
  const weekday = weekdayOf(TARGET_DATE);
  const staleAttr = todayDraw ? "" : " data-live-stale";

  const title = todayDraw
    ? `Lottery Sambad ${meta.label} Result Today (${shortDate(TARGET_DATE)}) — ${draw.series} ${draw.first}`
    : `Lottery Sambad ${meta.label} Result Today (${shortDate(TARGET_DATE)}) — latest published ${shortDate(date)}`;

  const description = `Lottery Sambad ${meta.label} result for ${prettyDate(date)}: series ${draw.series}, first prize ${draw.first}, full 2nd–5th prize table, result image, PDF and official ${meta.state} gazette link. Updated daily at ${meta.time} IST.`;

  const faq = [
    [
      `What time is the ${meta.label} Lottery Sambad result announced?`,
      `The ${meta.state} ${meta.label} draw closes at ${meta.time} IST. The winning numbers usually reach the official feed between ${meta.result} IST, and this page is rebuilt within minutes of that.`,
    ],
    [
      `Is today's ${meta.label} result on this page the latest one?`,
      `Yes. This URL always shows the most recent published ${meta.label} draw. If today's draw has not run yet, the page says so and labels the result below with its real date — ${prettyDate(date)}.`,
    ],
    [
      `Can I download the ${meta.label} result as an image or PDF?`,
      `Yes. Every draw has a high-resolution PNG poster and a print-ready PDF, both linked above and free, with no login. Each date also has a combined PDF containing all three draws.`,
    ],
    [
      `How is the ${meta.label} result verified?`,
      `A draw is marked gazette verified only when the OCR pass finds the series, the first-prize number and at least eight of the ten second-prize numbers in the official ${meta.state} PDF. Until then it stays published with a "verification pending" label.`,
    ],
    [
      `Does a ${meta.label} ticket win if only the last four digits match?`,
      `Yes, for the 3rd, 4th and 5th prizes. The 2nd prize needs all five digits, and the 1st prize needs all five digits plus the exact series. Use the free checker to compare all five tiers at once.`,
    ],
    [
      `Which draw names appear on a ${weekday}?`,
      `${nameForWeekday(slot, weekday) ? `The ${meta.label} draw on a ${weekday} is normally ${nameForWeekday(slot, weekday)}.` : `Draw names rotate by weekday and are printed on the ticket and the official gazette.`} The name, draw number and series change daily; the time and prize table do not.`,
    ],
  ];

  const body = `
${breadcrumb([
  ["/", "Home"],
  [path, `${meta.label} result today`],
])}
${pageHeroBlock({
  eyebrow: copy.eyebrow,
  title: copy.h1(prettyDate(TARGET_DATE)),
  lede: `<span data-live-hub-lede>Today's ${meta.label} draw closes at ${meta.time} IST. Latest published result: ${esc(displayName(draw))}, series <strong class="paper">${esc(draw.series)}</strong>, first prize <strong class="paper">${esc(draw.first)}</strong>.</span> Full prize table, poster and PDF below — updated every day at the same URL.`,
  meta: `<span class="status ${draw.verified ? "verified" : "pending"}" data-live-hub-status><span class="dot"></span>${esc(verifiedLabel)}</span><span>${icon("clock")} ${meta.time} IST · ${esc(meta.result)}</span><span>${icon("globe")} ${esc(meta.state)}</span><span>${icon("calendar")} <span data-live-hub-date>${esc(prettyDate(date))}</span></span>`,
  actions: `<a class="btn btn-primary" href="${a.png}" download>${icon("image")} Download result image</a><a class="btn btn-ghost" href="${a.pdf}" download>${icon("pdf")} Download PDF</a><a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>`,
})}
<div class="wrap">
  ${!todayDraw ? `<div data-live-hub="${slot}" class="live-mount"></div>` : ""}
  <div${staleAttr}>${hubResultPanel(date, slot, draw)}</div>
  <div class="section-tight" style="padding-top:14px"${staleAttr}>${statusCallout(todayDraw ? draw : null, date, slot)}</div>
  <div${staleAttr}>${drawDetail(date, slot, draw)}</div>
  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        ${slotEditorial(slot, { draw, date })}        <h2>The last seven ${meta.label} results</h2>
        <p>Seven days of the ${meta.label} draw, newest first. Each row opens the full prize table for that date, including the ten second-prize numbers and the 120 four-digit prizes.</p>
        ${slotHistoryTable(slot, history)}
        <h2>Prize structure for every draw</h2>
        <p>The same table applies to the 1 PM, 6 PM and 8 PM draws. Amounts are per winning ticket before tax.</p>
        ${prizeTable()}
        <div class="callout"><b>Tax and claims.</b> Winnings above the threshold are subject to tax deducted at source, and the claim must be filed within 30 days at the state lottery office. The <a href="/blog/lottery-winnings-tax-india-tds/">tax guide</a> and the <a href="/blog/how-to-claim-lottery-sambad-prize/">claim walkthrough</a> explain both without the guesswork.</div>
      </div>
      <aside class="side-stack">
        <div class="side-card"${staleAttr}>
          <h3>${icon("image")} Result poster</h3>
          ${
            hasFile(a.thumb)
              ? `<a class="preview-img" href="${a.png}" download><img src="${a.thumb}" width="540" height="810" loading="lazy" alt="${esc(meta.label)} ${esc(meta.state)} Lottery Sambad result for ${esc(shortDate(date))}"></a>`
              : `<p class="checker-note">The poster is generated with the next asset build.</p>`
          }
          <div style="margin-top:12px">${downloadButtons(date, slot, { compact: true })}</div>
        </div>
        <div class="side-card"${staleAttr}>
          <h3>${icon("clock")} Today at a glance</h3>
          <dl class="mini-facts">
            <div><dt>Draw</dt><dd>${esc(displayName(draw))}</dd></div>
            <div><dt>Draw no.</dt><dd>${esc(draw.drawNumber)}</dd></div>
            <div><dt>Series</dt><dd>${esc(draw.series)}</dd></div>
            <div><dt>1st prize</dt><dd>${esc(draw.first)}</dd></div>
            <div><dt>Result</dt><dd>${meta.time} IST</dd></div>
            <div><dt>Gazette check</dt><dd>${draw.verified ? "Verified" : "Not yet"}</dd></div>
          </dl>
          ${
            draw.officialPdf
              ? `<a class="link-arrow" href="${draw.officialPdf}" target="_blank" rel="noopener nofollow">Official gazette PDF ${icon("external")}</a>`
              : ""
          }
        </div>
        <div class="side-card">
          <h3>${icon("ticket")} Check your ticket</h3>
          <p class="checker-note" style="margin:0 0 10px">Compare all five prize tiers in one step. Nothing leaves your browser.</p>
          <a class="btn btn-primary btn-small btn-block" href="/checker/">Open the checker</a>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:16px">
      <div><span class="eyebrow">Keep going</span><h2 style="font-size:28px">Other results</h2></div>
      <a class="link-arrow" href="/results/">All old results ${icon("arrow")}</a>
    </div>
    ${hubLinks(path)}
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Questions</span><h2 style="font-size:28px">${meta.label} result FAQ</h2></div></div>
    ${faqList(faq)}
  </section>

  <div class="section-tight">
    <p class="checker-note">This page is an independent archive, not an official lottery website — confirm every number with the ${esc(meta.state)} gazette before claiming. Questions or corrections: <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
  </div>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: `https://lotterysambad.help${a.og}`,
    ogType: "article",
    active: path,
    preload: [
      {
        href: heroImage,
        as: "image",
        type: heroImage.endsWith(".webp") ? "image/webp" : "image/png",
        fetchpriority: "high",
      },
    ],
    keywords: [
      `lottery sambad ${meta.label.toLowerCase()} result`,
      `lottery sambad ${meta.label.toLowerCase()} result today`,
      `dear lottery ${meta.label.toLowerCase()} result`,
      `nagaland lottery ${meta.label.toLowerCase()}`,
      `lottery sambad result today`,
      `lottery sambad ${meta.state.toLowerCase()} result`,
    ],
    jsonLd: [
      {
        "@type": "NewsArticle",
        "@id": canonical(path) + "#article",
        headline: `${meta.label} Lottery Sambad result — ${prettyDate(date)}`,
        description,
        image: [SITE + a.og, SITE + a.png],
        datePublished: `${date}T${slot === "1pm" ? "13:30" : slot === "6pm" ? "18:30" : "20:30"}:00+05:30`,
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
          { "@type": "ListItem", position: 2, name: `${meta.label} result`, item: canonical(path) },
        ],
      },
      {
        "@type": "ItemList",
        name: `Recent ${meta.label} results`,
        itemListElement: history.map(({ date: d, draw: dr }, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${meta.label} result ${prettyDate(d)} — ${dr.series} ${dr.first}`,
          url: canonical(`/result/${d}/${slot}/`),
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([q, a2]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a2 },
        })),
      },
    ],
  });
}

/* local copy of pageHero so hubs stay independent of pages.mjs */
function pageHeroBlock({ eyebrow, title, lede, meta = "", actions = "" }) {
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

/* ------------------------------------------------------------------ */
/* yesterday hub                                                       */
/* ------------------------------------------------------------------ */

function resolveYesterday() {
  if (RECORDS.get(YESTERDAY_DATE)?.slotCount > 0) return YESTERDAY_DATE;
  const older = DATES.filter((d) => d < TARGET_DATE && RECORDS.get(d)?.slotCount > 0);
  return older[0] || YESTERDAY_DATE;
}

export function yesterdayPage() {
  const date = resolveYesterday();
  const record = RECORDS.get(date);
  if (!record || !record.slotCount) return null;
  const draws = SLOTS.filter((s) => record.slots?.[s]);
  const verified = draws.filter((s) => record.slots[s].verified).length;
  const path = "/yesterday/";
  const isRealYesterday = date === YESTERDAY_DATE;
  const weekday = record.weekday;

  const firstDraw = record.slots[draws[0]];
  const a = assetPaths(date, draws[0]);

  const title = `Lottery Sambad Yesterday Result (${shortDate(date)}) — 1, 6 & 8 PM`;
  const description = `Yesterday's Lottery Sambad result for ${record.dateLabel}: ${draws
    .map((s) => `${SLOT[s].label} ${record.slots[s].series} ${record.slots[s].first}`)
    .join(", ")}. Prize tables, images and PDFs.`;

  const faq = [
    [
      "What is yesterday's Lottery Sambad result?",
      `For ${record.dateLabel} (${weekday}) the published draws are ${draws
        .map((s) => `${SLOT[s].label} ${SLOT[s].state} — series ${record.slots[s].series}, first prize ${record.slots[s].first}`)
        .join("; ")}. All three prize tables are on this page.`,
    ],
    [
      "Can I still claim a prize from yesterday's draw?",
      "Yes. The gazette allows 30 days from the draw date for a claim, so a ticket from yesterday is well inside the window. Take the original ticket and a government ID to the state lottery office named on the ticket.",
    ],
    [
      "Why are yesterday's numbers on a page called 'yesterday' instead of a dated URL?",
      "The dated pages still exist and are permanent. This hub keeps a stable address for the query people actually type, and rolls forward to the next day automatically at midnight IST. Bookmarks stay valid.",
    ],
    [
      "Are all three draws on the same ticket?",
      "No. The 1 PM, 6 PM and 8 PM draws are separate lotteries with separate tickets, series and numbers. A ticket bought for one draw does not enter the others.",
    ],
    [
      "How do I check a ticket from yesterday?",
      "Open the ticket checker, pick yesterday's date and the draw time, then enter the five-digit number and the series. The checker compares all five prize tiers and runs entirely in your browser.",
    ],
  ];

  const body = `
${breadcrumb([
  ["/", "Home"],
  [path, "Yesterday's result"],
])}
${pageHeroBlock({
  eyebrow: `Lottery Sambad · ${record.weekday}, ${record.dateLabel}`,
  title: `Lottery Sambad yesterday result — ${prettyDate(date)}`,
  lede: `All three draws from ${record.weekday}, ${record.dateLabel}: ${draws
    .map((s) => `${SLOT[s].label} series <strong class="paper">${esc(record.slots[s].series)}</strong>, first prize <strong class="paper">${esc(record.slots[s].first)}</strong>`)
    .join("; ")}. Complete 2nd–5th prize tables, posters and PDFs for each draw.`,
  meta: `${draws.map((s) => statusBadge(record.slots[s])).join("")}<span>${icon("calendar")} ${esc(record.dateLabel)}</span><span>${icon("shield")} ${verified} of ${draws.length} verified</span>${isRealYesterday ? "" : `<span>${icon("info")} Latest published day</span>`}`,
  actions: `<a class="btn btn-primary" href="${assetPaths(date, draws[0]).dailyPdf}" download>${icon("layers")} Download all three (PDF)</a><a class="btn btn-ghost" href="/checker/">${icon("ticket")} Check a ticket</a>`,
})}
<div class="wrap">
  ${
    isRealYesterday
      ? ""
      : `<div class="section-tight" style="padding-top:0"><div class="callout warn"><b>Showing the latest published day.</b> ${esc(prettyDate(YESTERDAY_DATE))} has no published draws yet, so the most recent complete day (${esc(prettyDate(date))}) is shown instead.</div></div>`
  }
  ${draws.map((s) => drawDetail(date, s, record.slots[s])).join("")}

  <section class="section-tight">
    <div class="two-col">
      <div class="prose">
        <h2>Yesterday's three Lottery Sambad draws, explained</h2>
        <p>Lottery Sambad runs three separate draws every day, and ${record.weekday} was no different. The 1 PM Nagaland draw opened the day, the 6 PM Sikkim draw followed in the evening, and the 8 PM Nagaland draw closed it. Each had its own draw name and series, and each printed its own first prize. The numbers do not overlap between slots, so a ticket is only ever checked against the draw it was bought for.</p>
        <p>On ${record.dateLabel}, ${draws.length === 3 ? "all three results were published" : `${draws.length} of the three results were published`}${verified ? ` and ${verified} passed the gazette cross-check` : ""}. The tables above list every tier: the single first prize, the consolation note, ten five-digit second prizes, ten four-digit third prizes, ten fourth prizes and one hundred fifth prizes. That is the full result — not just the headline number.</p>
        <h3>If you missed the draw</h3>
        <p>Missing the announcement does not void a winning ticket. Claims stay open for 30 days from the draw date, and the official gazette is published by the state department regardless of whether anyone watched the result live. Check the number here, then confirm it against the gazette PDF linked inside each draw section before travelling to an office.</p>
        <p>If you are checking several tickets, the <a href="/checker/">ticket checker</a> is faster and less error-prone than scanning a hundred numbers. Select ${esc(shortDate(date))}, pick the slot, and enter each number. The checker highlights 1st, 2nd, 3rd, 4th and 5th prize matches separately.</p>
        <h3>Yesterday versus today</h3>
        <p>This page always holds the most recent complete day, so tomorrow it will show ${esc(prettyDate(date))} only until ${esc(prettyDate(YESTERDAY_DATE))} is complete — then it moves forward. Permanent dated pages for every day in the archive remain at <a href="/results/">/results/</a>, and today's live numbers are on the <a href="/1pm/">1 PM</a>, <a href="/6pm/">6 PM</a> and <a href="/8pm/">8 PM</a> hubs.</p>
        <h2>Prize structure</h2>
        ${prizeTable()}
      </div>
      <aside class="side-stack">
        <div class="side-card">
          <h3>${icon("layers")} Downloads</h3>
          <p class="checker-note" style="margin:0 0 10px">One combined PDF for the whole day, plus an image and PDF for each draw.</p>
          ${draws.map((s) => `<div style="margin-bottom:10px"><b style="font-size:13px">${SLOT[s].label} · ${esc(record.slots[s].series)} ${esc(record.slots[s].first)}</b><div class="download-list" style="margin-top:6px"><a class="btn btn-ghost btn-small" href="${assetPaths(date, s).png}" download>${icon("image")} PNG</a><a class="btn btn-ghost btn-small" href="${assetPaths(date, s).pdf}" download>${icon("pdf")} PDF</a></div></div>`).join("")}
        </div>
        <div class="side-card">
          <h3>${icon("calendar")} Recent days</h3>
          <div class="history-list">
            ${ARCHIVE_DATES.slice(0, 7)
              .map((d) => {
                const rec = RECORDS.get(d);
                return `<a class="history-row" href="/results/${d}/"${d === date ? ' style="border-color:rgba(233,185,73,.35)"' : ""}><span>${esc(shortDate(d))}</span><span class="mono">${rec?.slotCount || 0}/3</span><b>${esc(rec?.weekday?.slice(0, 3) || "")}</b></a>`;
              })
              .join("")}
          </div>
          <a class="btn btn-ghost btn-small btn-block" href="/results/" style="margin-top:12px">All 30 days</a>
        </div>
        <div class="side-card">
          <h3>${icon("chart")} Number context</h3>
          <p class="checker-note" style="margin:0 0 10px">See how often your last four digits have appeared in the archive.</p>
          <a class="btn btn-ghost btn-small btn-block" href="/statistics/">Open statistics</a>
        </div>
      </aside>
    </div>
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:16px">
      <div><span class="eyebrow">Today</span><h2 style="font-size:28px">Current draw hubs</h2></div>
      <a class="link-arrow" href="/daily/">Daily update ${icon("arrow")}</a>
    </div>
    ${hubLinks(path)}
  </section>

  <section class="section-tight">
    <div class="section-head" style="margin-bottom:14px"><div><span class="eyebrow">Questions</span><h2 style="font-size:28px">Yesterday result FAQ</h2></div></div>
    ${faqList(faq)}
  </section>
</div>`;

  return layout({
    title,
    description,
    path,
    body,
    ogImage: `https://lotterysambad.help${a.og}`,
    ogType: "article",
    active: path,
    keywords: [
      "lottery sambad yesterday result",
      "lottery sambad result yesterday",
      "dear lottery yesterday result",
      "nagaland lottery yesterday result",
      "sikkim lottery yesterday result",
      "lottery sambad old result",
    ],
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": canonical(path) + "#page",
        name: `Lottery Sambad yesterday result — ${record.dateLabel}`,
        description,
        url: canonical(path),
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
        dateModified: record.generatedAt,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
          { "@type": "ListItem", position: 2, name: "Yesterday's result", item: canonical(path) },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map(([q, a2]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a2 },
        })),
      },
    ],
  });
}
