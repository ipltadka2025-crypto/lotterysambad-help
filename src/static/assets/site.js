/* ==================================================================
   LOTTERYSAMBAD.HELP — client interactions
   No dependencies. Everything that touches a ticket number runs
   locally in this browser.
   ================================================================== */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Wall-clock seconds since midnight in IST, regardless of visitor timezone. */
  const IST_CLOCK = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const istSeconds = () => {
    const parts = {};
    for (const part of IST_CLOCK.formatToParts(new Date())) {
      if (part.type !== "literal") parts[part.type] = part.value;
    }
    return (Number(parts.hour) % 24) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  };

  const AMOUNT = {
    "1st": 10000000,
    consolation: 1000,
    "2nd": 10000,
    "3rd": 500,
    "4th": 250,
    "5th": 120,
  };
  const TIER_LABEL = {
    "1st": "1st prize",
    consolation: "Consolation",
    "2nd": "2nd prize",
    "3rd": "3rd prize",
    "4th": "4th prize",
    "5th": "5th prize",
  };
  const SLOT_LABEL = { "1pm": "1 PM", "6pm": "6 PM", "8pm": "8 PM" };
  const TIERS_4 = ["3rd", "4th", "5th"];
  const STORE = "lsb.tickets.v1";

  const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[ch]);

  const shortDate = (iso) => {
    try {
      return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  const longDate = (iso) => {
    try {
      return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  /* ---------------------------------------------------------------- */
  /* toast                                                             */
  /* ---------------------------------------------------------------- */

  let toastTimer = null;

  function toast(message, actionLabel, action) {
    const el = $("[data-toast]");
    if (!el) return;
    el.replaceChildren();
    const span = document.createElement("span");
    span.textContent = message;
    el.append(span);
    if (actionLabel) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = actionLabel;
      button.addEventListener("click", () => {
        el.classList.remove("show");
        if (typeof action === "function") action();
      });
      el.append(button);
    }
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove("show"), 4600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }

  async function shareLink(url, text) {
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, text, url });
        return;
      } catch (error) {
        if (error && error.name === "AbortError") return;
      }
    }
    const ok = await copyText(url);
    toast(ok ? "Link copied — paste it anywhere." : "Could not copy the link.", ok ? null : "Try again", () => shareLink(url, text));
  }

  /* ---------------------------------------------------------------- */
  /* drawer                                                            */
  /* ---------------------------------------------------------------- */

  const drawer = $("[data-drawer]");
  const menuOpeners = $$("[data-menu-open]");
  let lastFocus = null;

  function openDrawer() {
    if (!drawer) return;
    lastFocus = document.activeElement;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    menuOpeners.forEach((button) => button.setAttribute("aria-expanded", "true"));
    document.body.style.overflow = "hidden";
    const first = drawer.querySelector(".drawer-close");
    window.setTimeout(() => first?.focus(), 30);
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    menuOpeners.forEach((button) => button.setAttribute("aria-expanded", "false"));
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  menuOpeners.forEach((button) => button.addEventListener("click", openDrawer));
  $$("[data-menu-close]").forEach((el) => el.addEventListener("click", closeDrawer));

  drawer?.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = $$(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      drawer,
    ).filter((el) => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer?.classList.contains("open")) closeDrawer();
  });

  /* ---------------------------------------------------------------- */
  /* masthead                                                          */
  /* ---------------------------------------------------------------- */

  const masthead = $("[data-masthead]");
  if (masthead) {
    const onScroll = () => masthead.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------------------------------------------------------------- */
  /* countdown to the next IST draw                                    */
  /* ---------------------------------------------------------------- */

  const countdown = $("[data-countdown]");
  if (countdown) {
    const text = $("[data-countdown-text]", countdown);

    function nextDrawInfo() {
      const now = istSeconds();
      const draws = [
        { seconds: 13 * 3600, label: "1 PM draw" },
        { seconds: 18 * 3600, label: "6 PM draw" },
        { seconds: 20 * 3600, label: "8 PM draw" },
      ];
      for (const draw of draws) {
        if (draw.seconds > now) return { ...draw, remaining: draw.seconds - now };
      }
      return { ...draws[0], remaining: 86400 - now + draws[0].seconds };
    }

    function renderCountdown() {
      const info = nextDrawInfo();
      const hours = Math.floor(info.remaining / 3600);
      const minutes = Math.floor((info.remaining % 3600) / 60);
      const seconds = info.remaining % 60;
      const clock = [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
      if (text) {
        text.innerHTML = `Next <b>${info.label}</b> &middot; <b class="cd-clock">${clock}</b>`;
      }
      countdown.classList.toggle("urgent", info.remaining <= 900);
    }

    renderCountdown();
    window.setInterval(renderCountdown, 1000);
  }

  /* ---------------------------------------------------------------- */
  /* per-card countdown on awaited draws                               */
  /* ---------------------------------------------------------------- */

  const boardTimers = $$("[data-board-timer]");
  if (boardTimers.length) {
    const DRAW_TIMES = [13 * 3600, 18 * 3600, 20 * 3600];
    const pad = (n) => String(n).padStart(2, "0");

    const items = boardTimers.map((el) => {
      const [h, m] = String(el.dataset.drawAt || "").split(":").map(Number);
      const at = (h || 0) * 3600 + (m || 0) * 60;
      let prev = 0;
      for (const t of DRAW_TIMES) if (t < at) prev = t;
      if (!prev) prev = DRAW_TIMES[DRAW_TIMES.length - 1];
      return {
        el,
        at,
        gap: (at - prev + 86400) % 86400 || 86400,
        h: $("[data-t-h]", el),
        m: $("[data-t-m]", el),
        s: $("[data-t-s]", el),
        fill: $("[data-t-fill]", el),
        status: $("[data-t-status]", el),
        last: -1,
      };
    });

    const paintTimer = () => {
      const now = istSeconds();
      for (const item of items) {
        const left = item.at - now;
        const closed = left <= 0;
        const remaining = closed ? 0 : left;

        const done = Math.min(1, Math.max(0, (item.gap - remaining) / item.gap));
        if (item.fill) item.fill.style.width = `${(done * 100).toFixed(2)}%`;

        const ss = remaining % 60;
        if (item.last !== ss) {
          if (item.h) item.h.textContent = pad(Math.floor(remaining / 3600));
          if (item.m) item.m.textContent = pad(Math.floor((remaining % 3600) / 60));
          if (item.s) item.s.textContent = pad(ss);
          if (!reduceMotion) {
            item.el.classList.remove("is-tock");
            void item.el.offsetWidth;
            item.el.classList.add("is-tock");
          }
          item.last = ss;
        }

        item.el.classList.toggle("is-closed", closed);
        if (closed && item.status) {
          item.status.textContent =
            -left < 2700
              ? "Draw closed \u2014 numbers usually land within 15\u201345 minutes."
              : "Result still not published. The official gazette is the final word.";
        }
      }
    };

    paintTimer();
    window.setInterval(paintTimer, 1000);
  }

  /* ---------------------------------------------------------------- */
  /* live result polling (home / Bengali home)                         */
  /* ---------------------------------------------------------------- */

  const ticker = $("[data-ticker]");
  if (ticker) {
    let knownBuild = null;
    const load = async () => {
      try {
        const response = await fetch(`/data/latest.json?ts=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) return null;
        return await response.json();
      } catch {
        return null;
      }
    };

    load().then((data) => {
      if (data?.builtAt) knownBuild = data.builtAt;
    });

    window.setInterval(async () => {
      const data = await load();
      if (!data?.builtAt) return;
      if (!knownBuild) {
        knownBuild = data.builtAt;
        return;
      }
      if (data.builtAt === knownBuild) return;
      knownBuild = data.builtAt;

      for (const [slot, draw] of Object.entries(data.slots || {})) {
        const numberEl = $(`[data-live-number="${slot}"]`);
        const metaEl = $(`[data-live-meta="${slot}"]`);
        const linkEl = $(`[data-live-slot="${slot}"]`);
        if (numberEl) numberEl.textContent = `${draw.series} ${draw.first}`;
        if (metaEl) metaEl.textContent = `${String(draw.drawName || "").replace(/^Dear\s+/i, "")} · ${draw.verified ? "verified" : "published"}`;
        if (linkEl) {
          linkEl.classList.remove("pending");
          linkEl.setAttribute("href", draw.url || `/result/${data.date}/${slot}/`);
        }
      }
      toast("New result data is available.", "Refresh", () => window.location.reload());
    }, 60000);
  }

  /* ---------------------------------------------------------------- */
  /* ticket checker                                                    */
  /* ---------------------------------------------------------------- */

  const resultCache = new Map();

  function getResult(date) {
    if (resultCache.has(date)) return resultCache.get(date);
    const promise = fetch(`/data/results/${date}.json`, { cache: "no-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Result file not found");
        return response.json();
      })
      .catch((error) => {
        resultCache.delete(date);
        throw error;
      });
    resultCache.set(date, promise);
    return promise;
  }

  const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

  function normalizeNumber(value) {
    return String(value ?? "")
      .replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)))
      .replace(/\D/g, "");
  }

  function normalizeSeries(value) {
    return String(value ?? "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 3);
  }

  function checkTicket(record, slot, number, series) {
    const draw = record?.slots?.[slot];
    if (!draw) return { missing: true, record, slot, number, series };

    const matches = [];
    const first = String(draw.first || "");
    const drawSeries = String(draw.series || "").toUpperCase();
    const userSeries = normalizeSeries(series);
    let needsSeries = false;

    if (number === first) {
      if (!userSeries) {
        needsSeries = true;
      } else if (userSeries === drawSeries) {
        matches.push({
          tier: "1st",
          amount: AMOUNT["1st"],
          number: first,
          detail: `Exact series ${drawSeries} · all 5 digits`,
        });
      } else {
        matches.push({
          tier: "consolation",
          amount: AMOUNT.consolation,
          number: first,
          detail: `Same 5 digits, series ${userSeries} instead of ${drawSeries}`,
        });
      }
    }

    if ((draw.prizes?.["2nd"] || []).includes(number)) {
      matches.push({
        tier: "2nd",
        amount: AMOUNT["2nd"],
        number,
        detail: "All 5 digits · any series",
      });
    }

    const last4 = number.slice(-4);
    for (const tier of TIERS_4) {
      if ((draw.prizes?.[tier] || []).includes(last4)) {
        matches.push({
          tier,
          amount: AMOUNT[tier],
          number: last4,
          detail: "Last 4 digits · any series",
        });
      }
    }

    const total = matches.reduce((sum, match) => sum + match.amount, 0);
    return { missing: false, record, draw, slot, number, series: userSeries, matches, total, needsSeries };
  }

  function checkerTarget(form) {
    if (form.id === "checker-page") {
      return $("[data-check-results]") || form.querySelector("[data-checker-result]");
    }
    return form.querySelector("[data-checker-result]");
  }

  function checkHead(draw, date, slot, title, sub) {
    return `<div class="check-head">
      <span class="ic">${checkIcon()}</span>
      <div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(sub)}</p></div>
    </div>`;
  }

  function checkIcon() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v6c0 4.2 2.9 7.8 7 9 4.1-1.2 7-4.8 7-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>`;
  }

  function renderCheck(form, result) {
    const target = checkerTarget(form);
    if (!target) return;
    target.classList.add("show");
    target.classList.remove("win", "lose");

    const { record, slot, number, series, matches, total, needsSeries, missing } = result;
    const date = record?.date || form.elements.date.value;
    const drawName = result.draw?.drawName || `${SLOT_LABEL[slot]} draw`;
    const resultUrl = `/result/${date}/${slot}/`;
    const drawLine = `${drawName} · ${longDate(date)} · ${SLOT_LABEL[slot]}`;

    if (missing) {
      target.classList.add("lose");
      target.innerHTML = `<div class="check-empty"><b>Result not published yet.</b> The ${SLOT_LABEL[slot]} draw for ${escapeHtml(shortDate(date))} has not appeared in the result feed. Draws are usually published within 15–45 minutes. <a href="/results/${date}/#${slot}" style="color:var(--gold)">Open the date page</a> or try again shortly.</div>`;
      return;
    }

    if (!matches.length && needsSeries) {
      target.classList.add("lose");
      target.innerHTML = `${checkHead(result.draw, date, slot, "This is the 1st-prize number.", `${escapeHtml(drawLine)} — series ${escapeHtml(result.draw.series)}, number ${escapeHtml(result.draw.first)}`)}
        <div class="check-empty">Enter your ticket’s series to see whether you won the <b>${inr(AMOUNT["1st"])}</b> first prize or the <b>${inr(AMOUNT.consolation)}</b> consolation prize. The 5-digit number alone is not enough for this tier.</div>`;
      return;
    }

    if (!matches.length) {
      target.classList.add("lose");
      target.innerHTML = `${checkHead(result.draw, date, slot, "No prize match.", escapeHtml(drawLine))}
        <div class="check-empty">Ticket <b>${escapeHtml(number)}</b> did not match any prize tier in this draw. You can <a href="${resultUrl}" style="color:var(--gold)">open the full result</a> to check the lists yourself, or try another draw.</div>`;
      return;
    }

    target.classList.add("win");
    const rows = matches
      .map(
        (match) => `<div class="match">
          <span class="tier">${escapeHtml(TIER_LABEL[match.tier] || match.tier)}</span>
          <div class="info"><b>${escapeHtml(match.number)}</b><span>${escapeHtml(match.detail)}</span></div>
          <span class="amt">${inr(match.amount)}</span>
        </div>`,
      )
      .join("");

    const seriesNote = needsSeries
      ? `<div class="check-empty" style="margin-top:10px">This number is also the 1st-prize number. Add your series to check the ₹1,00,00,000 first prize or the ₹1,000 consolation.</div>`
      : "";

    target.innerHTML = `${checkHead(result.draw, date, slot, matches.length === 1 ? "You have a winning ticket." : "Your ticket matched more than one prize.", escapeHtml(drawLine))}
      <div class="match-list">${rows}</div>
      ${seriesNote}
      <div class="check-total"><span>Total of matches</span><b>${inr(total)}</b></div>
      <p class="checker-note" style="margin:8px 0 0">Some lotteries pay only the highest applicable prize per ticket. Confirm the payout and claim process at the official state lottery office — never pay an agent.</p>
      <div class="check-actions">
        <button class="btn btn-ghost btn-small" type="button" data-save-ticket>Save ticket</button>
        <button class="btn btn-ghost btn-small" type="button" data-share-check>Share result</button>
        <a class="btn btn-primary btn-small" href="${resultUrl}">Full result</a>
      </div>`;

    target.querySelector("[data-save-ticket]")?.addEventListener("click", () => {
      saveTicket({ number, series: series || "", date, slot });
      toast("Ticket saved on this device.");
      renderSavedTickets();
    });

    target.querySelector("[data-share-check]")?.addEventListener("click", () => {
      shareLink(
        `${location.origin}${resultUrl}`,
        `${drawName} ${SLOT_LABEL[slot]} ${shortDate(date)}: ${result.draw.series} ${result.draw.first}`,
      );
    });

    if (total > 0) confetti();
  }

  async function runCheck(form, { scroll = true } = {}) {
    const target = checkerTarget(form);
    const number = normalizeNumber(form.elements.number.value);
    const series = normalizeSeries(form.elements.series.value);
    const date = form.elements.date.value;
    const slot = form.elements.slot.value;

    if (number.length !== 5) {
      if (target) {
        target.classList.add("show", "lose");
        target.classList.remove("win");
        target.innerHTML = `<div class="check-empty"><b>Enter a 5-digit ticket number.</b> Lottery Sambad tickets have five digits. Check the number printed on your ticket and try again.</div>`;
      }
      form.elements.number.focus();
      return;
    }

    if (target) {
      target.classList.add("show");
      target.classList.remove("win", "lose");
      target.innerHTML = `<div class="check-empty">Checking ticket <b>${escapeHtml(number)}</b> against the ${SLOT_LABEL[slot]} draw on ${escapeHtml(shortDate(date))}…</div>`;
    }

    try {
      const record = await getResult(date);
      const result = checkTicket(record, slot, number, series);
      renderCheck(form, result);
      if (scroll && target && form.id === "checker-page") {
        target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      }
      const params = new URLSearchParams({ date, slot, number });
      if (series) params.set("series", series);
      history.replaceState(null, "", `${location.pathname}?${params.toString()}`);
    } catch {
      if (target) {
        target.classList.add("show", "lose");
        target.innerHTML = `<div class="check-empty"><b>We could not load that result.</b> Check your connection and try again. If the draw is very recent, the result may still be publishing.</div>`;
      }
    }
  }

  $$("form[data-checker]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      runCheck(form);
    });

    const numberInput = form.elements.number;
    numberInput?.addEventListener("input", () => {
      const cleaned = normalizeNumber(numberInput.value).slice(0, 5);
      if (numberInput.value !== cleaned) numberInput.value = cleaned;
    });

    const seriesInput = form.elements.series;
    seriesInput?.addEventListener("input", () => {
      const cleaned = normalizeSeries(seriesInput.value);
      if (seriesInput.value !== cleaned) seriesInput.value = cleaned;
    });
  });

  /* prefill from a shared checker URL */
  const params = new URLSearchParams(location.search);
  const prefillForm = $("form#checker-page");
  if (prefillForm && params.get("number") && params.get("date") && params.get("slot")) {
    prefillForm.elements.number.value = normalizeNumber(params.get("number"));
    prefillForm.elements.series.value = normalizeSeries(params.get("series") || "");
    if ($$("option", prefillForm.elements.date).some((o) => o.value === params.get("date"))) {
      prefillForm.elements.date.value = params.get("date");
    }
    if (["1pm", "6pm", "8pm"].includes(params.get("slot"))) {
      prefillForm.elements.slot.value = params.get("slot");
    }
    runCheck(prefillForm, { scroll: false });
  }

  /* ---------------------------------------------------------------- */
  /* saved tickets                                                     */
  /* ---------------------------------------------------------------- */

  function readTickets() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (ticket) =>
          ticket &&
          /^\d{5}$/.test(String(ticket.number || "")) &&
          /^\d{4}-\d{2}-\d{2}$/.test(String(ticket.date || "")) &&
          ["1pm", "6pm", "8pm"].includes(ticket.slot),
      );
    } catch {
      return [];
    }
  }

  function writeTickets(tickets) {
    try {
      localStorage.setItem(STORE, JSON.stringify(tickets.slice(0, 12)));
    } catch {
      /* private mode or storage disabled — saving is optional */
    }
  }

  function saveTicket(ticket) {
    const list = readTickets().filter(
      (item) =>
        !(
          item.number === ticket.number &&
          item.date === ticket.date &&
          item.slot === ticket.slot &&
          (item.series || "") === (ticket.series || "")
        ),
    );
    list.unshift({ ...ticket, savedAt: new Date().toISOString() });
    writeTickets(list);
  }

  async function renderSavedTickets() {
    const target = $("[data-saved-tickets]");
    if (!target) return;
    const tickets = readTickets();
    if (!tickets.length) {
      target.innerHTML = `<p class="checker-note" style="margin:0">No saved tickets yet. Check a ticket and tap “Save ticket” to keep it here. Saved tickets stay on this device.</p>`;
      return;
    }

    target.innerHTML = tickets
      .map(
        (ticket, index) => `<div class="saved-ticket" data-ticket-index="${index}" role="button" tabindex="0" aria-label="Check saved ticket ${escapeHtml(ticket.number)}">
          <div><b>${escapeHtml(ticket.number)}</b><span>${escapeHtml(shortDate(ticket.date))} · ${SLOT_LABEL[ticket.slot]}</span></div>
          <span class="saved-status" data-saved-status="${index}">Checking…</span>
          <button type="button" data-remove-ticket="${index}" aria-label="Remove saved ticket">×</button>
        </div>`,
      )
      .join("");

    target.querySelectorAll("[data-remove-ticket]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const index = Number(button.dataset.removeTicket);
        const list = readTickets();
        list.splice(index, 1);
        writeTickets(list);
        renderSavedTickets();
        toast("Saved ticket removed.");
      });
    });

    const activate = (index) => {
      const ticket = readTickets()[index];
      const form = $("form#checker-page") || $("form[data-checker]");
      if (!ticket || !form) return;
      form.elements.number.value = ticket.number;
      form.elements.series.value = ticket.series || "";
      form.elements.date.value = ticket.date;
      form.elements.slot.value = ticket.slot;
      form.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      runCheck(form, { scroll: false });
    };

    target.querySelectorAll("[data-ticket-index]").forEach((row) => {
      row.addEventListener("click", () => activate(Number(row.dataset.ticketIndex)));
      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate(Number(row.dataset.ticketIndex));
        }
      });
    });

    await Promise.all(
      tickets.map(async (ticket, index) => {
        const status = target.querySelector(`[data-saved-status="${index}"]`);
        if (!status) return;
        try {
          const record = await getResult(ticket.date);
          const result = checkTicket(record, ticket.slot, ticket.number, ticket.series || "");
          if (result.missing) {
            status.textContent = "Awaited";
            status.style.color = "var(--muted)";
          } else if (result.matches.length) {
            status.textContent = `Won ${inr(result.total)}`;
            status.style.color = "var(--emerald)";
          } else if (result.needsSeries) {
            status.textContent = "Add series";
            status.style.color = "var(--gold)";
          } else {
            status.textContent = "No match";
            status.style.color = "var(--muted)";
          }
        } catch {
          status.textContent = "Unavailable";
          status.style.color = "var(--muted)";
        }
      }),
    );
  }

  renderSavedTickets();

  /* checker mode toggle */
  $$("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      $$("[data-mode]").forEach((other) => other.classList.toggle("active", other === button));
      if (button.dataset.mode === "saved") {
        const panel = $("[data-saved-tickets]")?.closest(".side-card");
        panel?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        if (!readTickets().length) toast("No saved tickets yet. Check a ticket, then tap Save ticket.");
      } else {
        $("form#checker-page")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    });
  });

  /* ---------------------------------------------------------------- */
  /* copy + share                                                      */
  /* ---------------------------------------------------------------- */

  document.addEventListener("click", async (event) => {
    const copyButton = event.target.closest("[data-copy]");
    if (copyButton) {
      const ok = await copyText(copyButton.dataset.copy);
      toast(ok ? `Copied ${copyButton.dataset.copy}` : "Could not copy the number.");
      return;
    }

    const copyLink = event.target.closest("[data-copy-link]");
    if (copyLink) {
      const ok = await copyText(copyLink.dataset.copyLink);
      toast(ok ? "Link copied." : "Could not copy the link.");
      return;
    }

    const shareButton = event.target.closest("[data-share-url]");
    if (shareButton) {
      shareLink(shareButton.dataset.shareUrl, shareButton.dataset.shareText || document.title);
    }
  });

  /* ---------------------------------------------------------------- */
  /* archive filter + date jump                                        */
  /* ---------------------------------------------------------------- */

  const archiveToolbar = $("[data-archive-toolbar]");
  if (archiveToolbar) {
    const buttons = $$("[data-filter]", archiveToolbar);
    const cards = $$("[data-archive-card]");
    const months = $$("[data-archive-month]");
    let activeFilter = "all";

    const applyFilter = () => {
      for (const card of cards) {
        let visibleRows = 0;
        for (const row of $$("[data-slot-row]", card)) {
          const show = activeFilter === "all" || row.dataset.slotRow === activeFilter;
          row.hidden = !show;
          if (show) visibleRows += 1;
        }
        card.classList.toggle("is-filtered", visibleRows === 0);
      }
      for (const month of months) {
        const hasVisible = $$("[data-archive-card]", month).some(
          (card) => !card.classList.contains("is-filtered"),
        );
        month.hidden = !hasVisible;
      }
    };

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        activeFilter = button.dataset.filter;
        buttons.forEach((other) => other.classList.toggle("active", other === button));
        applyFilter();
      });
    });

    const dateInput = $("[data-date-jump]", archiveToolbar);
    const goButton = $("[data-date-go]", archiveToolbar);
    let archiveDates = null;

    const goToDate = async () => {
      if (!dateInput?.value) {
        toast("Choose a date first.");
        return;
      }
      if (!archiveDates) {
        try {
          const index = await fetch("/data/index.json", { cache: "no-cache" }).then((r) => r.json());
          archiveDates = new Set((index.dates || []).map((entry) => entry.date));
        } catch {
          archiveDates = new Set();
        }
      }
      if (archiveDates.has(dateInput.value)) {
        location.href = `/results/${dateInput.value}/`;
      } else {
        toast("That date is outside the 30-day archive.");
      }
    };

    goButton?.addEventListener("click", goToDate);
    dateInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        goToDate();
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* statistics number search                                          */
  /* ---------------------------------------------------------------- */

  const searchForm = $("[data-number-search]");
  if (searchForm) {
    let statsPromise = null;
    const getStats = () => {
      if (!statsPromise) {
        statsPromise = fetch("/data/stats.json", { cache: "no-cache" }).then((response) => {
          if (!response.ok) throw new Error("Stats unavailable");
          return response.json();
        });
      }
      return statsPromise;
    };

    const tierName = (index) => TIERS_4[index] || "prize";

    searchForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = searchForm.elements.number;
      const output = $("[data-number-result]");
      const number = normalizeNumber(input.value);
      if (!/^\d{4,5}$/.test(number)) {
        if (output) output.innerHTML = `<div class="check-empty"><b>Enter 4 or 5 digits.</b> Use the last four digits to search 3rd–5th prizes, or all five digits to search 2nd prizes and first prizes.</div>`;
        input.focus();
        return;
      }
      if (output) output.innerHTML = `<div class="check-empty">Searching the last 30 days for <b>${escapeHtml(number)}</b>…</div>`;

      try {
        const stats = await getStats();
        const hits = [];
        const add = (dateIndex, slotIndex, tier, num, extra = "") => {
          hits.push({
            date: stats.dates[dateIndex],
            slot: stats.slots[slotIndex],
            tier,
            number: num,
            extra,
          });
        };

        if (number.length === 5) {
          for (const [dateIndex, slotIndex, series] of stats.firsts?.[number] || []) {
            add(dateIndex, slotIndex, "1st", number, `Series ${series}`);
          }
          for (const [dateIndex, slotIndex] of stats.five?.[number] || []) {
            add(dateIndex, slotIndex, "2nd", number, "All 5 digits");
          }
          const last4 = number.slice(-4);
          for (const [dateIndex, slotIndex, tierIndex] of stats.four?.[last4] || []) {
            add(dateIndex, slotIndex, tierName(tierIndex), last4, "Last 4 digits");
          }
        } else {
          for (const [dateIndex, slotIndex, tierIndex] of stats.four?.[number] || []) {
            add(dateIndex, slotIndex, tierName(tierIndex), number, "Last 4 digits");
          }
        }

        const seen = new Set();
        const unique = hits.filter((hit) => {
          const key = `${hit.date}|${hit.slot}|${hit.tier}|${hit.number}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        unique.sort((a, b) => (a.date === b.date ? b.slot.localeCompare(a.slot) : b.date.localeCompare(a.date)));

        if (!unique.length) {
          if (output) {
            output.innerHTML = `<div class="check-empty"><b>No prize match for ${escapeHtml(number)}</b> in the last 30 days. That does not mean a ticket is invalid — the archive only covers the published draws. <a href="/checker/" style="color:var(--gold)">Run a full ticket check</a> for a specific date.</div>`;
          }
          return;
        }

        const groups = new Map();
        for (const hit of unique) {
          if (!groups.has(hit.date)) groups.set(hit.date, []);
          groups.get(hit.date).push(hit);
        }

        const html = [`<p class="checker-note" style="margin:0 0 12px"><b style="color:var(--paper)">${unique.length}</b> match${unique.length === 1 ? "" : "es"} for <b style="color:var(--paper)">${escapeHtml(number)}</b> across the last 30 days.</p>`];
        for (const [date, dateHits] of groups) {
          html.push(`<div class="lookup-group"><h3>${escapeHtml(longDate(date))}</h3>`);
          for (const hit of dateHits) {
            html.push(`<div class="lookup-row">
              <span class="tag">${escapeHtml(hit.tier)}</span>
              <a href="/result/${hit.date}/${hit.slot}/">${escapeHtml(hit.number)}</a>
              <span class="meta">${SLOT_LABEL[hit.slot]} · ${escapeHtml(hit.extra)}</span>
            </div>`);
          }
          html.push(`</div>`);
        }
        html.push(`<p class="checker-note" style="margin-top:12px">These are historical matches, not a prediction. Check the exact date and draw time on your ticket before claiming.</p>`);
        if (output) output.innerHTML = html.join("");
      } catch {
        if (output) output.innerHTML = `<div class="check-empty"><b>Statistics are temporarily unavailable.</b> Please try again, or use the <a href="/checker/" style="color:var(--gold)">ticket checker</a> for a specific draw.</div>`;
      }
    });

    searchForm.elements.number?.addEventListener("input", () => {
      const input = searchForm.elements.number;
      const cleaned = normalizeNumber(input.value).slice(0, 5);
      if (input.value !== cleaned) input.value = cleaned;
    });
  }

  /* ---------------------------------------------------------------- */
  /* reveal on scroll                                                  */
  /* ---------------------------------------------------------------- */

  if (!reduceMotion && "IntersectionObserver" in window) {
    const candidates = $$(".draw-card, .trust-card, .stat-card, .step, .archive-card").filter(
      (el) => !el.closest(".drawer"),
    );
    if (candidates.length) {
      candidates.forEach((el) => el.classList.add("reveal"));
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("in");
              observer.unobserve(entry.target);
            }
          }
        },
        { rootMargin: "0px 0px -30px 0px", threshold: 0.04 },
      );
      candidates.forEach((el) => observer.observe(el));
      window.setTimeout(() => {
        candidates.forEach((el) => el.classList.add("in"));
      }, 1800);
    }
  }

  /* ---------------------------------------------------------------- */
  /* confetti                                                          */
  /* ---------------------------------------------------------------- */

  function confetti() {
    const canvas = $("[data-confetti]");
    if (!canvas || reduceMotion) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);

    const colors = ["#e9b949", "#2fbf8f", "#f6f1e4", "#f7d98b", "#a78bfa", "#3dd6c0"];
    const particles = Array.from({ length: 130 }, () => ({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * 140,
      y: window.innerHeight * 0.44,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 12 - 3,
      size: 4 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.32,
    }));

    const started = performance.now();
    const frame = (now) => {
      const elapsed = now - started;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.save();
      context.scale(dpr, dpr);
      for (const particle of particles) {
        particle.vy += 0.24;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vx *= 0.995;
        particle.rotation += particle.spin;
        context.globalAlpha = Math.max(0, 1 - elapsed / 2300);
        context.fillStyle = particle.color;
        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        context.restore();
      }
      context.restore();
      if (elapsed < 2300) {
        window.requestAnimationFrame(frame);
      } else {
        context.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    window.requestAnimationFrame(frame);
  }

  /* ---------- light / dark theme ---------- */
  const root = document.documentElement;
  const themeColor = $('meta[data-theme-color]');
  const themeButtons = $$('[data-theme-toggle]');
  const applyTheme = (theme) => {
    if (theme === "dark") root.setAttribute("data-theme", "dark");
    else root.removeAttribute("data-theme");
    if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#07110e" : "#f5f2e9");
    themeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      button.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    });
  };
  applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  themeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("ls-theme", next);
      } catch (error) {
        /* private mode: keep the choice for this page only */
      }
    });
  });

  /* expose a tiny hook for future buttons */
  window.LSB = { toast, confetti, checkTicket };
})();
