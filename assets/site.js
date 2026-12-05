/* Rowie's: reads content.json and fills in the special, hours, menu and spices.
   Nothing here needs a build step. */
(() => {
  "use strict";

  const PHONE = "27827251918";
  const TZ = "Africa/Johannesburg";
  const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const DAY_LABEL = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };
  const DAY_SHORT = { monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu", friday: "Fri", saturday: "Sat", sunday: "Sun" };
  const JSONLD_DAY = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const has = (s) => typeof s === "string" && s.trim() !== "";
  const ph = () => ""; // the site is live: gaps stay hidden instead of showing a placeholder note

  const wa = (msg) => `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`;
  const MSG_GENERAL = "Hi Rowie's, I'd like to place an order.";

  const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3 1 2.6 1.1 2.8.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z"/></svg>';

  /* ---------- time in Cape Town ---------- */
  function nowInSA() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t)?.value;
    const hour = Number(get("hour")) % 24;
    return {
      day: get("weekday").toLowerCase(),
      minutes: hour * 60 + Number(get("minute")),
      date: `${get("year")}-${get("month")}-${get("day")}`,
    };
  }
  const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
  function parseRange(v) {
    if (!has(v) || v.trim().toLowerCase() === "closed") return null;
    const m = v.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
    if (!m) return null;
    return { open: m[1].padStart(5, "0"), close: m[2].padStart(5, "0") };
  }

  /* ---------- South African public holidays: the shop is closed on all of them ---------- */
  const isoDay = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const weekdayOf = (iso) => DAYS[new Date(iso + "T12:00:00Z").getUTCDay()];
  function easterSunday(y) { // Gregorian computus (anonymous algorithm)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return isoDay(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
  }
  const holidayCache = {};
  function saHolidays(y) {
    if (holidayCache[y]) return holidayCache[y];
    const fixed = [[1, 1], [3, 21], [4, 27], [5, 1], [6, 16], [8, 9], [9, 24], [12, 16], [12, 25], [12, 26]].map(([m, d]) => isoDay(y, m, d));
    const easter = easterSunday(y);
    const days = new Set([...fixed, addDays(easter, -2), addDays(easter, 1)]); // Good Friday, Family Day
    fixed.forEach((iso) => { if (weekdayOf(iso) === "sunday") days.add(addDays(iso, 1)); }); // a Sunday holiday moves to Monday
    return (holidayCache[y] = days);
  }
  // closed for the whole day: a public holiday, or a date Rowie lists in content.json "closedDates"
  const closedOn = (iso, hours) => saHolidays(+iso.slice(0, 4)).has(iso) || (hours?.closedDates || []).includes(iso);

  function computeStatus(hours) {
    if (!hours) return null;
    const now = nowInSA();
    const shut = closedOn(now.date, hours);
    const today = shut ? null : parseRange(hours[now.day]);
    if (today && now.minutes >= toMin(today.open) && now.minutes < toMin(today.close)) {
      return { open: true, text: `Open now · until ${today.close}` };
    }
    if (today && now.minutes < toMin(today.open)) {
      return { open: false, text: `Closed · opens ${today.open} today` };
    }
    const why = shut ? (saHolidays(+now.date.slice(0, 4)).has(now.date) ? "Closed today (public holiday)" : "Closed today") : "Closed";
    for (let i = 1; i <= 14; i++) {
      const iso = addDays(now.date, i), d = weekdayOf(iso);
      const r = closedOn(iso, hours) ? null : parseRange(hours[d]);
      if (r) return { open: false, text: `${why} · opens ${i === 1 ? "tomorrow" : DAY_SHORT[d]} ${r.open}` };
    }
    return { open: false, text: why };
  }

  /* ---------- preview modes for testing (?preview=...) ---------- */
  function applyPreview(c) {
    const p = new URLSearchParams(location.search).get("preview");
    if (!p) return c;
    const today = nowInSA().date;
    if (p === "special" || p === "soldout" || p === "long") {
      c.special = {
        show: true, date: today,
        dish: p === "long" ? "Slow-cooked lamb and potato curry with extra gravy and a double portion of rotis (preview)" : "Lamb curry (preview)",
        comesWith: p === "long" ? "Lamb on the bone, potato, basmati rice or two rotis, sambals and salad. Uitstekend vir 'n groot honger middagete saam met die hele familie. (preview text)" : "Lamb on the bone, with basmati rice or roti, and salad.",
        price: p === "long" ? "R1 250" : "", soldOut: p === "soldout",
      };
    }
    if (p === "none") { c.special = { show: false }; c.setMeals = null; }
    if (p === "long") {
      c.menu = [{ group: "Curries met 'n baie lang naam vir die groep (preview)", items: [
        { name: "Durban-style mutton and potato curry with extra-thick gravy (preview)", description: "Very long description to test wrapping. Lamb on the bone, potato, basmati rice or roti, sambals and salad, made fresh in the shop every morning. (preview)", price: "R1 250", signature: true, soldOut: false },
        { name: "Lamb curry (preview)", description: "Sold-out state.", price: "R95", signature: true, soldOut: true },
      ] }];
      c.spices = [{ group: "Speserye met 'n baie lang groepnaam (preview)", note: "Long note to test wrapping under the group name. (preview)", items: [
        { name: "Kashmiri chilli powder extra-fine super-long-name (preview)", prices: { "100g": "R32.95", "250g": "R79.95", "500g": "R1 249.95" }, soldOut: false },
        { name: "Sold-out spice (preview)", prices: { "100g": "R22.95" }, soldOut: true },
        { name: "No price yet (preview)", prices: {}, soldOut: false },
      ] }];
    }
    if (p === "nodata") return null;
    return c;
  }

  /* ---------- renderers ---------- */
  function renderStatus(c) {
    const st = computeStatus(c?.hours);
    $$("[data-status]").forEach((el) => {
      if (!st) { el.textContent = ""; return; }
      const usual = c.hours.confirmed ? "" : " (usual hours)";
      el.dataset.open = String(st.open);
      el.textContent = st.text + usual;
      el.title = c.hours.confirmed ? "" : "Going by our usual hours, still to be confirmed";
    });
  }

  // one row of the hours table; on a public holiday or closed date, today's row says it's closed
  function hoursRow(c, d, today) {
    const now = nowInSA();
    const shutToday = d === today && closedOn(now.date, c.hours);
    const r = shutToday ? null : parseRange(c.hours[d]);
    const cell = shutToday
      ? (saHolidays(+now.date.slice(0, 4)).has(now.date) ? "Closed today (public holiday)" : "Closed today")
      : r ? `${r.open} – ${r.close}` : "Closed";
    return `<tr data-today="${d === today}"><th scope="row">${DAY_LABEL[d]}</th><td>${cell}</td></tr>`;
  }

  function renderHours(c) {
    const el = $("[data-hours]");
    if (!el) return;
    if (!c?.hours) { el.innerHTML = `<p class="notice">Hours aren't loading right now. Message us on WhatsApp to check.</p>`; return; }
    const today = nowInSA().day;
    const order = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const rows = order.map((d) => {
      return hoursRow(c, d, today);
    }).join("");
    const note = [
      c.hours.confirmed ? "" : `${ph("HOURS: to be confirmed with Rowie")}`,
      has(c.hours.note) ? esc(c.hours.note) : ph("PUBLIC HOLIDAYS: opening rules to confirm"),
    ].filter(Boolean).join(" ");
    el.innerHTML = `<table class="hours"><caption>Opening hours</caption><tbody>${rows}</tbody></table><p class="hours__note">${note}</p>`;
  }

  function renderFootHours(c) {
    const el = $("[data-foot-hours]");
    if (!el) return;
    if (!c?.hours) { el.innerHTML = `<p>Message us on WhatsApp to check.</p>`; return; }
    const today = nowInSA().day;
    const order = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const rows = order.map((d) => {
      return hoursRow(c, d, today);
    }).join("");
    const note = [
      c.hours.confirmed ? "" : ph("HOURS: to be confirmed with Rowie"),
      has(c.hours.note) ? esc(c.hours.note) : "",
    ].filter(Boolean).join(" ");
    el.innerHTML = `<table class="foot__hours"><caption class="sr-only">Opening hours</caption><tbody>${rows}</tbody></table>${note ? `<p class="foot__hoursnote">${note}</p>` : ""}`;
  }

  function renderSpecial(c) {
    const host = $("[data-special]");
    if (!host) return;
    const section = host.closest("section");
    const sp = c?.special;
    const today = nowInSA().date;
    const isToday = sp && sp.show !== false && has(sp.dish) && (!has(sp.date) || sp.date === today) && has(sp.date);
    const set = setMealDays(c);

    if (!isToday && !set.length) { section.hidden = true; return; }
    section.hidden = false;

    const heading = $("[data-special-heading]");
    const lede = $("[data-special-lede]");
    let html;
    if (isToday) {
      const sold = !!sp.soldOut;
      heading.textContent = sold ? "Today's special has sold out." : "Today's special is on.";
      lede.textContent = sold
        ? "Message us for what's next."
        : "It often sells out, so get your order in early.";
      html = `
        <div class="docket" data-soldout="${sold}">
          <div class="docket__top"><span>Today's special</span><span>${esc(formatDate(today))}</span></div>
          ${sold ? `<span class="docket__stamp" aria-hidden="true">Sold out</span>` : ""}
          <p class="docket__dish">${esc(sp.dish)}${sold ? '<span class="sr-only"> (sold out)</span>' : ""}</p>
          ${has(sp.comesWith) ? `<p class="docket__with">${esc(sp.comesWith)}</p>` : ""}
          <p class="docket__price">${has(sp.price) ? esc(sp.price) : `<small>Price on WhatsApp</small>`}</p>
          <div class="docket__act">
            ${sold
              ? `<a class="btn" href="${wa(`Hi Rowie's, I saw the ${sp.dish} is sold out. What else is on today?`)}" target="_blank" rel="noopener">${WA_ICON}Ask what's next</a>`
              : `<a class="btn" href="${wa(`Hi Rowie's, I'd like to order today's special: ${sp.dish}.`)}" target="_blank" rel="noopener">${WA_ICON}Order this on WhatsApp</a>`}
          </div>
        </div>`;
    } else {
      // no dated special: show the week's set meals, with today's on top when there is one
      const now = nowInSA();
      const todays = closedOn(now.date, c.hours) ? null : set.find((s) => s.day === now.day);   // no set meal on a closed day
      heading.textContent = todays ? "Today is set meal day." : "Set meals, three days a week.";
      lede.textContent = todays
        ? "It often sells out, so get your order in early."
        : "The other days the meal changes. Ask what's on today, or plan for a set meal day.";
      html = `
        <div class="docket">
          <div class="docket__top"><span>${todays ? "Today's set meal" : "Set meals"}</span><span>${esc(set.map((s) => DAY_SHORT[s.day]).join(" · "))}</span></div>
          ${todays ? `<p class="docket__dish">${esc(todays.dish)}</p>` : ""}
          <ul class="setmeals">${set.map((s) => `
            <li class="setmeals__row"${s === todays ? ' aria-current="date"' : ""}>
              <span class="setmeals__day">${DAY_LABEL[s.day]}</span>
              <span class="setmeals__dish">${esc(s.dish)}</span>
              ${s === todays ? '<span class="tag setmeals__today">Today</span>' : ""}
            </li>`).join("")}
          </ul>
          <div class="docket__act">
            ${todays
              ? `<a class="btn" href="${wa(`Hi Rowie's, I'd like to order today's set meal: ${todays.dish}.`)}" target="_blank" rel="noopener">${WA_ICON}Order today's set meal</a>
                 <a class="btn btn--ghost" href="menu.html">See the menu</a>`
              : `<a class="btn" href="${wa("Hi Rowie's, what's on today?")}" target="_blank" rel="noopener">${WA_ICON}Ask what's on today</a>
                 <a class="btn btn--ghost" href="menu.html">See the menu</a>`}
          </div>
        </div>`;
    }
    host.innerHTML = html;
    if (isToday) requestAnimationFrame(() => host.firstElementChild?.classList.add("is-in"));
  }

  // set meals from content.json, in week order: [{ day: "friday", names: ["Lamb/Mutton Curry", "Bunny Chow"], dish: "Lamb/Mutton Curry or Bunny Chow" }, ...]
  function setMealDays(c) {
    const m = c?.setMeals || {};
    return ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
      .map((d) => ({ day: d, names: (Array.isArray(m[d]) ? m[d] : [m[d]]).filter(has).map((x) => x.trim()) }))
      .filter((x) => x.names.length)
      .map((x) => ({ ...x, dish: x.names.join(" or ") }));
  }

  /* ---------- what can be ordered today ----------
     Rowie cooks one curry a day: a dated special he posts, or the set meal on set-meal days.
     Only those dishes get an Add button; groups marked "anyDay" (roti) can be added on any open day. */
  let TODAY = { mode: "unknown", names: new Set(), label: "" };
  let ANYDAY = new Set();
  function todayMenu(c) {
    const now = nowInSA();
    const none = (mode, label = "") => ({ mode, names: new Set(), label });
    if (c?.hours && (closedOn(now.date, c.hours) || !parseRange(c.hours[now.day]))) return none("closed");
    if (c?.noCurryToday) return none("nocurry");
    const sp = c?.special;
    if (sp && sp.show !== false && has(sp.dish) && sp.date === now.date) {
      return sp.soldOut ? none("soldout", sp.dish.trim()) : { mode: "special", names: new Set([sp.dish.trim()]), label: sp.dish.trim() };
    }
    const set = setMealDays(c).find((x) => x.day === now.day);
    return set ? { mode: "set", names: new Set(set.names), label: set.dish } : none("unknown");
  }
  // what Rowie posted from his phone page (/today/) for today. Only rowies.co.za has /api; elsewhere this quietly does nothing.
  // returns Rowie's post (or null when nothing is posted), or undefined when it couldn't be reached
  async function fetchLiveToday() {
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2500); // a slow answer shouldn't hold up the menu
      const res = await fetch("/api/today", { cache: "no-store", signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok || !(res.headers.get("content-type") || "").includes("json")) return undefined;
      return await res.json();
    } catch (e) { return undefined; }
  }

  function applyLiveToday(c, live) {
    if (!c) return;
    const now = nowInSA();
    if (!live || live.date !== now.date) return;
    if (live.status === "none") {
      c.special = { show: false };
      c.setMeals = { ...(c.setMeals || {}), [now.day]: "" };
      c.noCurryToday = true;
      return;
    }
    const item = (c.menu || []).flatMap((g) => (g.items || []).map((i) => ({ ...i, note: g.note }))).find((i) => i.name === live.dish);
    c.special = { show: true, date: now.date, dish: live.dish, comesWith: item?.note || "", price: item?.price || "", soldOut: live.status === "soldout" };
  }

  function watchLiveToday(base, first, bk) {
    if (!base) return;
    const sigOf = (live) => `${nowInSA().date}|${JSON.stringify(live ?? null)}`; // a new day counts as a change too
    let lastSig = sigOf(first), lastCheck = Date.now(), busy = false;
    async function check() {
      if (document.hidden || busy) return;
      busy = true; lastCheck = Date.now();
      try {
        const live = await fetchLiveToday();
        if (live === undefined) return; // couldn't reach it: keep what's on screen
        const sig = sigOf(live);
        if (sig === lastSig) return;
        lastSig = sig;
        const c = JSON.parse(JSON.stringify(base));
        applyLiveToday(c, live);
        TODAY = todayMenu(c);
        renderSpecial(c);
        renderHero(c);
        renderSetMealNote(c);
        renderMenu(c, { signatureOnly: true });
        renderMenu(c, { signatureOnly: false });
        bk.prune();
        bk.sync();
      } finally { busy = false; }
    }
    setInterval(check, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastCheck > 5000) check(); });
  }

  const canOrder = (name, group) => TODAY.mode !== "closed" && (ANYDAY.has(group) || TODAY.names.has(name));

  // the line above the full menu that says what's cooking today
  function todayBanner() {
    const anyDay = ANYDAY.size ? ` ${[...ANYDAY].join(" and ")} can be added any day we're open.` : "";
    const ask = `<a href="${wa("Hi Rowie's, what's cooking today?")}" target="_blank" rel="noopener">Ask what's cooking</a>`;
    const text = {
      set: `Today's set meal: <strong>${esc(TODAY.label)}</strong>. Only today's curry can be ordered.${anyDay}`,
      special: `Cooking today: <strong>${esc(TODAY.label)}</strong>. Only today's curry can be ordered.${anyDay}`,
      soldout: `Today's <strong>${esc(TODAY.label)}</strong> has sold out.${anyDay}`,
      unknown: `Today's curry isn't posted yet. ${ask} on WhatsApp.${anyDay}`,
      nocurry: `No curry today.${anyDay}`,
      closed: `We're closed today, so ordering is off. Have a look, and order on the next day we're open.`,
    }[TODAY.mode];
    return `<p class="menu-today" data-mode="${TODAY.mode}">${text}</p>`;
  }

  // the menu page's "today's special" note lists the set meals too
  function renderSetMealNote(c) {
    const host = $("[data-set-meals]"); if (!host) return;
    const set = setMealDays(c);
    host.textContent = set.length
      ? `Most days the meal changes. Set meals: ${set.map((x) => `${DAY_LABEL[x.day]}, ${x.dish}`).join("; ")}.`
      : "";
  }

  function formatDate(iso) {
    const d = new Date(iso + "T12:00:00");
    return new Intl.DateTimeFormat("en-ZA", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }).format(d);
  }

  // an "Add to order" button for anything that can go in the basket
  const addBtn = (kind, name, size, price, group, label, cls = "add") =>
    `<button type="button" class="${cls}" data-add data-k="${kind}" data-n="${esc(name)}" data-s="${esc(size)}" data-p="${esc(price)}" data-g="${esc(group)}" aria-label="Add ${esc(name)}${size ? " " + esc(size) : ""} to your order">${label}<span class="add__qty" aria-hidden="true"></span></button>`;
  const PLUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  function dishRow(item, group = "", today = false) {
    if (!has(item.name)) return ""; // a dish with no name yet stays off the menu
    const name = has(item.name) ? esc(item.name) : ph(item.placeholder || "Dish name");
    const priceHtml = has(item.price)
      ? `<span class="dish__price">${esc(item.price)}</span>`
      : `<span class="dish__price dish__price--ask">Price on WhatsApp</span>`;
    const desc = has(item.description)
      ? esc(item.description)
      : (has(item.name) && item.placeholder ? ph(item.placeholder) : "");
    const sold = !!item.soldOut;
    const off = !sold && !canOrder(item.name, group);
    return `<li class="dish" data-soldout="${sold}" data-off="${off}"${today ? ' data-today="true"' : ""}>
      <span class="dish__name"><span>${name}</span>${sold ? '<span class="tag">Sold out</span>' : ""}</span>
      ${priceHtml}
      ${desc ? `<p class="dish__desc">${desc}</p>` : ""}
      ${off ? '<span class="dish__off">Not today</span>' : !sold ? addBtn("food", item.name, "", item.price || "", group, `${PLUS}Add`) : ""}
    </li>`;
  }

  const findDish = (c, name) => {
    for (const g of c?.menu || []) for (const i of g.items || []) if (i.name === name) return { item: i, group: g.group };
    return null;
  };

  // hero: on a day with one curry, the big button puts it in the basket and opens the order.
  // Several dishes (Friday) -> it points at the board. Nothing posted or closed -> the plain WhatsApp button.
  let HERO = null;
  function renderHero(c) {
    const btn = $("[data-hero-order]"), alt = $(".hero__num");
    if (!btn || !alt) return;
    HERO ??= { html: btn.innerHTML, href: btn.getAttribute("href"), alt: alt.innerHTML, altHref: alt.getAttribute("href") };
    ["data-add", "data-open", "data-k", "data-n", "data-s", "data-p", "data-g", "data-qty", "aria-label"].forEach((a) => btn.removeAttribute(a));
    const names = TODAY.mode === "closed" ? [] : [...TODAY.names];
    const f = names.length === 1 ? findDish(c, names[0]) : null;
    if (!names.length) {
      btn.innerHTML = HERO.html; btn.href = HERO.href; btn.target = "_blank"; btn.rel = "noopener";
      alt.innerHTML = HERO.alt; alt.href = HERO.altHref; alt.removeAttribute("target"); alt.removeAttribute("rel");
      return;
    }
    btn.removeAttribute("target"); btn.removeAttribute("rel");
    if (f) {
      Object.assign(btn.dataset, { add: "", open: "", k: "food", n: f.item.name, s: "", p: f.item.price || "", g: f.group });
      btn.href = "#";
      btn.setAttribute("role", "button");
      btn.innerHTML = `Order today’s ${esc(f.item.name)}<span class="add__qty" aria-hidden="true"></span>`;
    } else {
      btn.removeAttribute("role");
      btn.href = "#menu-h";
      btn.innerHTML = `Order today’s ${TODAY.mode === "set" ? "set meal" : "curry"}`;
    }
    alt.href = wa("Hi Rowie's, I have a question."); alt.target = "_blank"; alt.rel = "noopener";
    alt.innerHTML = "or <span>&nbsp;ask us on WhatsApp</span>";
  }

  function renderMenu(c, { signatureOnly }) {
    const host = $(signatureOnly ? "[data-menu-short]" : "[data-menu]");
    if (!host) return;
    if (!c?.menu?.length) {
      host.innerHTML = `<p class="notice">The menu isn't loading right now. Message us on WhatsApp and we'll tell you what's cooking.</p>`;
      return;
    }
    if (signatureOnly) {
      const lede = $("[data-board-lede]");
      if (lede && !lede.dataset.orig) lede.dataset.orig = lede.textContent;
      const names = TODAY.mode === "closed" ? [] : [...TODAY.names];
      if (names.length) {
        const tag = TODAY.mode === "set" ? "Today's set meal" : "Cooking today";
        const today = names.map((n) => {
          const f = findDish(c, n) || { item: { name: n, price: c.special?.price || "" }, group: "" };
          const comes = withSide(f.group, f.item.name) ? "with 2 roti or rice" : /biryani/i.test(f.group) ? "with raita" : "";
          return dishRow({ ...f.item, description: [tag, comes].filter(Boolean).join(" · ") }, f.group, true);
        });
        const extra = c.menu.filter((g) => ANYDAY.has(g.group)).flatMap((g) => (g.items || []).map((i) => dishRow(i, g.group)));
        host.innerHTML = `<ul class="menu-list">${today.join("")}${extra.join("")}</ul>`;
        if (lede) lede.textContent = "What you can order today. The full menu has the rest.";
        return;
      }
      if (lede) lede.textContent = lede.dataset.orig;
      const items = c.menu.flatMap((g) => g.items.filter((i) => i.signature && has(i.name)).map((i) => [i, g.group]));
      host.innerHTML = `<ul class="menu-list">${items.map(([i, g]) => dishRow(i, g)).join("")}</ul>`;
      return;
    }
    host.innerHTML = todayBanner() + c.menu.map((g) => `
      <div class="menu-group">
        <h3>${has(g.group) ? esc(g.group) : ph("Group name")}</h3>
        ${has(g.note) ? `<p class="menu-group__note">${esc(g.note)}</p>` : ""}
        <ul class="menu-list">${(g.items || []).map((i) => dishRow(i, g.group)).join("")}</ul>
      </div>`).join("");
  }

  // Spices are a price list: one packet card per group, one row per spice.
  // A group lays out by its sizes: one size for all -> size in the subtitle, price only;
  // many items in several sizes -> a size-column table like Rowie's sheet; otherwise size beside the price.
  const grams = (s) => parseFloat(s) * (/kg/i.test(s) ? 1000 : 1) || 0;
  const NO_PRICE = `<span class="pl__ask">Price on WhatsApp</span>`;

  function spiceLayout(g) {
    const sizes = [...new Set(g.items.flatMap((i) => Object.keys(i.prices || {})))].sort((a, b) => grams(a) - grams(b));
    const multi = g.items.filter((i) => Object.keys(i.prices || {}).length > 1).length;
    if (sizes.length === 1) return { mode: "single", sizes };
    if (sizes.length <= 4 && multi / g.items.length >= 0.25) return { mode: "table", sizes };
    return { mode: "inline", sizes };
  }

  function spiceRow(s, { mode, sizes }, group) {
    const sold = !!s.soldOut;
    const p = s.prices || {};
    const own = Object.entries(p);
    let prices;
    if (!own.length) {
      prices = NO_PRICE;
    } else if (mode === "table") {
      prices = sizes.map((z) => has(p[z])
        ? (sold ? `<span class="pl__cell"><small class="pl__z">${esc(z)} </small>${esc(p[z])}</span>`
          : addBtn("spice", s.name, z, p[z], group, `<small class="pl__z">${esc(z)} </small>${esc(p[z])}`, "pl__cell pl__buy"))
        : `<span class="pl__cell pl__cell--none" aria-hidden="true">–</span>`).join("");
    } else if (mode === "single") {
      prices = own.map(([size, price]) => sold ? `<span class="pl__size">${esc(price)}</span>` : addBtn("spice", s.name, size, price, group, esc(price), "pl__size pl__buy")).join("");
    } else {
      prices = own.map(([size, price]) => { const inner = `<small>${esc(size)}</small> ${esc(price)}`; return sold ? `<span class="pl__size">${inner}</span>` : addBtn("spice", s.name, size, price, group, inner, "pl__size pl__buy"); }).join("");
    }
    const name = `<span class="pl__name">${esc(s.name)}${sold ? '<span class="sr-only"> (sold out)</span>' : ""}</span>`;
    return `<li class="pl__row" data-soldout="${sold}">${name}<span class="pl__prices">${prices}</span>${sold ? '<span class="tag">Sold out</span>' : ""}</li>`;
  }

  const spiceId = (g) => "sp-" + g.group.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function spiceCard(g) {
    const lay = spiceLayout(g);
    const wide = g.items.length > 24;
    const sub = [has(g.note) ? esc(g.note) : "", lay.mode === "single" ? `${esc(lay.sizes[0])} packs` : ""].filter(Boolean).join(" · ");
    const head = lay.mode === "table"
      ? `<li class="pl__row pl__head" aria-hidden="true"><span>Pack size</span><span class="pl__prices">${lay.sizes.map((z) => `<span class="pl__cell">${esc(z)}</span>`).join("")}</span></li>`
      : "";
    return `
      <section id="${spiceId(g)}" class="jar pl__group pl--${lay.mode}${wide ? " pl__group--wide" : ""}" aria-label="${esc(g.group)}" style="--cols:${lay.sizes.length}">
        <h3 class="jar__name">${esc(g.group)}</h3>
        ${sub ? `<p class="jar__desc">${sub}</p>` : ""}
        <ul class="pl__list">${head}${g.items.map((s) => spiceRow(s, lay, g.group)).join("")}</ul>
      </section>`;
  }

  // two stacks balanced by row count: each group goes to the shorter stack
  function stacks(groups) {
    const out = [[], []], len = [0, 0];
    groups.forEach((g) => { const i = len[0] <= len[1] ? 0 : 1; out[i].push(g); len[i] += g.items.length + 3; });
    return out.filter((st) => st.length);
  }

  function renderSpices(c) {
    const host = $("[data-spices]");
    if (!host) return;
    const groups = (c?.spices || []).filter((g) => g.items?.length);
    if (!groups.length) {
      host.innerHTML = `<p class="notice">The shelf list isn't up yet. Message us on WhatsApp to ask what's in stock.</p>`;
      return;
    }
    // short groups flow into balanced columns; long groups get a full-width card underneath
    const small = groups.filter((g) => g.items.length <= 24), big = groups.filter((g) => g.items.length > 24);
    host.innerHTML = `
      <div class="spice-search" role="search">
        <label class="sr-only" for="spice-q">Search the spices</label>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m15.5 15.5 5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        <input id="spice-q" type="search" placeholder="Search spices, like garam masala" autocomplete="off" spellcheck="false" enterkeyhint="search">
      </div>
      <nav class="spice-jump" aria-label="Jump to a section">${groups.map((g) => `<a href="#${spiceId(g)}">${esc(g.short || g.group)}</a>`).join("")}</nav>
      <p class="spice-search__none" hidden></p>
      <p class="sr-only" role="status" data-spice-count></p>
      <div class="pl">
        ${small.length ? `<div class="pl__top">${stacks(small).map((st) => `<div class="pl__stack">${st.map(spiceCard).join("")}</div>`).join("")}</div>` : ""}
        ${big.map(spiceCard).join("")}
      </div>`;
    spiceSearch(host);
  }

  // filter the shelf as you type: hides rows that don't match, then any card left empty
  function spiceSearch(host) {
    const input = $("#spice-q", host), none = $(".spice-search__none", host), count = $("[data-spice-count]", host), jump = $(".spice-jump", host);
    const norm = (s) => s.toLowerCase().replace(/chilly/g, "chilli").replace(/[^a-z0-9]+/g, " ").trim();
    const rows = $$(".pl__row:not(.pl__head)", host).map((r) => [r, norm(r.querySelector(".pl__name").textContent + (r.closest(".pl__group--wide") ? "" : " " + r.closest(".pl__group").getAttribute("aria-label")))]);
    let t;
    input.addEventListener("input", () => {
      const words = norm(input.value).split(" ").filter(Boolean);
      let shown = 0;
      if (jump) jump.hidden = words.length > 0; // the links would point at hidden sections
      rows.forEach(([r, text]) => { const hit = words.every((w) => text.includes(w)); r.hidden = !hit; if (hit) shown++; });
      $$(".pl__group", host).forEach((g) => { g.hidden = !$(".pl__row:not(.pl__head):not([hidden])", g); });
      $$(".pl__stack, .pl__top", host).forEach((s) => { s.hidden = !$(".pl__group:not([hidden])", s); });
      const q = input.value.trim();
      none.hidden = shown > 0;
      if (!shown) none.innerHTML = `Nothing on the list matches “${esc(q)}”. Stock changes, so <a href="${wa(`Hi Rowie's, do you have ${q}?`)}" target="_blank" rel="noopener">ask Rowie on WhatsApp</a>.`;
      clearTimeout(t);
      t = setTimeout(() => { count.textContent = words.length ? `${shown} spice${shown === 1 ? "" : "s"} found` : ""; }, 400);
    });
  }

  function renderLogo(c) {
    if (!c || !has(c.logo)) return;
    $$("[data-brand]").forEach((a) => {
      a.innerHTML = `<img src="${esc(c.logo)}" alt="Rowie's Indian Eatarii &amp; Spices" width="104" height="52">`;
    });
  }

  function injectJsonLd(c) {
    const data = {
      "@context": "https://schema.org",
      "@type": ["Restaurant", "LocalBusiness"],
      name: "Rowie's Indian Eatarii & Spices",
      telephone: "+27827251918",
      servesCuisine: ["Indian"],
      address: { "@type": "PostalAddress", streetAddress: "6 Cecil Road", addressLocality: "Plumstead", addressRegion: "Western Cape", postalCode: "7800", addressCountry: "ZA" },
    };
    if (c?.hours && c.hours.confirmed) {
      data.openingHoursSpecification = Object.keys(JSONLD_DAY).map((d) => {
        const r = parseRange(c.hours[d]);
        return r ? { "@type": "OpeningHoursSpecification", dayOfWeek: JSONLD_DAY[d], opens: r.open, closes: r.close } : null;
      }).filter(Boolean);
    }
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  /* ---------- order basket: pick food and spices, then send it all as one WhatsApp message ----------
     No checkout and no payment here: the basket only writes the message. Rowie confirms on WhatsApp. */
  const BASKET_KEY = "rowies-order-v1";
  const money = (txt) => { const n = parseFloat(String(txt || "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : null; };
  const rand = (n) => "R" + (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const MINUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const isCurry = (g) => /curr/i.test(g || "");
  const withSide = (g, n) => isCurry(g) && !/bunny/i.test(n || ""); // bunny chow comes in bread, so no rice or roti

  function basket(c) {
    const ROTI = (c?.menu || []).filter((g) => g.anyDay).flatMap((g) => (g.items || []).filter((i) => has(i.name)).map((i) => ({ ...i, g: g.group })))[0];
    let items = [];
    try { items = JSON.parse(localStorage.getItem(BASKET_KEY)) || []; } catch (e) { items = []; }
    if (!Array.isArray(items)) items = [];
    const form = { how: "collect", address: "", time: "", name: "", note: "" };
    const save = () => { try { localStorage.setItem(BASKET_KEY, JSON.stringify(items)); } catch (e) { /* private mode: basket lives for this page only */ } };
    const keyOf = (i) => `${i.k}|${i.n}|${i.s}`;
    const count = () => items.reduce((a, i) => a + i.q, 0);
    const total = () => items.reduce((a, i) => a + (money(i.p) ?? 0) * i.q, 0);
    const unpriced = () => items.some((i) => money(i.p) === null);

    // ---- the bar and the docket sheet, added once per page ----
    document.body.insertAdjacentHTML("beforeend", `
      <div class="basket" data-show="false">
        <button type="button" class="basket__open" data-basket-open aria-haspopup="dialog" aria-label="Your order">
          <span class="basket__total" data-basket-total aria-hidden="true"></span>
          <span class="basket__circle" aria-hidden="true">
            <svg class="basket__icon" viewBox="0 0 48 48">
              <path d="M14 21c0-8 4.5-13 10-13s10 5 10 13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
              <path d="M8 24h32l-3.4 15.2A3 3 0 0 1 33.7 42H14.3a3 3 0 0 1-2.9-2.8Z" fill="currentColor"/>
              <rect x="5" y="19" width="38" height="6.5" rx="3.25" fill="currentColor"/>
              <path d="M10.5 30.5h27M12 36h24M18 26.5l1.2 13M24 26.5v13M30 26.5l-1.2 13" fill="none" stroke="#EBA51C" stroke-width="2" stroke-linecap="round" opacity=".85"/>
            </svg>
            <span class="basket__count" data-basket-count>0</span>
          </span>
        </button>
      </div>
      <dialog class="sheet" aria-labelledby="sheet-h">
        <div class="docket sheet__docket">
          <div class="docket__top"><span>Rowie's · order</span><button type="button" class="sheet__close" data-basket-close aria-label="Close your order">Close</button></div>
          <h2 class="sheet__h" id="sheet-h">Your order</h2>
          <div data-basket-body></div>
        </div>
      </dialog>
      <p class="sr-only" role="status" data-basket-live></p>
      <p class="toast" data-basket-toast aria-hidden="true" hidden></p>`);
    const bar = $(".basket"), sheet = $(".sheet"), body = $("[data-basket-body]"), live = $("[data-basket-live]");
    const toast = $("[data-basket-toast]");
    let toastTimer;
    // say it to screen readers and show it briefly on screen
    function announce(text) {
      live.textContent = text;
      toast.textContent = text; toast.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
    }
    // food that isn't on today's menu (another day's basket, or Rowie changed the curry) comes out
    function prune() {
      const before = items.length;
      items = items.filter((i) => i.k !== "food" || canOrder(i.n, i.g));
      const dropped = before - items.length;
      if (!dropped) return;
      save();
      announce(`${dropped} dish${dropped === 1 ? " isn't" : "es aren't"} on today's menu any more, so we took ${dropped === 1 ? "it" : "them"} out of your order.`);
      if (sheet.open) renderBody();
    }

    function message() {
      const line = (i) => {
        const each = money(i.p);
        const side = withSide(i.g, i.n) ? `, with ${i.side === "roti" ? "2 roti" : "basmati rice"}` : "";
        return `${i.q} × ${i.n}${i.s ? ` (${i.s})` : ""}${side}${each !== null ? ` · ${rand(each * i.q)}` : ""}`;
      };
      const food = items.filter((i) => i.k === "food"), spice = items.filter((i) => i.k === "spice");
      const how = { collect: "I'll collect it at the shop", uber: "An Uber will collect it", deliver: `Please deliver to: ${form.address.trim() || "(address to follow)"}` }[form.how];
      return [
        "Hi Rowie's, I'd like to order:",
        food.length ? `\nFood\n${food.map(line).join("\n")}` : "",
        spice.length ? `\nSpices\n${spice.map(line).join("\n")}` : "",
        `\nTotal: ${rand(total())}${unpriced() ? " plus items still to price" : ""}`,
        how,
        form.time ? `Time: around ${form.time}` : "",
        form.name.trim() ? `Name: ${form.name.trim()}` : "",
        form.note.trim() ? `Note: ${form.note.trim()}` : "",
      ].filter(Boolean).join("\n");
    }

    // a curry in the order and no roti yet: offer the pack once, right under the food
    function upsell() {
      if (!ROTI || TODAY.mode === "closed" || items.some((i) => i.n === ROTI.name) || !items.some((i) => i.k === "food" && withSide(i.g, i.n))) return "";
      const what = ROTI.name.replace(/^roti \(pack of (\d+)\)$/i, "roti pack ($1)");
      return `<div class="upsell">
          <p class="upsell__q"><strong>Add a ${esc(what)}?</strong><span>${ROTI.price ? esc(ROTI.price) + " · " : ""}goes with your curry</span></p>
          ${addBtn("food", ROTI.name, "", ROTI.price || "", ROTI.g, `${PLUS}Add`, "add upsell__add")}
        </div>`;
    }

    function renderBody() {
      if (!items.length) {
        body.innerHTML = `<p class="sheet__empty">Nothing in your order yet. Add dishes from the <a href="menu.html">menu</a> or spices from the <a href="spices.html">spice shelf</a>.</p>`;
        return;
      }
      const row = (i, ix) => `
        <li class="ol__row">
          <div class="ol__what">
            <span class="ol__name">${esc(i.n)}${i.s ? ` <small>${esc(i.s)}</small>` : ""}</span>
            ${withSide(i.g, i.n) ? `<label class="ol__side"><span class="sr-only">Served with</span><select data-side="${ix}">
              <option value="rice"${i.side !== "roti" ? " selected" : ""}>with basmati rice</option>
              <option value="roti"${i.side === "roti" ? " selected" : ""}>with 2 roti</option></select></label>` : ""}
          </div>
          <div class="ol__step" role="group" aria-label="How many ${esc(i.n)}">
            <button type="button" data-dec="${ix}" aria-label="One less ${esc(i.n)}">${MINUS}</button>
            <output aria-live="polite">${i.q}</output>
            <button type="button" data-inc="${ix}" aria-label="One more ${esc(i.n)}">${PLUS}</button>
          </div>
          <span class="ol__price">${money(i.p) !== null ? rand(money(i.p) * i.q) : "Ask"}</span>
        </li>`;
      const group = (k, title) => {
        const list = items.map((i, ix) => [i, ix]).filter(([i]) => i.k === k);
        return list.length ? `<h3 class="ol__h">${title}</h3><ul class="ol">${list.map(([i, ix]) => row(i, ix)).join("")}</ul>` : "";
      };
      body.innerHTML = `
        ${group("food", "Food")}${upsell()}${group("spice", "Spices")}
        <p class="ol__total"><span>Total</span><span data-sheet-total>${rand(total())}</span></p>
        ${unpriced() ? `<p class="sheet__fine">Some items have no price on the site yet. Rowie will tell you on WhatsApp.</p>` : ""}
        <fieldset class="sheet__how">
          <legend>How will you get it?</legend>
          <label><input type="radio" name="how" value="collect"${form.how === "collect" ? " checked" : ""}> I'll collect it at the shop</label>
          <label><input type="radio" name="how" value="uber"${form.how === "uber" ? " checked" : ""}> An Uber will collect it</label>
          <label><input type="radio" name="how" value="deliver"${form.how === "deliver" ? " checked" : ""}> Deliver it (Plumstead and nearby)</label>
        </fieldset>
        <label class="sheet__field" data-address${form.how === "deliver" ? "" : " hidden"}><span>Delivery address</span><textarea name="address" rows="2" autocomplete="street-address">${esc(form.address)}</textarea></label>
        <div class="sheet__pair">
          <label class="sheet__field"><span>Your name</span><input name="name" autocomplete="given-name" required aria-describedby="name-err" value="${esc(form.name)}"><span class="sheet__err" id="name-err" hidden>Add your name so Rowie knows whose order it is.</span></label>
          <label class="sheet__field"><span>Time <i>optional</i></span><input name="time" type="time" value="${esc(form.time)}"></label>
        </div>
        <label class="sheet__field"><span>Note <i>optional</i></span><textarea name="note" rows="2">${esc(form.note)}</textarea></label>
        <div class="sheet__actions" data-basket-actions></div>`;
      renderActions();
    }

    // "are you sure" steps: sending and clearing both ask once, inside the docket
    let confirm = null; // null | "send" | "clear" | "sent"
    function renderActions() {
      const host = $("[data-basket-actions]"); if (!host) return;
      const how = { collect: "collecting at the shop", uber: "an Uber collects", deliver: "delivery" }[form.how];
      const n = count();
      if (confirm === "send") {
        host.innerHTML = `
          <div class="confirm" role="group" aria-labelledby="confirm-q">
            <p class="confirm__q" id="confirm-q">Send this order to Rowie's?</p>
            <p class="confirm__sum">${n} item${n === 1 ? "" : "s"} · ${rand(total())}${unpriced() ? " plus items to price" : ""} · ${how} · for ${esc(form.name.trim())}</p>
            <div class="confirm__acts">
              <a class="btn btn--order" data-basket-go href="${esc(wa(message()))}" target="_blank" rel="noopener">${WA_ICON}Yes, send it</a>
              <button type="button" class="btn btn--ghost" data-basket-back>Go back</button>
            </div>
          </div>`;
        $("[data-basket-go]", host).focus();
      } else if (confirm === "clear") {
        host.innerHTML = `
          <div class="confirm confirm--warn" role="group" aria-labelledby="confirm-q">
            <p class="confirm__q" id="confirm-q">Clear your whole order?</p>
            <p class="confirm__sum">This takes all ${n} item${n === 1 ? "" : "s"} out of your order.</p>
            <div class="confirm__acts">
              <button type="button" class="btn" data-basket-clear-yes>Yes, clear it</button>
              <button type="button" class="btn btn--ghost" data-basket-back>Keep my order</button>
            </div>
          </div>`;
        $("[data-basket-back]", host).focus();
      } else if (confirm === "sent") {
        host.innerHTML = `
          <div class="confirm" role="status">
            <p class="confirm__q">WhatsApp is opening with your order.</p>
            <p class="confirm__sum">Press send there, and Rowie will reply to confirm. Once it's sent, you can clear this order.</p>
            <div class="confirm__acts">
              <button type="button" class="btn" data-basket-clear-yes>Clear this order</button>
              <button type="button" class="btn btn--ghost" data-basket-back>Keep it</button>
            </div>
          </div>`;
      } else {
        host.innerHTML = `
          <a class="btn btn--order sheet__send" data-basket-send href="#" role="button">${WA_ICON}Send order on WhatsApp</a>
          <p class="sheet__fine"><strong>Pay cash, card or EFT.</strong> Nothing is paid here: this opens WhatsApp with your order typed out, and Rowie confirms the total. Meals are ready from 12:30.</p>
          <button type="button" class="sheet__clear" data-basket-clear>Clear order</button>`;
        syncSend();
      }
      // bring the whole question into view on short phone screens
      if (confirm) host.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    // the name is required: without it the send button stays dimmed and a tap explains why
    const syncSend = () => {
      const a = $("[data-basket-send]"); if (!a) return;
      const ok = !!form.name.trim();
      a.setAttribute("aria-disabled", String(!ok));
      if (ok) { $("#name-err").hidden = true; $("input[name=name]", body).removeAttribute("aria-invalid"); }
    };

    function sync() {
      const n = count();
      bar.dataset.show = String(n > 0);
      bar.inert = n === 0;
      document.body.dataset.basket = n > 0 ? "full" : "empty";
      const totalText = rand(total()) + (unpriced() ? "+" : "");
      $("[data-basket-count]").textContent = n;
      $("[data-basket-total]").textContent = totalText;
      $("[data-basket-open]").setAttribute("aria-label", n ? `Your order: ${n} item${n === 1 ? "" : "s"}, ${totalText}` : "Your order");
      $$("[data-add]").forEach((b) => {
        const q = items.filter((i) => i.k === b.dataset.k && i.n === b.dataset.n && i.s === b.dataset.s).reduce((a, i) => a + i.q, 0);
        b.dataset.qty = q;
        $(".add__qty", b).textContent = q ? `×${q}` : "";
      });
    }

    function add(b, quiet) {
      const it = { k: b.dataset.k, n: b.dataset.n, s: b.dataset.s, p: b.dataset.p, g: b.dataset.g, q: 1 };
      const found = items.find((i) => keyOf(i) === keyOf(it));
      if (found) found.q += 1; else items.push(it);
      save(); sync();
      live.textContent = `Added ${it.n}${it.s ? " " + it.s : ""}. ${count()} in your order.`;
      if (!quiet) fly(b);
    }

    // the added item flies from its button into the basket, then the basket gives a little wobble
    const REDUCE = matchMedia("(prefers-reduced-motion: reduce)");
    const land = () => { bar.classList.remove("is-landed"); void bar.offsetWidth; bar.classList.add("is-landed"); };
    function fly(from) {
      if (REDUCE.matches || !from.getClientRects().length || !bar.animate) { land(); return; }
      const a = from.getBoundingClientRect(), t = bar.getBoundingClientRect(); // the basket's box never moves, only its button slides
      const sx = a.left + a.width / 2, sy = a.top + a.height / 2;
      const dx = t.right - 32 - sx, dy = t.bottom - 32 - sy; // centre of the round basket
      const across = document.createElement("span"), token = document.createElement("span");
      across.className = "fly";
      token.className = "fly__token" + (from.dataset.k === "spice" ? " fly__token--spice" : "");
      across.style.left = `${sx}px`; across.style.top = `${sy}px`;
      across.appendChild(token); document.body.appendChild(across);
      const ms = 560;
      // sideways at an even pace, up then down like a toss, so it travels in an arc
      across.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: "linear", fill: "forwards" });
      const drop = token.animate([
        { transform: "translateY(0) scale(1)", easing: "cubic-bezier(.2,.7,.4,1)" },
        { transform: `translateY(${Math.min(0, dy) - 70}px) scale(1.05)`, offset: 0.35, easing: "cubic-bezier(.6,0,.9,.6)" },
        { transform: `translateY(${dy}px) scale(.45)`, opacity: 0.85 },
      ], { duration: ms, fill: "forwards" });
      drop.onfinish = () => { across.remove(); land(); };
    }

    function change(ix, d) {
      const i = items[ix]; if (!i) return;
      i.q += d;
      if (i.q <= 0) items.splice(ix, 1);
      confirm = null;
      save(); sync(); renderBody();
    }

    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-add],[data-basket-open],[data-basket-close],[data-inc],[data-dec],[data-basket-clear],[data-basket-send],[data-basket-go],[data-basket-back],[data-basket-clear-yes]");
      if (!t) {
        if (e.target === sheet) sheet.close();   // a tap on the backdrop closes
        return;
      }
      if (t.matches("[data-basket-send]")) {
        e.preventDefault();   // the send button only asks; "Yes, send it" opens WhatsApp
        if (form.name.trim()) { confirm = "send"; renderActions(); }
        else {
          const nameInput = $("input[name=name]", body);
          $("#name-err").hidden = false;
          nameInput.setAttribute("aria-invalid", "true");
          nameInput.focus();
          nameInput.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
        return;
      }
      if (t.matches("[data-add]")) {
        e.preventDefault();
        const open = t.hasAttribute("data-open");
        const there = items.some((i) => i.k === t.dataset.k && i.n === t.dataset.n && i.s === t.dataset.s);
        if (!(open && there)) add(t, open || sheet.open);
        if (open) { confirm = null; renderBody(); sheet.showModal(); }
        else if (sheet.open) renderBody();
      }
      else if (t.matches("[data-basket-open]")) { confirm = null; renderBody(); sheet.showModal(); }
      else if (t.matches("[data-basket-go]")) { confirm = "sent"; setTimeout(renderActions, 0); }   // let the link open WhatsApp first
      else if (t.matches("[data-basket-back]")) { confirm = null; renderActions(); $("[data-basket-send]")?.focus(); }
      else if (t.matches("[data-basket-clear-yes]")) { confirm = null; items = []; save(); sync(); renderBody(); }
      else if (t.matches("[data-basket-close]")) sheet.close();
      else if (t.matches("[data-inc]")) change(+t.dataset.inc, 1);
      else if (t.matches("[data-dec]")) change(+t.dataset.dec, -1);
      else if (t.matches("[data-basket-clear]")) { confirm = "clear"; renderActions(); }
    });
    body.addEventListener("input", (e) => {
      const el = e.target;
      if (el.matches("[data-side]")) { items[+el.dataset.side].side = el.value; save(); }
      else if (el.name && el.name in form) form[el.name] = el.value;
      if (el.name === "how") $("[data-address]").hidden = el.value !== "deliver";
      if (confirm === "send" || confirm === "sent") { confirm = null; renderActions(); } else syncSend();
    });
    // another tab changed the basket
    addEventListener("storage", (e) => { if (e.key === BASKET_KEY) { try { items = JSON.parse(e.newValue) || []; } catch (x) { items = []; } sync(); if (sheet.open) renderBody(); } });

    prune();
    return { sync, prune };
  }

  /* ---------- sticky order bar: shows once the main button scrolls away, hides over the footer ---------- */
  function orderBar() {
    const bar = $(".orderbar");
    const hero = $("[data-hero-order]");
    const foot = $(".foot");
    if (!bar) return;
    let heroVisible = !!hero, footVisible = false;
    const update = () => { const show = !heroVisible && !footVisible; bar.dataset.show = String(show); bar.inert = !show; };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.target === hero) heroVisible = e.isIntersecting;
        if (e.target === foot) footVisible = e.isIntersecting;
      });
      update();
    }, { rootMargin: "0px 0px -40px 0px" });
    if (hero) io.observe(hero);
    if (foot) io.observe(foot);
    update();
  }

  /* ---------- hanging chillies: they sway, you can pull one down, and a different one drops in ----------
     Track phase: the chilli follows the pointer 1:1 (rubber-band resistance on the string).
     Release: a spring seeded with the release velocity. Pull far or fast enough and it snaps off. */
  const CHILLI_KINDS = [
    { color: "#8E1A14", vars: { "--stem": "#4A6629" }, scale: 1 },     // red
    { color: "#4F7A26", vars: { "--stem": "#2F4A16" }, scale: .92 },   // green
    { color: "#EBA51C", vars: { "--stem": "#4A6629" }, scale: .8 },    // yellow
    { color: "#4A0E0B", vars: { "--stem": "#3A2416" }, scale: .86 },   // dried
    { color: "#D2561E", vars: { "--stem": "#4A6629" }, scale: .72 },   // orange
    { color: "#C1201A", vars: { "--stem": "#4A6629" }, scale: .55 },   // little bird's-eye
  ];
  // spice packets: every pouch is the same shop red; only the spice in the window changes
  const PACKET_KINDS = [
    { vars: { "--sp": "#E8A317" }, scale: 1 },  // turmeric
    { vars: { "--sp": "#7A1410" }, scale: 1 },  // chilli powder
    { vars: { "--sp": "#9A7440" }, scale: 1 },  // cumin
    { vars: { "--sp": "#5A3A22" }, scale: 1 },  // garam masala
    { vars: { "--sp": "#7E8C3A" }, scale: 1 },  // coriander
    { vars: { "--sp": "#C9A24A" }, scale: 1 },  // fenugreek
  ];

  function hangers(root, KINDS, startKind) {
    if (!root) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let kindCursor = 0;
    const SNAP_AT = 115;
    const rubber = (d) => (d <= 0 ? d * 0.18 : 200 * (1 - Math.exp(-d / 200)));
    // inverse of rubber(): where the "finger" would be for a given pull, so a grab starts exactly where the chilli is
    const unrubber = (p) => (p <= 0 ? p / 0.18 : -200 * Math.log(1 - Math.min(p, 199.5) / 200));

    const chillies = $$(".hc", root).map((el, i) => {
      const s = {
        el, rot: $(".hc__rot", el), str: $(".hc__string", el), body: $(".hc__body", el),
        len: parseFloat(getComputedStyle(el).getPropertyValue("--len")) || 90,
        a: 0, va: 0,                    // extra swing from a pull (deg); the idle sway is CSS
        p: 0, vp: 0,                    // pull on the string (px)
        fy: 0, fv: 0, spin: 0, fade: 1, // the falling chilli
        state: "hang",                  // hang | drag | fall | drop
        phase: i * 1.7, kind: startKind(i), scale: 1,
        drag: null, tapPull: false,
      };
      kindCursor = Math.max(kindCursor, s.kind);
      paint(s);
      return s;
    });

    function paint(s) {
      const k = KINDS[s.kind % KINDS.length];
      if (k.color) s.body.style.color = k.color;
      for (const [name, value] of Object.entries(k.vars || {})) s.body.style.setProperty(name, value);
      s.scale = k.scale;
    }

    function render(s) {
      s.rot.style.transform = "rotate(" + s.a.toFixed(2) + "deg)";
      const strLen = Math.max(0, s.len + s.p);
      s.str.style.transform = "scaleY(" + (strLen / s.len).toFixed(4) + ")";
      const y = s.state === "fall" ? s.fy : s.p;
      s.body.style.transform = "translateY(" + y.toFixed(1) + "px) rotate(" + s.spin.toFixed(1) + "deg) scale(" + s.scale + ")";
      s.body.style.opacity = s.fade.toFixed(3);
    }

    function snap(s) {
      s.state = "fall";
      s.fy = s.p; s.fv = Math.max(200, s.vp * 0.6); s.spin = 0;  // the chilli leaves the string where it is
      s.drag = null; s.tapPull = false;
    }
    function dropNew(s) {
      // next kind not already hanging (and never the one that just fell)
      for (let tries = 0; tries < KINDS.length; tries++) {
        kindCursor = (kindCursor + 1) % KINDS.length;
        if (kindCursor !== s.kind && !chillies.some((o) => o !== s && o.kind === kindCursor)) break;
      }
      s.kind = kindCursor; paint(s);
      s.state = "drop"; s.fy = 0; s.fv = 0; s.spin = 0; s.fade = 1;
      s.p = -(s.len + 40); s.vp = 0; s.va += (Math.random() - 0.5) * 30;
    }
    // a tap, or Enter, gives the chilli a firm tug and it snaps off
    function tug(s) {
      if (s.state === "fall") return;
      if (reduce.matches) { s.vp = 0; snap(s); wake(); return; }  // no tug animation: just swap
      s.state = "hang"; s.vp = 1600; s.tapPull = true;
      wake();
    }

    chillies.forEach((s) => {
      s.body.addEventListener("pointerdown", (e) => {
        if (s.drag || s.state === "fall") return;   // one finger at a time
        if (s.state === "drop" && s.p < -20) return; // still on its way down: let it land
        s.body.setPointerCapture(e.pointerId);
        s.state = "drag"; s.tapPull = false;
        const raw0 = unrubber(s.p) + 6;              // the string gives a little the moment you grab it
        s.p = rubber(raw0);
        s.drag = { x0: e.clientX, y0: e.clientY, raw0, a0: s.a, moved: 0, samples: [{ t: e.timeStamp, p: s.p, a: s.a }] };
        render(s);
        wake();
      });
      s.body.addEventListener("pointermove", (e) => {
        const d = s.drag;
        if (!d || s.state !== "drag") return;
        const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
        d.moved = Math.max(d.moved, Math.hypot(dx, dy));
        s.p = rubber(d.raw0 + dy);
        // rotating clockwise swings the bottom left, so a drag to the right is a negative angle
        s.a = Math.max(-35, Math.min(35, d.a0 - Math.atan2(dx, s.len + 160 + s.p) * 57.3));
        d.samples.push({ t: e.timeStamp, p: s.p, a: s.a });
        if (d.samples.length > 6) d.samples.shift();
        render(s);
      });
      const release = (e) => {
        const d = s.drag;
        if (!d || s.state !== "drag") return;
        s.drag = null;
        const first = d.samples[0], last = d.samples[d.samples.length - 1];
        const dt = Math.max(16, last.t - first.t) / 1000;
        s.vp = (last.p - first.p) / dt;                    // leave the finger at the speed it was moving
        s.va = Math.max(-200, Math.min(200, (last.a - first.a) / dt * 0.6));
        if (d.moved < 6 && e.type !== "pointercancel") { tug(s); return; }
        if (s.p > SNAP_AT || (s.vp > 600 && s.p > 30)) snap(s); else s.state = "hang";
        wake();
      };
      s.body.addEventListener("pointerup", release);
      s.body.addEventListener("pointercancel", release);
      s.body.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tug(s); }
      });
    });

    // physics loop: runs only while the sign is on screen and the tab is visible
    let raf = 0, last = 0, visible = true;
    function step(t) {
      raf = 0;
      // fixed small sub-steps keep the springs stable and on time, even on a slow phone
      const total = Math.min(0.1, last ? (t - last) / 1000 : 0.016);
      last = t;
      const n = Math.max(1, Math.ceil(total / 0.008));
      const dt = total / n;
      const still = reduce.matches;
      let busy = false;
      for (const s of chillies) {
        if (s.state === "drag") { busy = true; continue; }
        for (let k = 0; k < n; k++) busy = integrate(s, dt, t / 1000 - (n - 1 - k) * dt, still) || busy;
        render(s);
      }
      if (visible && busy) raf = requestAnimationFrame(step);  // sleeps when nothing is moving
      else last = 0;
    }
    function integrate(s, dt, sec, still) {
      let busy = false;
      {
        if (s.state === "drag") return true;
        // swing left over from a pull: a soft pendulum back to rest (the idle sway itself is CSS)
        s.va += (-28 * s.a - (still ? 12 : 2.2) * s.va) * dt;
        s.a += s.va * dt;
        if (Math.abs(s.a) > 0.02 || Math.abs(s.va) > 0.05) busy = true;
        else { s.a = 0; s.va = 0; }

        if (s.state === "fall") {
          if (still) s.fade = Math.max(0, s.fade - dt * 7);
          else {
            s.fv += 2600 * dt; s.fy += s.fv * dt;
            s.spin += (s.a >= 0 ? 1 : -1) * 260 * dt;
            s.fade = Math.max(0, 1 - Math.max(0, s.fy) / 480);
          }
          // the empty string springs back up
          s.vp += (-420 * (s.p + s.len) - 30 * s.vp) * dt; s.p += s.vp * dt;
          if (s.fade <= 0) dropNew(s);
          busy = true;
        } else {
          // the string springs back to rest: bouncy after a pull, no bounce for reduced motion
          const damp = still ? 32 : s.state === "drop" ? 13 : 16;
          s.vp += (-260 * s.p - damp * s.vp) * dt;
          s.p += s.vp * dt;
          if (still && s.state === "drop") { s.p = 0; s.vp = 0; }
          if (s.tapPull && s.p > 40) snap(s);
          else if (Math.abs(s.p) < 0.3 && Math.abs(s.vp) < 2) { s.p = 0; s.vp = 0; s.state = "hang"; s.tapPull = false; }
          if (s.state !== "hang" || s.p) busy = true;
        }
      }
      return busy;
    }
    function wake() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(step); } }

    new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; if (visible) wake(); })
      .observe(root.closest("section, header") || root);
    document.addEventListener("visibilitychange", () => { visible = !document.hidden; if (visible) wake(); });
    if (reduce.addEventListener) reduce.addEventListener("change", wake);
    chillies.forEach(render);
    wake();
  }

  /* ---------- static WhatsApp links ---------- */
  function wireLinks() {
    $$("[data-wa]").forEach((a) => {
      a.href = wa(a.dataset.wa || MSG_GENERAL);
      a.target = "_blank";
      a.rel = "noopener";
    });
  }

  async function load() {
    try {
      const res = await fetch("content.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async function init() {
    wireLinks();
    orderBar();
    hangers($("[data-hanger]"), CHILLI_KINDS, () => 0);        // both chillies start red
    hangers($("[data-packets]"), PACKET_KINDS, (i) => i);    // four different packets
    const raw = await load();
    const c = applyPreview(raw);
    const base = c ? JSON.parse(JSON.stringify(c)) : null; // content before Rowie's post, for later re-checks
    const firstLive = await fetchLiveToday();
    applyLiveToday(c, firstLive);
    renderLogo(c);
    renderStatus(c);
    renderHours(c);
    renderFootHours(c);
    TODAY = todayMenu(c);
    ANYDAY = new Set((c?.menu || []).filter((g) => g.anyDay).map((g) => g.group));
    renderSpecial(c);
    renderHero(c);
    renderSetMealNote(c);
    renderMenu(c, { signatureOnly: true });
    renderMenu(c, { signatureOnly: false });
    renderSpices(c);
    const bk = basket(c);
    bk.sync();
    watchLiveToday(base, firstLive, bk);
    injectJsonLd(c);
    setInterval(() => renderStatus(c), 60000);
  }

  init();
})();
