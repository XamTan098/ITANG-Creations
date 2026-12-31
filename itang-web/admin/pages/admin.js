// The admin page: orders and their statuses, products, sales, customers and settings.
// The server sends the orders only after signing in. Everything that comes from a customer
// is put in the page as plain text, never as code.
import { alerts } from "./alerts.js";
import { dayText, newNumber, pesos, priceOf, shop, statusName, STATUSES, two } from "./common.js";
import { areaOf, courierOf, COURIERS, deliveryFee, expectIn, kilos, mainCourier, plusDays, PROVINCES, whenText } from "./delivery.js";
import { BUNDLES, DAYS, PAYMENTS, PRODUCTS } from "./products.js";
import { store } from "./store.js";

{
  const $ = id => document.getElementById(id);
  const admin = $("admin");
  const el = (tag, className, ...inside) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    e.append(...inside);
    return e;
  };
  const button = (className, text, press) => {
    const b = el("button", className, text);
    b.type = "button";
    b.addEventListener("click", press);
    return b;
  };
  // Replace a text only if it differs, so a press is never lost while the page updates
  const set = (e, text) => { if (e.textContent !== String(text)) e.textContent = text; };
  const jars = n => `${n} ${n === 1 ? "jar" : "jars"}`;
  const orders = n => `${n} ${n === 1 ? "order" : "orders"}`;
  const when = time => new Date(time).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const isoDay = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const dayFromNow = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
  const SIZES = PRODUCTS.flatMap(p => p.sizes.map((s, i) => ({
    id: `${p.id}-${i}`, name: `${p.name}, ${s.label.toLowerCase()}`, amount: s.amount, size: s, image: p.image
  })));
  const tidy = text => text.replace(/ g\b/, "\u00a0g");
  // The small picture with a number on its corner, as in the cart of the shop
  const thumb = (image, n) => {
    const picture = Object.assign(el("img"), { src: image, alt: "", width: 64, height: 64 });
    return el("span", "thumb", picture, ...(n ? [el("span", "", String(n))] : []));
  };
  // The picture of a line of an order. A bundle shows its three jars.
  const imageOf = l => {
    const words = [l.name, ...l.contents].join(" ").toLowerCase();
    const them = PRODUCTS.filter(p => words.includes(p.name.toLowerCase()));
    return l.contents.length ? `images/bundles/${them.length === 1 ? them[0].id : "large-trio"}.webp` : (them[0] || PRODUCTS[0]).image;
  };
  const jarList = (counts, none) => counts.length
    ? counts.map(([s, n]) => el("li", "", thumb(s.image), el("span", "", s.name, el("small", "", tidy(s.amount))), el("b", "", String(n))))
    : [el("li", "none", none)];

  /* ---- What is saved ---- */

  let list = [];

  const combine = rows => {
    list = rows.map(({ details, manual, ...o }) => ({ ...details, ...o, source: manual ? "manual" : "page" }));
  };
  const due = o => o.total + o.fee;
  const openOrder = o => !["done", "cancelled"].includes(o.status);

  /* ---- When an order should arrive ---- */

  const inCity = o => o.way === "Delivery" && !o.outside;
  const byCourier = o => o.way === "Delivery" && o.outside;
  const carrier = o => courierOf(o.courier) || mainCourier();
  // { from, to }, or null for a courier order that is not confirmed yet. Until it is
  // confirmed, a delivery in the city is expected today or tomorrow, counted from the order.
  const expectedOf = o => o.expected || (o.day ? { from: o.day, to: o.day } : inCity(o) && o.placed ? expectIn(isoDay(new Date(o.placed))) : null);
  const isLate = o => openOrder(o) && (expectedOf(o)?.to || "9") < dayFromNow(0);
  // Moved to a later day than the customer was promised first
  const isDelayed = o => openOrder(o) && Boolean(o.expected && o.promised && o.expected.to > o.promised);
  const expectText = o => {
    const e = expectedOf(o);
    return e ? whenText(e, dayFromNow(0), o.outside) : "";
  };
  // "today or tomorrow, Thu, Dec 31" for the list
  const arrival = o => {
    const e = expectedOf(o);
    if (!openOrder(o)) return o.outside ? o.province || "outside Butuan City" : o.way === "Delivery" ? "Butuan City" : dayText(o.day);
    if (!e) return "date set when you confirm";
    return `${o.outside ? "ETA " : isDelayed(o) ? "delayed to " : ""}${isLate(o) ? dayText(e.to) : expectText(o)}${isLate(o) ? " (late)" : ""}`;
  };
  // A customer needs a text when the order is confirmed, when the expected day moves, and
  // when it leaves with the courier or is ready to pick up. told is what the last text said.
  const news = o => {
    if (!["confirmed", "preparing", "ready"].includes(o.status)) return "";
    const e = expectedOf(o), step = o.status === "ready" && !inCity(o) ? "ready" : "confirmed";
    return `${step} ${e?.from} ${e?.to}`;
  };
  const needsText = o => Boolean(o.mobile && news(o) && o.told !== news(o));

  /* ---- Changes ---- */

  let toastTimer;
  const toast = (message, undo) => {
    $("toast").firstElementChild.textContent = message;
    const b = $("toast").querySelector("button");
    b.hidden = !undo;
    b.onclick = () => { $("toast").hidden = true; undo(); };
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $("toast").hidden = true; }, 9000);
  };
  const FAILED = "That was not saved. Check your internet and try again.";
  // One change at a time, so two quick presses never overwrite each other
  let queue = Promise.resolve();
  const save = work => {
    const run = queue.then(work).then(() => true, error => {
      if (error?.code === "login") signIn();
      else toast(error?.code === "order" || error?.code === "settings" ? `That was not saved. ${error.message}.` : FAILED);
      return false;
    });
    queue = run;
    return run;
  };

  // The server also takes the jars of a confirmed order off the stock
  const setStatus = (o, status, quiet) => save(async () => {
    const from = (list.find(x => x.key === o.key) || o).status;
    if (from === status) return;
    await store.changeOrder(o.key, { status });
    if (!quiet) toast(`${o.number} is now ${statusName(status, o.way, o.outside).toLowerCase()}.`, () => setStatus(o, from, true));
  });
  const setPaid = (o, paid) => save(async () => {
    await store.changeOrder(o.key, { paid });
    toast(`${o.number} is now ${paid ? "paid" : "not paid"}.`, () => save(() => store.changeOrder(o.key, { paid: !paid })));
  });

  /* ---- The list of orders ---- */

  const filter = { status: "all", find: "", sort: "new", where: "all" };
  // An order that just changed stays in view until another filter is chosen
  const kept = new Set();
  const rows = new Map();

  const chip = status => el("span", `chip is-${status}`);
  const fillChip = (e, o) => {
    e.className = `chip is-${o.status}`;
    set(e, statusName(o.status, o.way, o.outside));
  };
  const nextStep = o => ({
    new: ["confirmed", "Confirm order"],
    confirmed: ["preparing", "Start preparing"],
    preparing: ["ready", o.outside ? "Mark as shipped" : "Mark as ready"],
    ready: ["done", o.way === "Delivery" ? "Mark as delivered" : "Mark as picked up"]
  })[o.status];

  // Only plain letters, because a peso sign makes a text message cost more
  const message = o => {
    const app = PAYMENTS.find(p => p.name === o.pay);
    const owed = o.paid ? "" : o.reference ? ` We are checking your payment, reference ${o.reference}.` : app
      ? ` Please send ${pesos(due(o))} by ${app.name} to ${app.number}, then text us the reference number.`
      : ` Please prepare ${pesos(due(o))} in cash.`;
    const total = `${jars(o.jars)}, ${pesos(due(o))}${o.fee ? ` with ${pesos(o.fee)} for delivery` : ""}`;
    const e = expectedOf(o), late = isDelayed(o) ? " We are sorry for the wait." : "";
    // Only the last expected day is a promise, and "by" says so when a day has passed
    const expect = e ? whenText(e, dayFromNow(0), o.outside) : "";
    const confirmed = o.way === "Pick-up" && isDelayed(o)
      ? `Your order ${o.number} is delayed. You can pick it up at Doongan, Butuan City on ${dayText(e.to)}.${late} Text us if this does not work for you.`
      : o.way === "Pick-up"
      ? `Your order ${o.number} (${total}) is confirmed. You can pick it up at Doongan, Butuan City on ${dayText(e?.to || o.day)}.${owed}`
      : isDelayed(o)
      ? `Your order ${o.number} is delayed. The new expected ${o.outside ? "arrival" : "delivery"} is ${expect}.${late} Text us if this does not work for you.`
      : o.outside
      ? `Your order ${o.number} (${total}) is confirmed. We ship it to ${o.province || "you"} with ${carrier(o).name}. Expected arrival: ${expect}.${owed} We text you the tracking number once it is on the way.`
      : `Your order ${o.number} (${total}) is confirmed. Expect your delivery ${expect}. We text you if it takes longer.${owed}`;
    return `Hi ${o.name}, this is ITANG. ` + ({
      new: `We received your order ${o.number}: ${total}. We text you again when it is confirmed.`,
      confirmed,
      preparing: confirmed,
      ready: o.outside
        ? `Your order ${o.number} is on the way with ${carrier(o).name}.${o.tracking ? ` Tracking number: ${o.tracking}. Follow it on ${carrier(o).site}.` : ""} Expected arrival: ${expect}.${late}${o.paid ? "" : owed}`
        : o.way === "Delivery" ? `Your order ${o.number} is ready. We deliver it ${expect}.${late}${owed}`
        : `Your order ${o.number} is ready. You can pick it up at Doongan, Butuan City.${owed}`,
      done: `Thank you for your order ${o.number}!`,
      cancelled: `Your order ${o.number} is cancelled. Text us if this is a mistake.`
    })[o.status].replaceAll("₱", "P");
  };

  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const phone = mobile => mobile.replace(/[^\d+]/g, "").replace(/^0/, "+63");

  // One order. The row is made once, and later changes only replace what differs.
  const makeRow = key => {
    const now = () => list.find(o => o.key === key);
    const status = chip("new"), name = el("b"), number = el("span"), about = el("span"), money = el("span", "money"), tags = el("span", "tags"), picture = el("span");
    const open = button("row-open", "", () => {
      const show = body.hidden;
      body.hidden = !show;
      open.setAttribute("aria-expanded", show);
      if (show) kept.add(key);
    });
    open.setAttribute("aria-expanded", "false");
    open.append(picture, el("span", "who", name, number), el("span", "state", status, about), el("span", "owed", money, tags));

    const warn = el("p", "warn");
    const next = button("button main", "", () => { const o = now(); kept.add(key); setStatus(o, nextStep(o)[0]); });
    const other = el("select");
    other.id = `status-${key}`;
    [...STATUSES, "cancelled"].forEach(s => other.append(new Option(statusName(s), s)));
    other.addEventListener("change", () => { kept.add(key); setStatus(now(), other.value); });
    const otherLabel = el("label", "", "Status");
    otherLabel.htmlFor = other.id;
    const pay = button("outline", "", () => { kept.add(key); setPaid(now(), !now().paid); });

    const facts = el("dl"), lines = el("ul", "side-list"), sums = el("dl", "side-rows"), history = el("p", "hint");

    const fee = el("input");
    Object.assign(fee, { id: `fee-${key}`, type: "number", min: 0, max: 9999, inputMode: "numeric" });
    fee.addEventListener("change", () => {
      const value = Math.min(9999, Math.max(0, Math.round(fee.value) || 0));
      fee.value = value || "";
      save(() => store.changeOrder(key, { fee: value })).then(ok => { if (ok) toast(`Delivery fee of ${now().number} saved.`); });
    });
    const feeLabel = el("label", "", "Delivery fee in pesos");
    feeLabel.htmlFor = fee.id;
    const feeField = el("div", "", feeLabel, fee);

    // When it should arrive. A later day makes the message below say that it is delayed.
    const field = (label, id, tag, more) => {
      const input = el(tag);
      Object.assign(input, { id: `${id}-${key}` }, more);
      const l = el("label", "", label);
      l.htmlFor = input.id;
      return { input, box: el("div", "", l, input), label: l };
    };
    const saveDays = (from, to) => save(() => store.changeOrder(key, { expected: { from, to } }))
      .then(ok => { if (ok) toast(`${now().number}: expected ${expectText(now())}. Please text the customer.`); });
    const from = field("Arrives from", "from", "input", { type: "date" }), until = field("Expected by", "until", "input", { type: "date" });
    until.input.addEventListener("change", () => {
      const o = now(), to = until.input.value;
      if (!to) { until.input.value = expectedOf(o)?.to || ""; return; }
      const first = o.outside && from.input.value ? from.input.value : to;
      saveDays(first < to ? first : to, to);
    });
    from.input.addEventListener("change", () => {
      const e = expectedOf(now()), first = from.input.value;
      if (!first) { from.input.value = e?.from || ""; return; }
      saveDays(first, e && e.to > first ? e.to : first);
    });
    const later = button("outline", "Delay by one day", () => {
      const o = now(), e = expectedOf(o), base = e.to < dayFromNow(0) ? dayFromNow(0) : e.to;
      let to = plusDays(base, 1);
      while (DAYS.closed.includes(new Date(to).getUTCDay())) to = plusDays(to, 1);
      saveDays(o.outside ? plusDays(e.from, 1) : to, to);
    });
    const dayHint = el("p", "hint");
    const days = el("div", "", el("div", "actions days-row", from.box, until.box, later), dayHint);

    // The parcel: which courier, and the number that the courier gives
    const by = field("Courier", "courier", "select", {});
    COURIERS.forEach(c => by.input.append(new Option(c.name)));
    by.input.addEventListener("change", () => save(() => store.changeOrder(key, { courier: by.input.value }))
      .then(ok => { if (ok) toast(`${now().number} goes with ${by.input.value}. The fee the customer pays stays the same.`); }));
    const track = field("Tracking number", "track", "input", { maxLength: 40, autocomplete: "off" });
    track.input.addEventListener("change", () => save(() => store.changeOrder(key, { tracking: track.input.value.trim() }))
      .then(ok => { if (ok) toast(`Tracking number of ${now().number} saved.`); }));
    const parcel = el("div", "actions parcel", by.box, track.box);
    const told = () => { const o = now(); if (needsText(o)) save(() => store.changeOrder(key, { told: news(o) })); };

    const note = el("textarea");
    Object.assign(note, { id: `note-${key}`, rows: 2, maxLength: 500 });
    note.addEventListener("change", () => save(() => store.changeOrder(key, { note: note.value.trim() }))
      .then(ok => { if (ok) toast(`Note of ${now().number} saved.`); }));
    const noteLabel = el("label", "", "Private note, only for the team");
    noteLabel.htmlFor = note.id;

    const words = el("p", "message");
    const send = el("a", "button for-touch", "Text the customer");
    const copied = el("span", "hint");
    copied.setAttribute("role", "status");
    const copy = button("outline", "Copy the message", async () => {
      try {
        await navigator.clipboard.writeText(words.textContent);
        copied.textContent = `Copied. Paste it in a text to ${now().mobile}.`;
      } catch {
        getSelection().selectAllChildren(words);
        copied.textContent = "Copying is blocked here. The message is selected, so copy it by hand.";
      }
      told();
    });
    send.addEventListener("click", told);

    const body = el("div", "row-body",
      el("div", "work",
        warn,
        el("div", "actions", next, el("div", "", otherLabel, other), pay),
        days, parcel, feeField,
        el("div", "", el("h3", "", "Message for the customer"), words, el("div", "actions", send, copy), copied),
        el("div", "", noteLabel, note)),
      el("div", "order-side", el("h3", "", "Order"), lines, sums, facts, history));
    body.hidden = true;

    let shown;
    const update = o => {
      const state = JSON.stringify([o, shop.stock, PAYMENTS, dayFromNow(0), mainCourier().name]);
      if (state === shown) return;
      shown = state;
      fillChip(status, o);
      set(name, o.name);
      set(number, o.number);
      picture.replaceChildren(...(o.lines.length ? [thumb(imageOf(o.lines[0]), o.jars)] : []));
      set(about, `${o.outside ? carrier(o).name : o.way}, ${arrival(o)}`);
      set(money, pesos(due(o)));
      tags.replaceChildren(...[o.paid ? "Paid" : o.status === "cancelled" ? "" : o.reference ? "Check payment" : "Not paid",
        needsText(o) ? "Text not sent" : "", o.changed && o.status === "new" ? "Changed by customer" : ""].filter(Boolean).map(t => el("span", "tag", t)));
      open.setAttribute("aria-label", `${o.name}, ${o.number}, ${status.textContent}, ${about.textContent}, ${money.textContent}, ${[...tags.children].map(t => t.textContent).join(", ")}`);

      const short = o.took ? [] : o.items.filter(([id, n]) => shop.stock[id] !== null && shop.stock[id] < n);
      const warnings = [
        openOrder(o) && short.length ? `Not enough stock: ${short.map(([id, n]) => `${SIZES.find(s => s.id === id).name} (needs ${n}, has ${Math.max(0, shop.stock[id])})`).join("; ")}.` : "",
        openOrder(o) && o.outside && !o.fee ? "Set the delivery fee, then text it to the customer." : "",
        isLate(o) ? `This order is late. ${o.outside && o.status === "ready" ? `Check the parcel on ${carrier(o).site}, then set` : "Set"} a new expected day and text the customer.` : "",
        o.outside && !o.paid && ["confirmed", "preparing"].includes(o.status) ? "Not paid yet. Ship it only after you have the payment." : "",
        o.outside && o.status === "ready" && !o.tracking ? "Add the tracking number, so the customer can follow the parcel." : "",
        needsText(o) && !isLate(o) ? `Send the message below, so the customer knows ${isDelayed(o) ? "the new day" : o.way === "Pick-up" ? "about it" : "when to expect it"}.` : "",
        o.reference && !o.paid && o.status !== "cancelled" ? `Check reference ${o.reference} in ${o.pay} before you mark it as paid.` : ""
      ].filter(Boolean);
      set(warn, warnings.join(" "));
      warn.hidden = !warnings.length;

      const step = nextStep(o);
      next.hidden = !step;
      if (step) set(next, step[1]);
      if (document.activeElement !== other) other.value = o.status;
      [...other.options].at(-3).textContent = statusName("ready", o.way, o.outside);
      [...other.options].at(-2).textContent = statusName("done", o.way);
      set(pay, o.paid ? "Mark as not paid" : "Mark as paid");
      pay.hidden = o.status === "cancelled" && !o.paid;

      lines.replaceChildren(...o.lines.map(l => {
        const words = el("div", "", tidy(l.name));
        if (l.contents.length) words.append(el("ul", "", ...l.contents.map(c => el("li", "", tidy(c)))));
        return el("li", "", thumb(imageOf(l), l.n), words, el("b", "", pesos(l.price)));
      }));
      sums.replaceChildren(...[
        [`Subtotal, ${jars(o.jars)}`, pesos(o.total)],
        ["Delivery", o.fee ? pesos(o.fee) : o.way === "Pick-up" ? "Pick-up, free" : o.outside ? "No fee yet" : "Free"],
        ["Total", pesos(due(o))]
      ].flatMap(([a, b], i) => [el("dt", i === 2 ? "sum" : "", a), el("dd", i === 2 ? "sum" : "", b)]));
      facts.replaceChildren(...[
        ["Mobile", o.mobile || "None"],
        ...(o.way === "Delivery" ? [
          ["Delivery", o.outside ? `${carrier(o).name}${o.weight ? `, about ${kilos(o.weight)}` : ""}` : "Within Butuan City, free"],
          ["Expected", !expectedOf(o) ? "Set when you confirm" : openOrder(o) ? expectText(o) : `By ${dayText(expectedOf(o).to)}`],
          ["Address", o.address || "None"]
        ] : [["Pick-up", dayText(expectedOf(o)?.to || o.day, true)]]),
        ["Payment", `${o.pay}, ${o.paid ? "paid" : "not paid"}${o.reference ? `, reference ${o.reference}` : ""}`],
        ...(o.notes ? [["Notes", o.notes]] : []),
        ["Came in by", o.source === "page" ? "The shop" : "Text, added by the team"]
      ].flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)]));
      const times = [["Placed", o.placed], ["Changed by the customer", o.changed],
        ...[...STATUSES.slice(1), "cancelled"].map(s => [statusName(s, o.way, o.outside), Number(o.times[s])])].filter(([, t]) => t).sort((a, b) => a[1] - b[1]);
      set(history, times.map(([what, t]) => `${what} ${when(t)}`).join(". "));

      feeField.hidden = parcel.hidden = !o.outside;
      const e = expectedOf(o);
      days.hidden = !openOrder(o) || o.status === "new" || !e;
      from.box.hidden = !o.outside;
      set(until.label, o.way === "Pick-up" ? "Pick-up day" : o.outside ? "Arrives by" : "Expected by");
      if (e && document.activeElement !== from.input) from.input.value = e.from;
      if (e && document.activeElement !== until.input) until.input.value = e.to;
      set(dayHint, o.outside ? `${carrier(o).name} usually takes ${(carrier(o).days[areaOf(o.province)] || carrier(o).days.Island).join(" to ")} days to ${o.province || "this place"}.`
        : isDelayed(o) ? `First promised by ${dayText(o.promised)}.` : "Will it take longer? Move the day, then send the new message.");
      if (document.activeElement !== by.input) by.input.value = carrier(o).name;
      if (document.activeElement !== track.input) track.input.value = o.tracking || "";
      if (document.activeElement !== fee) fee.value = o.fee || "";
      if (document.activeElement !== note) note.value = o.note;
      set(words, message(o));
      copy.hidden = send.hidden = !o.mobile;
      send.href = `sms:${phone(o.mobile)}${apple ? "&" : "?"}body=${encodeURIComponent(words.textContent)}`;
    };
    const root = el("li", "", open, body);
    return { root, update, open: () => { body.hidden = false; open.setAttribute("aria-expanded", "true"); open.focus({ preventScroll: true }); root.scrollIntoView({ block: "nearest" }); } };
  };

  // Put the rows in order without touching the ones that are already in place
  const place = (box, elements) => {
    const focused = document.activeElement;
    [...box.children].forEach(c => { if (!elements.includes(c)) c.remove(); });
    elements.forEach((e, i) => { if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null); });
    if (focused !== document.activeElement && box.contains(focused)) focused.focus({ preventScroll: true });
  };

  const tabs = [["all", "All"], ...[...STATUSES, "cancelled"].map(s => [s, statusName(s)])].map(([status, label]) => {
    const n = el("b");
    const b = button("", `${label} `, () => {
      filter.status = status;
      kept.clear();
      showOrders();
    });
    b.append(n);
    return { status, b, n };
  });
  $("status-tabs").append(...tabs.map(t => t.b));

  const showOrders = () => {
    const words = filter.find.toLowerCase().split(/\s+/).filter(Boolean);
    const places = { all: () => true, city: inCity, courier: byCourier, pickup: o => o.way === "Pick-up" };
    const found = list.filter(o => places[filter.where](o) && words.every(w => `${o.name} ${o.number} ${o.mobile} ${o.tracking || ""}`.toLowerCase().includes(w)));
    if ($("where").value !== filter.where) $("where").value = filter.where;
    tabs.forEach(t => {
      set(t.n, t.status === "all" ? found.length : found.filter(o => o.status === t.status).length);
      t.b.setAttribute("aria-pressed", t.status === filter.status);
    });
    const last = o => openOrder(o) ? expectedOf(o)?.to || "9" : "99";
    const shown = found.filter(o => filter.status === "all" || o.status === filter.status || kept.has(o.key))
      .sort((a, b) => filter.sort === "day" ? last(a).localeCompare(last(b)) || a.placed - b.placed : b.placed - a.placed);
    shown.forEach(o => {
      if (!rows.has(o.key)) rows.set(o.key, makeRow(o.key));
      rows.get(o.key).update(o);
    });
    place($("orders-list"), shown.map(o => rows.get(o.key).root));
    set($("orders-empty"), shown.length ? "" : !list.length ? "No orders yet. New orders show up here by themselves."
      : words.length ? "No order matches your search." : "No orders with these choices.");
  };
  $("find").addEventListener("input", e => { filter.find = e.target.value; kept.clear(); showOrders(); });
  $("where").addEventListener("change", e => { filter.where = e.target.value; kept.clear(); showOrders(); });
  $("sort").addEventListener("change", e => { filter.sort = e.target.value; showOrders(); });

  const showOne = o => {
    Object.assign(filter, { status: "all", find: "", where: "all" });
    $("find").value = "";
    location.hash = "orders";
    go();
    rows.get(o.key)?.open();
  };

  alerts.onSee(them => them.length === 1 ? showOne(them[0]) : (showStatus("new")(), go()));

  /* ---- Overview ---- */

  const pressable = (className, press, ...inside) => {
    const b = button(className, "", press);
    b.append(...inside);
    return b;
  };
  const tile = ([label, value, hint, press, due]) => {
    const inside = [el("span", "", label), el("strong", "", String(value)), el("small", "", hint)];
    return press ? pressable(due ? "tile due" : "tile", press, ...inside) : el("div", "tile", ...inside);
  };
  const fillOnce = (box, state, make) => {
    const now = JSON.stringify(state);
    if (box.shown === now) return;
    box.shown = now;
    box.replaceChildren(...make());
  };
  const showStatus = (status, where = "all") => () => {
    Object.assign(filter, { status, find: "", where });
    $("find").value = "";
    kept.clear();
    location.hash = "orders";
  };
  const table = (head, body, foot) => {
    const row = (cells, tag) => el("tr", "", ...cells.map((c, i) => {
      const e = el(i ? tag : "th", "", String(c));
      if (tag === "th") e.scope = "col";
      else if (!i) e.scope = "row";
      return e;
    }));
    return [el("thead", "", row(head, "th")), el("tbody", "", ...body.map(b => row(b, "td"))), ...(foot ? [el("tfoot", "", row(foot, "td"))] : [])];
  };
  const smallOrder = o => {
    const status = chip(o.status);
    fillChip(status, o);
    const place = o.outside ? o.province || o.address : inCity(o) ? o.address.split(", ").at(-2) || o.address : "Pick-up";
    const e = expectedOf(o), first = text => text.charAt(0).toUpperCase() + text.slice(1);
    const day = !e ? "ETA when confirmed" : isLate(o) ? `Late, ${dayText(e.to)}` : isDelayed(o) ? `Delayed to ${expectText(o)}` : o.outside ? `ETA ${expectText(o)}` : first(expectText(o));
    return el("li", isLate(o) ? "late" : "", pressable("", () => showOne(o), status,
      el("span", "place", el("b", "", o.name), ` ${place}, ${jars(o.jars)}`),
      el("span", "day", day, ...[o.outside && o.status === "ready" ? o.tracking || "No tracking number" : "", needsText(o) ? "Text not sent" : ""]
        .filter(Boolean).map(t => el("small", "", t)))));
  };
  // One list of the overview, with the most urgent order first
  const fillDue = (id, them, none) => {
    them.sort((a, b) => (expectedOf(a)?.to || "9").localeCompare(expectedOf(b)?.to || "9") || a.placed - b.placed);
    fillOnce($(id), [them, dayFromNow(0)], () => them.length ? them.map(smallOrder) : [el("li", "none", none)]);
  };

  const showOverview = () => {
    const with_ = status => list.filter(o => o.status === status);
    const unpaid = list.filter(o => !o.paid && !["new", "cancelled"].includes(o.status));
    const month = isoDay(new Date()).slice(0, 7);
    const sold = list.filter(o => o.status === "done" && isoDay(new Date(soldAt(o))).startsWith(month));
    const money = l => pesos(l.reduce((sum, o) => sum + o.total, 0));
    const making = [...with_("confirmed"), ...with_("preparing")];
    const tiles = [
      ["To confirm", with_("new").length, "New orders", "new"],
      ["To prepare", making.length, "Confirmed or preparing", "confirmed"],
      ["Ready", with_("ready").filter(o => !o.outside).length, "To deliver or hand over", "ready"],
      ["With the courier", with_("ready").filter(byCourier).length, "On the way", "ready", "courier"],
      ["Not paid yet", pesos(unpaid.reduce((sum, o) => sum + due(o), 0)), orders(unpaid.length)],
      ["Sales this month", money(sold), orders(sold.length)]
    ];
    fillOnce($("tiles"), tiles, () => tiles.map(([a, b, c, s, where]) => tile([a, b, c, s && showStatus(s, where), s === "new" && b > 0])));

    const open = list.filter(openOrder), city = open.filter(inCity), sent = open.filter(byCourier);
    const parts = (...them) => them.filter(([n]) => n).map(([n, words]) => `${n} ${words}`).join(", ");
    fillDue("city-list", city, "No open deliveries in the city.");
    set($("city-sum"), parts([city.length, "to deliver"], [city.filter(isLate).length, "late"], [city.filter(isDelayed).length, "delayed"]) || "Free delivery, today or tomorrow while stock lasts.");
    fillDue("courier-list", sent, "No open orders for the courier.");
    const leaving = sent.filter(o => o.status !== "ready"), fees = leaving.reduce((sum, o) => sum + o.fee, 0);
    set($("courier-name"), mainCourier().name);
    set($("courier-sum"), sent.length ? `${parts([leaving.length, "to ship"], [sent.length - leaving.length, "on the way"], [sent.filter(isLate).length, "late"])}${fees ? `. Delivery fees from customers: ${pesos(fees)}` : ""}.`
      : "Shows what to ship, what is on the way, and when it should arrive.");
    fillDue("due-list", open.filter(o => o.way === "Pick-up" && (expectedOf(o)?.to || "9") <= dayFromNow(1)), "No pick-ups today or tomorrow.");

    const need = SIZES.map(s => [s, making.reduce((sum, o) => sum + o.items.filter(([id]) => id === s.id).reduce((a, [, n]) => a + n, 0), 0)]).filter(([, n]) => n);
    fillOnce($("jars-list"), need.map(([s, n]) => [s.id, n]), () => jarList(need, "No jars to prepare."));
    set($("jars-all").firstElementChild, need.length ? "All" : "");
    set($("jars-all").lastElementChild, need.length ? jars(need.reduce((sum, [, n]) => sum + n, 0)) : "");
  };

  /* ---- Sales ---- */

  const soldAt = o => Number(o.times.done) || o.placed;
  let bars = [], at = -1;
  const readBar = i => {
    at = i;
    [...$("chart").querySelectorAll(".bar")].forEach((b, n) => b.classList.toggle("on", n === i));
    set($("chart-read"), i < 0 ? "Point at a bar, or press it, to see its numbers." : `${bars[i].long}: ${pesos(bars[i].sum)}, ${orders(bars[i].n)}`);
  };
  const showSales = () => {
    const range = Number($("range").value);
    const today = new Date();
    const by = range ? isoDay : d => isoDay(d).slice(0, 7);
    bars = Array.from({ length: range || today.getMonth() + 1 }, (_, i) => {
      const d = range ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - range + 1 + i) : new Date(today.getFullYear(), i, 1);
      return { id: by(d), sum: 0, n: 0,
        short: d.toLocaleDateString("en-PH", range === 7 ? { weekday: "short" } : range ? { month: "short", day: "numeric" } : { month: "short" }),
        long: d.toLocaleDateString("en-PH", range ? { weekday: "short", month: "short", day: "numeric" } : { month: "long", year: "numeric" }) };
    });
    const sold = list.filter(o => {
      const bar = o.status === "done" && bars.find(b => b.id === by(new Date(soldAt(o))));
      if (bar) { bar.sum += o.total; bar.n++; }
      return bar;
    });
    const total = sold.reduce((sum, o) => sum + o.total, 0);
    const tiles = [["Sales", pesos(total), ""], ["Orders", sold.length, ""], ["Average order", pesos(sold.length ? Math.round(total / sold.length) : 0), ""],
      ["Delivery fees", pesos(sold.reduce((sum, o) => sum + o.fee, 0)), "From customers, before the courier is paid"]];
    fillOnce($("sales-tiles"), tiles, () => tiles.map(t => tile(t)));
    set($("chart-by"), range ? "by day" : "by month");
    const most = Math.max(...bars.map(b => b.sum));
    // A round number on top, such as 500 or 2,000
    const unit = 10 ** Math.floor(Math.log10(most || 100));
    const top = [1, 2, 5, 10].map(n => n * unit).find(n => n >= most) || 100;
    fillOnce($("chart"), [bars, top], () => {
      const labelled = i => bars.length <= 12 || (bars.length - 1 - i) % 7 === 0;
      return [
        ...[1, .5, 0].map(part => { const line = el("div", "grid", el("span", "", pesos(top * part))); line.style.setProperty("--at", part); return line; }),
        el("div", "bars", ...bars.map((b, i) => {
          const fill = el("i");
          fill.style.height = `${b.sum / top * 100}%`;
          const column = el("div", "bar", fill, el("span", "", labelled(i) ? b.short : ""));
          column.addEventListener("pointerenter", () => readBar(i));
          column.addEventListener("click", () => readBar(i));
          return column;
        }))
      ];
    });
    $("chart").setAttribute("aria-label", `Bar chart of sales ${range ? "by day" : "by month"}. Total ${pesos(total)}. Use the left and right arrow keys to read each bar.`);
    readBar(at < bars.length ? at : -1);
    fillOnce($("chart-table"), bars, () => table([range ? "Day" : "Month", "Orders", "Sales"], bars.filter(b => b.n).map(b => [b.long, b.n, pesos(b.sum)]), ["All", sold.length, pesos(total)]));
    const count = SIZES.map(s => [s, sold.reduce((sum, o) => sum + o.items.filter(([id]) => id === s.id).reduce((a, [, n]) => a + n, 0), 0)]).sort((a, b) => b[1] - a[1]);
    fillOnce($("sold-list"), count.map(([s, n]) => [s.id, n]), () => jarList(count));
  };
  $("range").addEventListener("change", () => { at = -1; showSales(); });
  $("chart").addEventListener("keydown", e => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    readBar(Math.min(bars.length - 1, Math.max(0, at < 0 ? bars.length - 1 : at + by)));
  });
  $("chart").addEventListener("pointerleave", e => { if (e.pointerType === "mouse") readBar(-1); });

  /* ---- Customers ---- */

  const showCustomers = () => {
    const people = new Map();
    [...list].sort((a, b) => a.placed - b.placed).forEach(o => {
      const id = phone(o.mobile) || o.name.toLowerCase();
      const c = people.get(id) || { n: 0, spent: 0 };
      if (o.status !== "cancelled") c.n++;
      if (o.status === "done") c.spent += o.total;
      people.set(id, { ...c, name: o.name, mobile: o.mobile, last: o.placed });
    });
    const all = [...people.values()].sort((a, b) => b.spent - a.spent || b.n - a.n);
    set($("customers-empty"), all.length ? "" : "No customers yet. They show up with their first order.");
    fillOnce($("customers-list"), all, () => all.map(c => el("li", "", pressable("", () => {
      Object.assign(filter, { status: "all", find: c.mobile || c.name, where: "all" });
      $("find").value = filter.find;
      kept.clear();
      location.hash = "orders";
    }, el("span", "", el("b", "", c.name), c.mobile),
      el("span", "", `${orders(c.n)}, last on ${new Date(c.last).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}`),
      el("span", "money", `${pesos(c.spent)} spent`)))));
  };

  /* ---- Products and settings ---- */

  $("products-list").innerHTML = PRODUCTS.map(p => `
    <div class="order-product" role="group" aria-label="${p.name}">
      <img src="${p.image}" alt="" width="900" height="900">
      <h3>${p.name}</h3>
      <div class="order-sizes">
        ${p.sizes.map((s, i) => `
          <div class="edit-size">
            <span><b>${s.label}</b> ${tidy(s.amount)}</span>
            <label>Price in pesos <input id="price-${p.id}-${i}" type="number" inputmode="numeric" min="1" max="99999"></label>
            <label>Jars in stock <input id="stock-${p.id}-${i}" type="number" inputmode="numeric" min="-9999" max="9999" placeholder="Not counted"></label>
          </div>`).join("")}
      </div>
    </div>`).join("");
  // The bundles that customers see in the cart, priced with the numbers that are typed above
  const SETS = [
    ...PRODUCTS.map(p => ({ id: p.id, name: p.name, what: "2 Large, and 1 Small free" })),
    { id: "large-trio", name: BUNDLES.trio.name, what: "1 Large jar of every product" }
  ];
  $("bundles-list").innerHTML = SETS.map(s => `
    <div class="order-set" role="group" aria-label="${s.name} bundle">
      <img src="images/bundles/${s.id}.webp" alt="" width="1200" height="800">
      <div><h3>${s.name}</h3><p>${s.what}</p><p class="set-price"><strong></strong> <s></s> <span></span></p></div>
      ${s.id === "large-trio" ? `<label class="bundle-off">Pesos off <input id="price-off" type="number" inputmode="numeric" min="0" max="99999"></label>` : ""}
    </div>`).join("");
  const showBundles = () => {
    const typed = id => Math.max(0, Math.round(Number($(id).value)) || 0);
    const last = p => typed(`price-${p.id}-${p.sizes.length - 1}`);
    SETS.forEach((s, i) => {
      const p = PRODUCTS[i], first = p ? typed(`price-${p.id}-0`) : 0;
      const full = p ? 2 * last(p) + first : PRODUCTS.reduce((sum, p) => sum + last(p), 0);
      const off = p ? first : Math.min(full, typed("price-off"));
      const [price, old, saved] = $("bundles-list").children[i].querySelector(".set-price").children;
      price.textContent = pesos(full - off);
      old.textContent = pesos(full);
      saved.textContent = `Customers save ${pesos(off)}`;
      old.hidden = saved.hidden = !off;
    });
  };
  $("products-form").addEventListener("input", showBundles);
  $("set-closed").innerHTML = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    .map((d, i) => `<label class="check"><input type="checkbox" id="closed-${i}"> <span>${d}</span></label>`).join("");
  $("set-owners").innerHTML = PAYMENTS.map(p => `
    <div><label for="owner-${p.name}">${p.name} ${p.number}</label><input id="owner-${p.name}" maxlength="60" autocomplete="off"></div>`).join("");

  // A form that is being changed is never overwritten. It fills again after it is saved.
  const forms = {
    products: () => {
      SIZES.forEach(s => {
        $(`price-${s.id}`).value = s.size.price;
        const box = $(`stock-${s.id}`);
        box.value = shop.stock[s.id] ?? "";
        box.filled = shop.stock[s.id];
      });
      $("price-off").value = BUNDLES.trio.off;
      showBundles();
    },
    shop: () => {
      $("set-open").checked = shop.open;
      $("set-notice").value = shop.notice;
      $("set-first").value = DAYS.first;
      $("set-last").value = DAYS.last;
      for (let i = 0; i < 7; i++) $(`closed-${i}`).checked = DAYS.closed.includes(i);
      PAYMENTS.forEach(p => { $(`owner-${p.name}`).value = p.owner; });
      $("set-fee").value = deliveryFee();
    }
  };
  const dirty = {};
  const fillForms = () => Object.entries(forms).forEach(([name, fill]) => { if (!dirty[name]) fill(); });
  Object.keys(forms).forEach(name => $(`${name}-form`).addEventListener("input", () => {
    dirty[name] = true;
    $(name === "shop" ? "shop-saved" : "products-status").textContent = "Not saved yet";
  }));
  shop.onChange.push(fillForms);
  fillForms();

  const number = (id, min, max) => {
    const value = $(id).value.trim();
    const good = /^-?\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
    if (good) $(id).removeAttribute("aria-invalid");
    else $(id).setAttribute("aria-invalid", "true");
    return good ? Number(value) : NaN;
  };
  const saveForm = (name, status, error, read) => $(`${name}-form`).addEventListener("submit", async e => {
    e.preventDefault();
    const [values, problem] = read();
    $(error).textContent = problem || "";
    if (problem) return $(`${name}-form`).querySelector("[aria-invalid]")?.focus();
    $(status).textContent = "Saving…";
    const ok = await save(() => store.saveSettings(values));
    if (ok) dirty[name] = false;
    $(status).textContent = ok ? "✓ Saved. Customers see it within a minute." : "Not saved";
  });
  saveForm("products", "products-status", "products-error", () => {
    const prices = {}, stock = {};
    SIZES.forEach(s => {
      prices[s.id] = number(`price-${s.id}`, 1, 99999);
      const box = $(`stock-${s.id}`);
      // Only a stock that was typed over is saved, because an order may have changed the rest
      const value = box.value.trim() === "" && !box.validity.badInput ? (box.removeAttribute("aria-invalid"), null) : number(box.id, -9999, 9999);
      if (value !== box.filled) stock[s.id] = value;
    });
    const off = number("price-off", 0, 99999);
    if ([...Object.values(prices), off, ...Object.values(stock).filter(v => v !== null)].some(Number.isNaN))
      return [null, "Use whole numbers only. A price is 1 peso or more."];
    if (off >= PRODUCTS.reduce((sum, p) => sum + prices[`${p.id}-${p.sizes.length - 1}`], 0)) {
      $("price-off").setAttribute("aria-invalid", "true");
      return [null, "The Large Trio discount is more than the three jars cost."];
    }
    return [{ prices, off, stock }];
  });
  saveForm("shop", "shop-saved", "shop-error", () => {
    const first = number("set-first", 0, 30), last = number("set-last", 0, 60);
    if (Number.isNaN(first) || Number.isNaN(last)) return [null, "Type 0 to 30 for the earliest pick-up day and 0 to 60 for the latest."];
    if (last < first) {
      $("set-last").setAttribute("aria-invalid", "true");
      return [null, "The latest day has to be after the earliest."];
    }
    const closed = [0, 1, 2, 3, 4, 5, 6].filter(i => $(`closed-${i}`).checked);
    if (closed.length === 7) return [null, "Keep at least one day open. To stop all orders, turn off “The shop takes orders”."];
    const fee = number("set-fee", 0, 9999);
    if (Number.isNaN(fee)) return [null, "Type the delivery fee as a whole number of pesos. 0 is free."];
    return [{
      fee,
      open: $("set-open").checked, notice: $("set-notice").value.trim(), first, last, closed,
      owners: Object.fromEntries(PAYMENTS.map(p => [p.name, $(`owner-${p.name}`).value.trim()]))
    }];
  });

  /* ---- Adding an order that came by text ---- */

  const dialog = $("new-order");
  $("new-pay").append(...[...PAYMENTS.map(p => p.name), "Cash"].map(p => new Option(p, p)));
  $("new-jars").innerHTML = PRODUCTS.map(p => `
    <fieldset><legend><span class="thumb"><img src="${p.image}" alt="" width="64" height="64"></span>${p.name}</legend>${p.sizes.map((s, i) => `
      <div><span><b>${s.label}</b> ${tidy(s.amount)}</span>
        <div class="stepper">
          <button type="button" data-add="-1" aria-label="One less, ${p.name} ${s.label}">&minus;</button>
          <input id="new-${p.id}-${i}" type="number" inputmode="numeric" min="0" max="99" value="0" aria-label="Quantity, ${p.name} ${s.label}">
          <button type="button" data-add="1" aria-label="One more, ${p.name} ${s.label}">+</button>
        </div>
      </div>`).join("")}
    </fieldset>`).join("");
  $("new-jars").addEventListener("click", e => {
    const by = Number(e.target.closest("[data-add]")?.dataset.add);
    if (!by) return;
    const box = e.target.closest(".stepper").querySelector("input");
    box.value = Math.min(99, Math.max(0, (Math.round(box.value) || 0) + by));
    showNew();
  });
  $("new-province").append(new Option("Butuan City, free delivery", ""), ...PROVINCES.map(p => new Option(p, p)));
  let newId = "";

  const newItems = () => SIZES.map(s => [s.id, Math.min(99, Math.max(0, Math.round($(`new-${s.id}`).value) || 0))]).filter(([, n]) => n);
  const showNew = () => {
    const { total, jars: n } = priceOf(newItems());
    const delivery = $("new-way").value === "Delivery", province = delivery ? $("new-province").value : "";
    const fee = province && n ? deliveryFee() : 0;
    $("new-count-jars").textContent = jars(n) + (fee ? `, with ${pesos(fee)} for ${mainCourier().name}` : "");
    $("new-total").textContent = pesos(total + fee);
    $("new-place").hidden = $("new-to").hidden = !delivery;
    $("new-when").hidden = delivery;
    // Cash is only for orders that the customer picks up
    const cash = [...$("new-pay").options].find(o => o.value === "Cash");
    cash.disabled = delivery;
    cash.textContent = delivery ? "Cash, only for pick-up" : "Cash";
  };
  $("new-form").addEventListener("input", showNew);

  // Reads the text that the order page writes. Anything it does not find stays as it was.
  $("new-text").addEventListener("input", () => {
    const words = $("new-text").value.replace(/tablia/gi, "tablea");
    const field = name => words.match(new RegExp(`^${name}: *(.+)$`, "mi"))?.[1].trim();
    newId = words.match(/\bIT-\d{4}-\d{4}\b/)?.[0] || "";
    const counts = {};
    PRODUCTS.forEach(p => p.sizes.forEach((s, i) => {
      for (const m of words.matchAll(new RegExp(`(\\d+) x ${p.name}, ${s.label}\\b`, "gi")))
        counts[`${p.id}-${i}`] = (counts[`${p.id}-${i}`] || 0) + Number(m[1]);
    }));
    const found = Object.keys(counts).length;
    if (found) SIZES.forEach(s => { $(`new-${s.id}`).value = counts[s.id] || 0; });
    const put = (id, value) => { if (value) $(id).value = value; };
    put("new-name", field("Name"));
    put("new-mobile", field("Mobile"));
    const way = field("Delivery") ? "Delivery" : field("Pick-up") ? "Pick-up" : "";
    put("new-way", way);
    // Read by hand, because browsers do not agree on dates such as "Thu, Dec 31, 2026"
    const [, month, day, year] = (way && field(way).match(/([a-z]{3})[a-z]* (\d{1,2}), (\d{4})/i)) || [];
    const m = month ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(month.toLowerCase()) / 3 + 1 : 0;
    if (m >= 1 && Number.isInteger(m)) $("new-day").value = `${year}-${two(m)}-${two(Number(day))}`;
    const address = field("Address") || "";
    put("new-address", address);
    if (found) $("new-province").value = PROVINCES.find(p => address.toLowerCase().endsWith(`, ${p.toLowerCase()}`)) || "";
    const pay = field("Payment") || "";
    put("new-pay", [...$("new-pay").options].find(o => pay.toLowerCase().startsWith(o.value.toLowerCase()))?.value);
    put("new-reference", pay.match(/reference (\S+)/)?.[1]);
    put("new-notes", field("Notes"));
    $("new-read").textContent = !words.trim() ? "" : found
      ? `Filled in${newId ? ` order ${newId}` : ""}. Please check it before you add it.`
      : "No jars found in this text. Please fill in the order below.";
    showNew();
  });

  $("add-order").addEventListener("click", () => {
    showNew();
    $("new-error").textContent = "";
    dialog.showModal();
  });
  dialog.querySelector(".close").addEventListener("click", () => dialog.close());
  let adding = false;
  $("new-form").addEventListener("submit", async e => {
    e.preventDefault();
    if (adding) return;
    const value = id => $(id).value.trim();
    const items = newItems();
    const { lines, total, jars: n } = priceOf(items);
    const delivery = value("new-way") === "Delivery";
    const wrong = [
      ["new-name", !value("new-name"), "Enter the name."],
      ["new-mobile", !/^(09|\+?639)\d{9}$/.test(value("new-mobile").replace(/[\s()-]/g, "")), "Enter an 11-digit mobile number that starts with 09."],
      ["new-day", !delivery && !value("new-day"), "Choose the pick-up day."],
      ["new-address", delivery && !value("new-address"), "Enter the address."],
      ["new-pay", delivery && value("new-pay") === "Cash", "Cash is only for pick-up. Choose GCash or Maya."],
      [`new-${SIZES[0].id}`, !items.length, "Add at least one jar."],
      ["new-text", newId && list.some(o => o.number === newId), `${newId} is already in your orders.`]
    ];
    wrong.forEach(([id, bad]) => bad ? $(id).setAttribute("aria-invalid", "true") : $(id).removeAttribute("aria-invalid"));
    const bad = wrong.filter(w => w[1]);
    $("new-error").textContent = bad.map(w => w[2]).join(" ");
    if (bad.length) return $(bad[0][0]).focus();
    adding = true;
    const now = new Date();
    const order = {
      number: newId || newNumber(now), placed: now.getTime(), name: value("new-name"), mobile: value("new-mobile"),
      way: value("new-way"), day: delivery ? "" : value("new-day"), address: delivery ? value("new-address") : "",
      outside: delivery && Boolean(value("new-province")), province: value("new-province"), pay: value("new-pay"), reference: value("new-reference"),
      notes: value("new-notes"), items, lines, total, jars: n
    };
    const key = `${order.number}-${Math.random().toString(36).slice(2, 8)}`;
    const ok = await save(() => store.addOrder({ key, order }));
    adding = false;
    if (!ok) { $("new-error").textContent = $("toast").firstElementChild.textContent; return; }
    dialog.close();
    $("new-form").reset();
    newId = "";
    $("new-read").textContent = "";
    Object.assign(filter, { status: "all", find: "", where: "all" });
    $("find").value = "";
    showOrders();
    toast(`${order.number} is added.`);
  });

  /* ---- Opening the page ---- */

  const pages = [...admin.querySelectorAll("[data-page]")];
  const links = [...$("admin-nav").querySelectorAll("a")];
  let open = false;
  // The bar on top and the bell say how many new orders wait
  const showNews = () => {
    const n = list.filter(o => o.status === "new").length;
    set($("new-count"), n || "");
    set($("strip-shop"), shop.open ? "The shop is open" : "The shop is closed");
    set($("strip-new"), n ? `${n} new ${n === 1 ? "order" : "orders"}` : "No new orders");
  };
  const show = () => {
    if (!open) return;
    ({ overview: showOverview, orders: showOrders, sales: showSales, customers: showCustomers })[page()]?.();
    showNews();
  };
  const page = () => {
    const name = location.hash.replace(/^#/, "") || "overview";
    return pages.some(p => p.dataset.page === name) ? name : "overview";
  };
  const go = () => {
    const changed = pages.find(p => !p.hidden)?.dataset.page !== page();
    pages.forEach(p => { p.hidden = p.dataset.page !== page(); });
    links.forEach(a => (a.hash.replace(/^#/, "") || "overview") === page() ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (changed) scrollTo({ top: 0, behavior: "instant" });
    show();
  };
  addEventListener("hashchange", go);

  // Signed out, or not signed in yet
  const signIn = () => {
    open = false;
    alerts.stop();
    if (dialog.open) dialog.close();
    ["admin-wait", "admin-app", "admin-nav", "admin-links", "admin-strip", "foot-links", "toast"].forEach(id => { $(id).hidden = true; });
    $("login").hidden = false;
    $("password").focus();
  };
  const noDatabase = "The database is not connected to this site yet. In Vercel, connect the same database to the shop project and the admin project, then redeploy both.";
  let trying = false;
  $("login").addEventListener("submit", async e => {
    e.preventDefault();
    if (trying) return;
    trying = true;
    $("login-error").textContent = "";
    try {
      await store.signIn($("password").value);
      $("password").value = "";
    } catch (error) {
      $("login-error").textContent = {
        password: "That password is not right. Please type it again.",
        many: "Too many tries. Please wait 15 minutes.",
        setup: "The admin password is not set yet. Set ADMIN_PASSWORD, with 8 characters or more, in the file server/config.js.",
        nodatabase: noDatabase
      }[error?.code] || "The server can't be reached. Check your internet and try again.";
      $("password").focus();
    }
    trying = false;
  });
  // Loading the page again also takes the orders off this device
  ["sign-out", "foot-out"].forEach(id => $(id).addEventListener("click", () => store.signOut().then(() => location.reload(), () => toast("That did not work. Check your internet and try again."))));

  store.watch({
    news: ({ orders, settings, shopUrl }) => {
      open = true;
      ["login", "admin-wait", "admin-late"].forEach(id => { $(id).hidden = true; });
      ["admin-app", "admin-nav", "admin-links", "admin-strip", "foot-links"].forEach(id => { $(id).hidden = false; });
      $("see-shop").hidden = !/^(https:\/\/|http:\/\/localhost)/.test(shopUrl);
      $("foot-shop").hidden = $("see-shop").hidden;
      $("foot-shop").href = shopUrl;
      $("see-shop").href = shopUrl;
      combine(orders);
      shop.use(settings);
      show();
      alerts.check(list.filter(o => o.status === "new" && o.source === "page"));
    },
    late: code => {
      if (open) $("admin-late").hidden = false;
      else if ($("login").hidden) set($("admin-wait"), code === "nodatabase" ? noDatabase : "The orders can't be reached yet. This page keeps trying by itself.");
    },
    out: signIn
  });
  // A line below the bar once the page is scrolled, as in the shop
  const line = () => document.querySelector(".top-bars").classList.toggle("scrolled", scrollY > 0);
  addEventListener("scroll", line, { passive: true });
  line();
  go();
}
