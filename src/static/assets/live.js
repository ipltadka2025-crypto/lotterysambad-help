/**
 * Live result layer.
 *
 * The static build is the archive's source of truth, but GitHub's scheduler
 * can run hours late. When a draw has closed and a built page still says
 * "Awaited", this script reads the same official feed the pipeline uses and
 * fills the page in place.
 *
 * It never invents data. Numbers are rendered only when the feed returns
 * status=ok with the matching slot and date, a valid series (e.g. 82H) and a
 * five-digit first prize. If anything is off, the page is left untouched.
 *
 * Markup hooks (rendered by the templates):
 *   [data-live-pending="6pm"]         a block the build rendered as awaited
 *   [data-live-pending-result="6pm"]  mount on the pending result page
 *   [data-live-hub="6pm"]             mount on the evergreen /6pm/ hub
 *   [data-live-stale]                 older result hidden once live data lands
 *   [data-live-hub-lede]              hub hero text to replace
 *   [data-live-hub-status]            hub hero status pill
 *   [data-live-hub-date]              hub hero date
 */
(() => {
  "use strict";

  const SLOTS = {
    "1pm": {
      label: "1 PM",
      state: "Nagaland",
      time: "1:00 PM",
      result: "1:15\u20131:45 PM",
      draw: 13 * 60,
      pdfPrefix: "MN",
      pdfHost: "https://nagalandlotteries.com/old_results",
    },
    "6pm": {
      label: "6 PM",
      state: "Sikkim",
      time: "6:00 PM",
      result: "6:15\u20136:45 PM",
      draw: 18 * 60,
      pdfPrefix: "DN",
      pdfHost: "https://www.sikkimlotteries.com/old_results",
    },
    "8pm": {
      label: "8 PM",
      state: "Nagaland",
      time: "8:00 PM",
      result: "8:15\u20138:45 PM",
      draw: 20 * 60,
      pdfPrefix: "EN",
      pdfHost: "https://nagalandlotteries.com/old_results",
    },
  };

  const FEED = "https://lotterysambad.tv/wp-content/uploads/sambad-json";
  const SLOT_ORDER = ["1pm", "6pm", "8pm"];
  const AMOUNT_1ST = "\u20b91,00,00,000";
  const AMOUNT_2ND = "\u20b910,000";
  const AMOUNT_3RD = "\u20b9500";
  const AMOUNT_4TH = "\u20b9250";
  const AMOUNT_5TH = "\u20b9120";
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const body = document.body;
  const siteDate = body?.getAttribute("data-result-date") || "";
  if (!siteDate) return;

  const published = new Set(
    (body.getAttribute("data-result-slots") || "")
      .split(",")
      .map((slot) => slot.trim())
      .filter((slot) => SLOTS[slot]),
  );

  const dateFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  function istNow(now = new Date()) {
    const d = dateFmt.formatToParts(now).reduce((out, part) => {
      if (part.type !== "literal") out[part.type] = part.value;
      return out;
    }, {});
    const t = timeFmt.formatToParts(now).reduce((out, part) => {
      if (part.type !== "literal") out[part.type] = part.value;
      return out;
    }, {});
    return {
      date: `${d.year}-${d.month}-${d.day}`,
      minutes: (Number(t.hour) % 24) * 60 + Number(t.minute),
    };
  }

  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
  const clean = (value) => String(value ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  const titleCase = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/\b([a-z])/g, (match) => match.toUpperCase());

  function prettyDate(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
  }

  function weekdayOf(iso) {
    return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
    });
  }

  function ddmmyy(iso) {
    const [year, month, day] = iso.split("-");
    return `${day}${month}${year.slice(2)}`;
  }

  const feedUrl = (slot, date) => `${FEED}/${slot}-${date}.json`;
  const gazetteUrl = (slot, date) =>
    `${SLOTS[slot].pdfHost}/${SLOTS[slot].pdfPrefix}${ddmmyy(date)}.PDF`;

  function fetchedAtLabel() {
    return `${new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date())} IST`;
  }

  function normalize(raw, slot, date) {
    if (!raw || raw.status !== "ok") return null;
    if (String(raw.slot).toLowerCase() !== slot || String(raw.date) !== date) return null;

    const series = clean(raw.series);
    const first = clean(raw["1st"]);
    if (!/^\d{2}[A-Z]$/.test(series) || !/^\d{5}$/.test(first)) return null;

    let name = String(raw.name || "").replace(/\s+/g, " ").trim();
    if (!name) name = `${SLOTS[slot].state} ${SLOTS[slot].label} draw`;
    name = /^dear\b/i.test(name) ? titleCase(name) : `Dear ${titleCase(name)}`;

    const tier = (key, max) =>
      (Array.isArray(raw[key]) ? raw[key] : [])
        .map(clean)
        .filter((value) => /^\d{4,5}$/.test(value))
        .slice(0, max);

    return {
      slot,
      date,
      name,
      shortName: name.replace(/^Dear\s+/i, ""),
      series,
      first,
      consolation: clean(raw.consolation),
      drawNumber: String(raw.draw || "").trim(),
      second: tier("2nd", 10),
      third: tier("3rd", 10),
      fourth: tier("4th", 10),
      fifth: tier("5th", 100),
    };
  }

  async function fetchSlot(slot, date) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(`${feedUrl(slot, date)}?v=${Date.now()}`, {
        mode: "cors",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });
      if (!response.ok) return null;
      return normalize(await response.json(), slot, date);
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ---------------------------------------------------------------- */
  /* markup                                                           */
  /* ---------------------------------------------------------------- */

  const seriesTag = (series) => `<span class="series-badge">${esc(series)}</span>`;

  function numbersGrid(numbers, { ten = false } = {}) {
    if (!numbers.length) return "";
    return `<div class="numbers${ten ? " cols-10" : ""}">${numbers
      .map(
        (number) =>
          `<button class="number" type="button" data-copy="${esc(number)}" aria-label="Copy number ${esc(number)}">${esc(number)}</button>`,
      )
      .join("")}</div>`;
  }

  function tierBlock(title, note, numbers, { ten = false } = {}) {
    if (!numbers.length) return "";
    return `<section class="live-tier">
      <h3>${esc(title)}${note ? ` <span>${esc(note)}</span>` : ""}</h3>
      ${numbersGrid(numbers, { ten })}
    </section>`;
  }

  function liveActions(slot, date, { hub = true, datePage = true } = {}) {
    const meta = SLOTS[slot];
    const actions = [];
    if (hub) {
      actions.push(
        `<a class="btn btn-primary btn-small" href="/${slot}/">${meta.label} result hub</a>`,
      );
    }
    if (datePage) {
      actions.push(
        `<a class="btn ${hub ? "btn-ghost" : "btn-primary"} btn-small" href="/results/${date}/#${slot}">All draws today</a>`,
      );
    }
    actions.push(
      `<a class="btn btn-ghost btn-small" href="${gazetteUrl(slot, date)}" target="_blank" rel="noopener nofollow">Official gazette</a>`,
      `<a class="btn btn-ghost btn-small" href="${feedUrl(slot, date)}" target="_blank" rel="noopener">Result feed</a>`,
    );
    return `<div class="live-actions">${actions.join("")}</div>`;
  }

  function resultPanel(slot, draw, date) {
    const meta = SLOTS[slot];
    return `<section class="live-result" style="--accent: var(--${slot})" aria-live="polite">
      <div class="live-result-top">
        <span class="slot-pill">${meta.label} \u00b7 ${meta.state}</span>
        <span class="status live" title="Numbers read directly from the official result feed"><span class="pulse-dot"></span>Live</span>
        <span class="live-flag">Full chart with next rebuild</span>
      </div>
      <h2 class="live-result-name">${esc(draw.name)}${draw.drawNumber ? ` <span>\u00b7 Draw ${esc(draw.drawNumber)}</span>` : ""}</h2>
      <div class="live-result-first">
        ${seriesTag(draw.series)}
        <b>${esc(draw.first)}</b>
      </div>
      <p class="live-result-meta">${esc(weekdayOf(date))}, ${esc(prettyDate(date))} \u00b7 ${meta.time} IST \u00b7 ${meta.state} State Lottery \u00b7 1st prize ${AMOUNT_1ST}</p>
      <div class="live-tiers">
        ${tierBlock("Consolation \u00b7 \u20b91,000", "Same 5 digits, other series", draw.consolation ? [draw.consolation] : [draw.first])}
        ${tierBlock(`2nd prize \u00b7 ${AMOUNT_2ND}`, "10 winners", draw.second, { ten: true })}
        ${tierBlock(`3rd prize \u00b7 ${AMOUNT_3RD}`, "10 winners \u00b7 last 4 digits", draw.third, { ten: true })}
        ${tierBlock(`4th prize \u00b7 ${AMOUNT_4TH}`, "10 winners \u00b7 last 4 digits", draw.fourth, { ten: true })}
        ${tierBlock(`5th prize \u00b7 ${AMOUNT_5TH}`, "100 winners \u00b7 last 4 digits", draw.fifth, { ten: true })}
      </div>
      ${liveActions(slot, date)}
      <p class="live-note">Read from the official result feed at ${esc(fetchedAtLabel())}. The gazette cross-check, result poster and PDF are added by the next scheduled rebuild. Tap any number to copy it.</p>
    </section>`;
  }

  function compactPanel(slot, draw, date, { daily = false, hub = true, datePage = true } = {}) {
    const meta = SLOTS[slot];
    return `<section class="live-result is-compact" style="--accent: var(--${slot})" aria-live="polite">
      <div class="live-result-top">
        <span class="slot-pill">${meta.label} \u00b7 ${meta.state}</span>
        <span class="status live" title="Numbers read directly from the official result feed"><span class="pulse-dot"></span>Live</span>
        <span class="live-flag">Full chart with next rebuild</span>
      </div>
      <h2 class="live-result-name">${esc(draw.name)}${draw.drawNumber ? ` <span>\u00b7 Draw ${esc(draw.drawNumber)}</span>` : ""}</h2>
      <div class="live-result-first">
        ${seriesTag(draw.series)}
        <b>${esc(draw.first)}</b>
      </div>
      <p class="live-result-meta">${esc(weekdayOf(date))}, ${esc(prettyDate(date))} \u00b7 ${meta.time} IST \u00b7 ${meta.state} State Lottery \u00b7 1st prize ${AMOUNT_1ST}</p>
      ${draw.second.length ? `<p class="live-second"><b>2nd prize (${AMOUNT_2ND}):</b> <span class="mono">${draw.second
        .slice(0, daily ? 10 : 5)
        .map(esc)
        .join(", ")}</span>${draw.second.length > (daily ? 10 : 5) ? ` and ${draw.second.length - (daily ? 10 : 5)} more` : ""}</p>` : ""}
      ${liveActions(slot, date, { hub, datePage })}
      <p class="live-note">Read from the official result feed at ${esc(fetchedAtLabel())}. The gazette cross-check, result poster and PDF follow in the next rebuild.</p>
    </section>`;
  }

  function boardCard(slot, draw, date) {
    const meta = SLOTS[slot];
    const second = draw.second.slice(0, 5);
    return `<article class="board-card is-live is-latest" style="--accent: var(--${slot})" id="board-${slot}">
      <header class="board-top">
        <span class="slot-pill">${meta.label}</span>
        <span class="board-state">${meta.state}</span>
        <span class="status live" title="Numbers read directly from the official result feed"><span class="pulse-dot"></span>Live</span>
      </header>
      <p class="board-draw"><span class="latest-tag">Just in</span> <a href="/results/${date}/#${slot}">${esc(draw.name)}</a></p>
      <div class="board-main">
        <div class="board-info">
          <div class="board-first">
            <span class="board-series">${esc(draw.series)}</span>
            <a class="board-number" href="/results/${date}/#${slot}">${esc(draw.first)}</a>
          </div>
          <p class="board-prize">1st Prize \u00b7 <b>${AMOUNT_1ST}</b>${draw.drawNumber ? ` \u00b7 Draw ${esc(draw.drawNumber)}` : ""}</p>
          <div class="board-second" aria-label="Second prize numbers">
            ${second.map((number) => `<span>${esc(number)}</span>`).join("")}
            ${draw.second.length > 5 ? `<span class="more">+${draw.second.length - 5}</span>` : ""}
          </div>
        </div>
      </div>
      <footer class="board-foot">
        <a class="btn btn-primary btn-small" href="/results/${date}/#${slot}">All prize numbers</a>
      </footer>
    </article>`;
  }

  function dailyBlock(slot, draw, date) {
    const meta = SLOTS[slot];
    return `<article class="daily-block is-live" style="--accent: var(--${slot})" aria-live="polite">
      <header><span class="daily-stamp">${meta.time} IST</span><span class="slot-pill">${meta.label}</span><span class="status live"><span class="pulse-dot"></span>Live</span></header>
      <h2>${esc(draw.name)} \u2014 series ${esc(draw.series)}, first prize ${esc(draw.first)}</h2>
      <p>The ${meta.label} ${meta.state} draw${draw.drawNumber ? ` (number ${esc(draw.drawNumber)})` : ""} has been published. The first prize is <strong class="paper">${esc(draw.series)} ${esc(draw.first)}</strong>. These numbers were read directly from the official result feed; the gazette cross-check and the full 2nd\u20135th chart follow in the next rebuild.</p>
      ${draw.second.length ? `<p><strong>Second prize (all five digits, ${AMOUNT_2ND}):</strong> <span class="mono">${draw.second.slice(0, 6).map(esc).join(", ")}</span>${draw.second.length > 6 ? ` and ${draw.second.length - 6} more.` : "."}</p>` : ""}
      <div class="daily-links">
        <a class="btn btn-primary btn-small" href="/results/${date}/#${slot}">All prize numbers</a>
        <a class="btn btn-ghost btn-small" href="${gazetteUrl(slot, date)}" target="_blank" rel="noopener nofollow">Official gazette</a>
        <a class="btn btn-ghost btn-small" href="${feedUrl(slot, date)}" target="_blank" rel="noopener">Result feed</a>
      </div>
    </article>`;
  }

  function bnCard(slot, draw, date) {
    const meta = SLOTS[slot];
    return `<article class="draw-card is-live" style="--accent: var(--${slot})">
      <div class="draw-card-top">
        <span class="slot-pill">${meta.label}</span>
        <span class="state">${meta.state}</span>
        <span class="status live"><span class="pulse-dot"></span>লাইভ</span>
      </div>
      <h3><a href="/result/${date}/${slot}/">${esc(draw.name)}</a></h3>
      <div class="first-line"><span class="series-badge">${esc(draw.series)}</span><span class="first-number">${esc(draw.first)}</span></div>
      <div class="amount">১ম পুরস্কার <b>${AMOUNT_1ST}</b>${draw.drawNumber ? ` · ড্র ${esc(draw.drawNumber)}` : ""}</div>
      <div class="mini-numbers">${draw.second
        .slice(0, 4)
        .map((number) => `<span>${esc(number)}</span>`)
        .join("")}</div>
      <div class="draw-card-foot">
        <a class="link-arrow" href="/result/${date}/${slot}/">সম্পূর্ণ ফলাফল →</a>
        <div class="actions"><a class="btn btn-ghost btn-small" href="/results/${date}/#${slot}">সব ড্র</a></div>
      </div>
    </article>`;
  }

  function patchTicker(element, slot, draw, date) {
    element.classList.remove("pending");
    element.classList.add("is-live");
    element.setAttribute("href", `/results/${date}/#${slot}`);
    element.removeAttribute("data-live-pending");
    const number = element.querySelector(".t-number");
    const meta = element.querySelector(".t-meta");
    if (number) number.textContent = `${draw.series} ${draw.first}`;
    if (meta) meta.textContent = `${draw.shortName} \u00b7 live`;
  }

  function markHubHero(slot, draw) {
    const meta = SLOTS[slot];
    const lede = document.querySelector("[data-live-hub-lede]");
    if (lede) {
      lede.innerHTML = `Today's ${meta.label} draw is live: series <strong class="paper">${esc(draw.series)}</strong>, first prize <strong class="paper">${esc(draw.first)}</strong>.`;
    }
    const status = document.querySelector("[data-live-hub-status]");
    if (status) {
      status.className = "status live";
      status.setAttribute("title", "Numbers read directly from the official result feed");
      status.innerHTML = `<span class="pulse-dot"></span>Live \u00b7 official feed`;
    }
    const dateEl = document.querySelector("[data-live-hub-date]");
    if (dateEl) dateEl.textContent = prettyDate(draw.date);
    const actions = document.querySelector(".hero-actions");
    if (actions) {
      actions.innerHTML = `<a class="btn btn-primary" href="/results/${draw.date}/">All draws today</a><a class="btn btn-ghost" href="/checker/">Check a ticket</a><a class="btn btn-ghost" href="${gazetteUrl(slot, draw.date)}" target="_blank" rel="noopener nofollow">Official gazette</a>`;
    }
  }

  let bannerDismissed = false;
  const bannerShown = new Set();

  function showBanner(slot, draw) {
    if (bannerDismissed || bannerShown.has(slot)) return;
    bannerShown.add(slot);
    const meta = SLOTS[slot];
    let banner = document.getElementById("live-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "live-banner";
      banner.className = "live-banner";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-live", "polite");
      document.body.appendChild(banner);
    }
    banner.innerHTML = `<span class="live-banner-dot" aria-hidden="true"></span>
      <span><b>${meta.label} result is live.</b> Series ${esc(draw.series)} \u00b7 first prize ${esc(draw.first)}. Read from the official result feed; the full chart follows with the next site rebuild.</span>
      <button type="button" aria-label="Dismiss live result notice">\u00d7</button>`;
    banner.querySelector("button")?.addEventListener("click", () => {
      bannerDismissed = true;
      banner.remove();
    });
  }

  /**
   * Keep the surrounding copy honest after a slot is patched: result counts,
   * the home brief, date-page jump links and the daily wrap-up intro. Long
   * prose stays as built until the next rebuild; these are the numbers and
   * labels a visitor reads next to the freshly filled chart.
   */
  function refreshSummary(slot, draw) {
    const date = siteDate;
    const count = published.size;

    document.querySelectorAll("[data-live-count]").forEach((element) => {
      element.textContent = String(count);
    });

    document.querySelectorAll(`[data-live-sticky="${slot}"]`).forEach((element) => {
      element.setAttribute("href", `/result/${date}/${slot}/`);
      element.removeAttribute("aria-disabled");
      element.removeAttribute("data-live-sticky");
    });

    document.querySelectorAll(`[data-live-dot="${slot}"]`).forEach((element) => {
      element.classList.add("on");
    });

    const publishedLine = document.querySelector("[data-live-published-line]");
    if (publishedLine) {
      const parts = [];
      for (const s of SLOT_ORDER) {
        if (!published.has(s)) continue;
        const card = document.getElementById(`board-${s}`);
        const series = card?.querySelector(".board-series")?.textContent.trim() || "";
        const first = card?.querySelector(".board-number")?.textContent.trim() || "";
        if (series && first) {
          parts.push(
            `the ${SLOTS[s].label} ${SLOTS[s].state} draw (series <strong>${esc(series)}</strong>, first prize <strong>${esc(first)}</strong>)`,
          );
        }
      }
      if (parts.length) publishedLine.innerHTML = parts.join(", ");
    }

    const next = document.querySelector("[data-live-next]");
    if (next) {
      const pending = SLOT_ORDER.filter((s) => !published.has(s));
      next.innerHTML = pending.length
        ? `The ${SLOTS[pending[0]].label} ${SLOTS[pending[0]].state} draw is next at ${SLOTS[pending[0]].time} IST, and its result is expected by ${SLOTS[pending[0]].result} IST.`
        : `All three draws for ${prettyDate(date)} are published. The next result is the 1 PM Nagaland draw on the following day.`;
    }

    const verification = document.querySelector("[data-live-verification]");
    if (verification) verification.textContent = "Live feed · gazette pending";

    const wrap = document.querySelector("[data-live-wrap]");
    if (wrap) {
      wrap.textContent =
        count === 3 ? "Full-day wrap — all three draws published" : `Full-day wrap — ${count} of 3 published`;
    }

    const wrapBody = document.querySelector("[data-live-wrap-body]");
    if (wrapBody) {
      wrapBody.textContent =
        "The results above are read live from the official feed. The full wrap-up, prize totals and gazette cross-check are added by the next scheduled rebuild.";
    }

    const row = document.querySelector(`[data-live-daily-row="${slot}"]`);
    if (row) {
      row.outerHTML = `<a class="history-row" href="/result/${date}/${slot}/"><span style="width:46px;color:var(--${slot}-ink)">${SLOTS[slot].label}</span><span class="mono">${esc(draw.series)} ${esc(draw.first)}</span><b>…</b></a>`;
    }
  }

  function apply(slot, draw) {
    const date = siteDate;
    let touched = false;
    let hubTouched = false;

    document.querySelectorAll(`[data-live-pending-result="${slot}"]`).forEach((element) => {
      element.innerHTML = resultPanel(slot, draw, date);
      element.removeAttribute("data-live-pending-result");
      element.classList.add("is-live-mounted");
      const pageStatus = document.querySelector("[data-live-page-status]");
      if (pageStatus) {
        pageStatus.className = "status live";
        pageStatus.innerHTML = `<span class="pulse-dot"></span>Live · official feed`;
      }
      const pageLede = document.querySelector("[data-live-page-lede]");
      if (pageLede) {
        pageLede.innerHTML = `Live result: series <strong class="paper">${esc(draw.series)}</strong>, first prize <strong class="paper">${esc(draw.first)}</strong>. The full 2nd–5th chart is below; the gazette cross-check and PDF follow with the next rebuild.`;
      }
      touched = true;
    });

    document.querySelectorAll(`[data-live-pending="${slot}"]`).forEach((element) => {
      if (element.classList.contains("ticker-slot")) {
        patchTicker(element, slot, draw, date);
        touched = true;
        return;
      }
      if (element.classList.contains("board-card")) {
        document
          .querySelectorAll(".board-card.is-latest")
          .forEach((card) => card.classList.remove("is-latest"));
        element.outerHTML = boardCard(slot, draw, date);
        touched = true;
        return;
      }
      if (element.classList.contains("daily-block")) {
        element.outerHTML = dailyBlock(slot, draw, date);
        touched = true;
        return;
      }
      if (element.classList.contains("draw-card")) {
        element.outerHTML = bnCard(slot, draw, date);
        touched = true;
        return;
      }
      if (element.classList.contains("draw-section")) {
        const status = element.querySelector(".draw-head .status");
        if (status) {
          status.className = "status live";
          status.innerHTML = `<span class="pulse-dot"></span>Live`;
        }
        const empty = element.querySelector(".empty-state");
        if (empty) empty.outerHTML = compactPanel(slot, draw, date, { hub: true, datePage: false });
        element.removeAttribute("data-live-pending");
        touched = true;
        return;
      }
      element.removeAttribute("data-live-pending");
    });

    document.querySelectorAll(`[data-live-hub="${slot}"]`).forEach((element) => {
      element.innerHTML = compactPanel(slot, draw, date, {
        daily: true,
        hub: false,
        datePage: true,
      });
      element.removeAttribute("data-live-hub");
      touched = true;
      hubTouched = true;
    });

    if (!touched) return;

    published.add(slot);
    refreshSummary(slot, draw);

    document.querySelectorAll("[data-live-stale]").forEach((element) => {
      element.classList.add("is-live-hidden");
    });
    if (hubTouched) markHubHero(slot, draw);
    if (!hubTouched) showBanner(slot, draw);
  }

  /* ---------------------------------------------------------------- */
  /* polling                                                          */
  /* ---------------------------------------------------------------- */

  const watched = new Set();

  function hasMount(slot) {
    return Boolean(
      document.querySelector(
        `[data-live-pending="${slot}"], [data-live-pending-result="${slot}"], [data-live-hub="${slot}"]`,
      ),
    );
  }

  /**
   * Polling has deliberately no "give up N hours after the draw" cutoff.
   * GitHub's scheduler can skip a whole draw window, so the build may still
   * say "Awaited" long after the result is public; a visitor who lands late
   * must still get the numbers. Polling stops at midnight (siteDate stops
   * matching IST today) or when the mount is filled.
   */
  function watch(slot) {
    const meta = SLOTS[slot];
    if (!meta || watched.has(slot)) return;

    const now = istNow();
    if (now.date !== siteDate || !hasMount(slot)) return;

    const start = meta.draw + 2;
    watched.add(slot);

    if (now.minutes < start) {
      const wait = Math.min((start - now.minutes) * 60000 + 5000, 6 * 60 * 60000);
      window.setTimeout(() => {
        watched.delete(slot);
        watch(slot);
      }, wait);
      return;
    }

    let attempt = 0;
    let stopped = false;
    const finish = () => {
      stopped = true;
      watched.delete(slot);
    };
    const schedule = (delay) => {
      if (!stopped) window.setTimeout(tick, delay);
    };

    async function tick() {
      if (stopped) return;
      if (istNow().date !== siteDate) {
        finish();
        return;
      }
      if (document.hidden) {
        schedule(45000);
        return;
      }
      if (!hasMount(slot)) {
        finish();
        return;
      }
      attempt += 1;
      const draw = await fetchSlot(slot, siteDate);
      if (draw) {
        finish();
        apply(slot, draw);
        return;
      }
      schedule(Math.min(45000 + attempt * 15000, 300000));
    }

    tick();
  }

  function scan() {
    const slots = new Set();
    document.querySelectorAll("[data-live-pending]").forEach((element) => {
      const slot = element.getAttribute("data-live-pending");
      if (slot) slots.add(slot);
    });
    document.querySelectorAll("[data-live-pending-result]").forEach((element) => {
      const slot = element.getAttribute("data-live-pending-result");
      if (slot) slots.add(slot);
    });
    document.querySelectorAll("[data-live-hub]").forEach((element) => {
      const slot = element.getAttribute("data-live-hub");
      if (slot) slots.add(slot);
    });
    slots.forEach(watch);
  }

  let rescanTimer = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    window.clearTimeout(rescanTimer);
    rescanTimer = window.setTimeout(scan, 800);
  });

  window.setInterval(scan, 5 * 60000);
  scan();
})();
