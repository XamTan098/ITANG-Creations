// The order, from the cart to the "Thank you" page.
// Three pages, one after the other, as in most online shops:
//   #order      the cart: the jars and bundles, and "Checkout"
//   #checkout   the customer's details, delivery and payment choice, and "Complete order"
//   #thank-you  the placed order. With an e-wallet, the customer pays there.
// script.js uses openAt(), orderSet() and showShop().
// Prices come from common.js, and orders are sent with store.js.
import { bundlesOf, CHOICES, costOf, dayText, large, largeId, linesOf, newNumber, pesos, priceOf, shop, smallId } from "./common.js";
import { deliveryFee, expectIn, mainCourier, PROVINCES, whenText } from "./delivery.js";
import { BARANGAYS, BUNDLES, DAYS, PAYMENTS, PRODUCTS, TEXT_NUMBERS } from "./products.js";
import { store } from "./store.js";

// A minus button, a number and a plus button
const stepper = (id, label, value, min) => `
  <div class="stepper">
    <button type="button" data-step="-1" aria-label="One less, ${label}">&minus;</button>
    <input id="${id}" type="number" inputmode="numeric" min="${min}" max="99" value="${value}" aria-label="Quantity, ${label}">
    <button type="button" data-step="1" aria-label="One more, ${label}">+</button>
  </div>`;

export let openAt, orderSet, showShop;

{
  const $ = id => document.getElementById(id);
  const cart = $("cart-form"), form = $("checkout-form");

  const choices = CHOICES;

  $("order-list").innerHTML = PRODUCTS.map(p => `
    <div class="order-product">
      <img src="${p.image}" alt="" width="1100" height="1100">
      <h3>${p.name}</h3>
      <div class="order-sizes">
        ${p.sizes.map((s, i) => `
          <div class="order-size">
            <span><b>${s.label}</b> ${s.amount}<br><span data-price="${p.id}-${i}"></span><small data-stock="${p.id}-${i}"></small></span>
            ${stepper(`order-${p.id}-${i}`, `${p.name} ${s.label}`, 0, 0)}
            <small class="in-set"></small>
          </div>`).join("")}
      </div>
    </div>`).join("");

  const online = PAYMENTS.map(p => p.name);
  const COMPLETE = "Complete order";
  $("pay-list").innerHTML = [...PAYMENTS, { name: "Cash", type: "" }].map(p => `
    <div>
      <label><input type="radio" name="pay" id="pay-${p.name.toLowerCase()}${p.type ? "" : "-choice"}" value="${p.name}"><b>${p.name}</b> <small>${p.type}</small></label>
      <p hidden></p>
    </div>`).join("");
  document.querySelectorAll(".accepts").forEach(e => {
    e.textContent = `Accepts ${new Intl.ListFormat("en-GB").format(online)}`;
  });

  const count = c => Math.min(99, Math.max(0, Math.round($(c.id).value) || 0));
  const chosen = () => choices.filter(c => count(c) > 0);
  const jars = n => `${n} ${n === 1 ? "jar" : "jars"}`;
  const total = () => choices.reduce((sum, c) => sum + count(c), 0);

  // How many of each jar are in the cart, by the id of its box
  const amounts = () => Object.fromEntries(choices.map(c => [c.id, count(c)]));
  const cost = () => costOf(amounts());

  // The Small jars that can still be added without changing the total
  const freeJars = () => {
    const have = amounts();
    return PRODUCTS.map(p => {
      let n = 0;
      while (have[smallId(p)] < shop.left(`${p.id}-0`)) {
        const more = { ...have, [smallId(p)]: have[smallId(p)] + 1 };
        if (costOf(more) !== costOf(have)) break;
        have[smallId(p)]++;
        n++;
      }
      return { p, n };
    }).filter(f => f.n);
  };

  const orderLines = () => linesOf(amounts());

  const radio = name => form.elements[name].value;
  const typed = id => $(id).value.trim();
  const way = () => radio("way");
  const accountOf = name => PAYMENTS.find(p => p.name === name);
  const account = () => accountOf(radio("pay"));

  // Delivery is free in Butuan City. Anywhere else a courier brings it for one fee, which
  // the customer pays together with the jars.
  const outside = () => way() === "Delivery" && radio("area") === "Outside";
  const fee = () => outside() && total() ? deliveryFee() : 0;
  const due = () => cost() + fee();
  // Within the city: today or tomorrow. If one of them is a closed day, the next open day.
  const cityDays = () => whenText(expectIn(dateIn(0)), dateIn(0));
  const whenNote = () => !radio("area") ? "" : outside()
    ? `We ship with ${mainCourier().name} for ${pesos(deliveryFee())}. After we confirm your order, we text you the date to expect it.`
    : `Expect it ${cityDays()}, while stock lasts. If it takes longer, we text you the new day.`;

  // attempt: the number and key of the order that is about to be sent, so that pressing the
  // button twice never makes two orders. last: the order that was sent, for "Thank you".
  let attempt = null, last = null;

  const make = (tag, ...inside) => {
    const e = document.createElement(tag);
    e.append(...inside);
    return e;
  };
  const tidy = text => text.replace(/ g\b/, "\u00a0g");
  const fillDetails = (list, details) => list.replaceChildren(...details.flatMap(([name, text]) => [make("dt", name), make("dd", text)]));

  /* ---- 1. The cart ---- */

  // The lines with "Remove"
  const fillCart = () => {
    const list = $("summary-list");
    // An unchanged list stays as it is, so that a press on "Remove" is never lost
    const now = JSON.stringify(orderLines());
    if (list.shown === now) return;
    list.shown = now;
    list.replaceChildren(...orderLines().map(l => {
      const row = make("li", make("b", `${l.n} x`), make("span", tidy(l.name)), make("span", pesos(l.price)));
      if (l.contents.length) {
        row.className = "set";
        row.append(make("ul", ...l.contents.map(c => make("li", tidy(c)))));
      }
      const button = make("button", "Remove");
      button.type = "button";
      button.className = "link";
      button.setAttribute("aria-label", `Remove ${l.n} x ${l.name}`);
      button.addEventListener("click", () => {
        const have = amounts();
        takeOut(`Removed ${l.n} x ${l.name}.`, Object.fromEntries(choices.map(c => [c.id, have[c.id] - (l.jars[c.id] || 0)])));
      });
      row.append(button);
      return row;
    }));
  };

  // The Merienda bundles, each with its own number, below the single jars
  const SETS = [
    ...PRODUCTS.map(p => ({
      id: p.id, title: `${BUNDLES.pair.name}: ${p.name.toLowerCase()}`, name: p.name, what: "2 Large, and 1 Small free",
      jars: { [largeId(p)]: 2, [smallId(p)]: 1 }
    })),
    { id: "large-trio", title: BUNDLES.trio.name, name: BUNDLES.trio.name, what: "1 Large jar of every product",
      jars: Object.fromEntries(PRODUCTS.map(p => [largeId(p), 1])) }
  ];
  $("set-list").innerHTML = SETS.map(s => `
    <div class="order-set">
      <img src="images/bundles/${s.id}.webp" alt="" width="1200" height="800">
      <div><h3>${s.name}</h3><p>${s.what}</p><p class="set-price"><strong></strong> <s></s> <span></span></p></div>
      ${stepper(`set-${s.id}`, s.title, 0, 0)}
      <p class="error" role="alert"></p>
    </div>`).join("");
  const setsIn = have => {
    const { trios, pairs } = bundlesOf(have);
    return Object.fromEntries(SETS.map((s, i) => [s.id, pairs[i] ?? trios]));
  };
  const NONE = Object.fromEntries(choices.map(c => [c.id, 0]));
  const showSets = () => {
    const sets = setsIn(amounts());
    const inSets = {};
    SETS.forEach((s, i) => {
      const n = sets[s.id], now = costOf({ ...NONE, ...s.jars });
      const full = choices.reduce((sum, c) => sum + (s.jars[c.id] || 0) * c.price, 0);
      $(`set-${s.id}`).value = n;
      const [price, old, saved] = $("set-list").children[i].querySelector(".set-price").children;
      price.textContent = pesos(now);
      old.textContent = pesos(full);
      saved.textContent = `You save ${pesos(full - now)}`;
      old.hidden = saved.hidden = full <= now;
      Object.entries(s.jars).forEach(([id, each]) => { inSets[id] = (inSets[id] || 0) + each * n; });
    });
    return inSets;
  };
  // Change the number of one bundle. Not more than there are jars for.
  const changeSet = (set, by) => {
    const have = amounts();
    const more = Object.fromEntries(choices.map(c => [c.id, have[c.id] + by * (set.jars[c.id] || 0)]));
    const error = $(`set-${set.id}`).closest(".order-set").querySelector(".error");
    error.textContent = "";
    if (by > 0 && choices.some(c => set.jars[c.id] && more[c.id] > shop.left(c.stock))) {
      error.textContent = "There are not enough jars left for more of this bundle.";
      update();
      return false;
    }
    setAmounts(more);
    undo = null;
    update();
    return true;
  };

  const setAmounts = have => choices.forEach(c => { $(c.id).value = have[c.id] || 0; });

  // What was taken out last. "Undo" brings it back until the next jar is added.
  let undo = null;
  const takeOut = (text, have) => {
    undo = { text, have: amounts() };
    setAmounts(have);
    update();
    cart.querySelector(".undo-note button").focus({ preventScroll: true });
  };
  cart.querySelector(".undo-note button").addEventListener("click", () => {
    setAmounts(undo.have);
    undo = null;
    update();
    $("clear-order").focus({ preventScroll: true });
  });
  // Clearing empties the jars only. The name, address and other details stay.
  $("clear-order").addEventListener("click", () => takeOut("Cart cleared.", {}));

  // What is wrong with the jars. "" if they can be ordered.
  const cartProblem = () => {
    if (!shop.open) return `We are not taking orders right now. ${shop.notice}`;
    if (!total()) return "Your cart is empty. Add at least one jar.";
    return chosen().filter(c => count(c) > shop.left(c.stock)).map(c => shop.left(c.stock)
      ? `Only ${jars(shop.left(c.stock))} of ${c.name.replace(/ jar$/, "")} left.`
      : `${c.name.replace(/ jar$/, "")} is sold out. Please take it out.`).join(" ");
  };
  cart.addEventListener("submit", e => {
    e.preventDefault();
    if (showCartProblem()) return;
    location.hash = "checkout";
  });
  const showCartProblem = () => {
    const problem = cartProblem();
    $("cart-status").textContent = problem;
    if (problem) $("cart-status").scrollIntoView({ block: "center" });
    return problem;
  };
  // Enter in a number box only takes over the number
  cart.addEventListener("keydown", e => {
    if (e.key !== "Enter" || !e.target.matches(".stepper input")) return;
    e.preventDefault();
    e.target.blur();
  });

  /* ---- The order beside the checkout and on the "Thank you" page ---- */

  const imageOf = l => {
    const ids = Object.keys(l.jars);
    const product = PRODUCTS.find(p => ids[0].startsWith(`order-${p.id}-`));
    return l.contents.length ? `images/bundles/${ids.length === PRODUCTS.length ? "large-trio" : product.id}.webp` : product.image;
  };
  // Everything about the order that both pages show, also after the prices change
  const orderNow = () => ({
    lines: orderLines().map(l => ({ n: l.n, name: l.name, price: l.price, contents: l.contents, image: imageOf(l) })),
    jars: total(), cost: cost(), total: due(),
    delivery: way() === "Pick-up" ? "Pick-up, free" : !radio("area") ? "Not chosen yet" : fee() ? pesos(fee()) : "Free"
  });
  const fillSide = (side, o) => {
    const now = JSON.stringify(o);
    if (side.shown === now) return;
    side.shown = now;
    side.querySelector(".side-toggle b").textContent = pesos(o.total);
    side.querySelector(".side-list").replaceChildren(...o.lines.map(l => {
      const image = Object.assign(make("img"), { src: l.image, alt: "", width: 64, height: 64 });
      const thumb = make("div", image, make("span", l.n)), text = make("div", tidy(l.name));
      thumb.className = "thumb";
      thumb.lastChild.setAttribute("aria-label", `${l.n} of`);
      if (l.contents.length) text.append(make("ul", ...l.contents.map(c => make("li", tidy(c)))));
      return make("li", thumb, text, make("b", pesos(l.price)));
    }));
    const rows = side.querySelector(".side-rows");
    fillDetails(rows, [[`Subtotal, ${jars(o.jars)}`, pesos(o.cost)], ["Delivery", o.delivery], ["Total", pesos(o.total)]]);
    [...rows.children].slice(-2).forEach(e => { e.className = "sum"; });
  };
  document.querySelectorAll(".side-toggle").forEach(b => b.addEventListener("click", () => {
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", open);
    b.firstElementChild.textContent = `${open ? "Hide" : "Show"} order summary`;
  }));

  /* ---- Redraw everything that depends on the quantities or on a choice ---- */

  const update = () => {
    const n = total();
    fillCart();
    $("summary-total").replaceChildren(...(n ? [make("span", `Subtotal, ${jars(n)}`), make("span", pesos(cost()))] : ["No jars yet."]));
    $("bar-total").textContent = n ? `${jars(n)}, ${pesos(cost())}` : "No jars yet";
    $("cart-hint").hidden = !n;
    if ($("cart-status").textContent) $("cart-status").textContent = cartProblem();
    const note = cart.querySelector(".undo-note");
    note.hidden = !undo;
    note.firstElementChild.textContent = undo?.text || "";
    const inSets = showSets();
    choices.forEach(c => {
      const bundled = inSets[c.id] || 0;
      $(c.id).closest(".order-size").querySelector(".in-set").textContent = bundled ? `${bundled} in your bundle` : "";
    });
    $("clear-order").hidden = !n;
    $("order-count").textContent = n || "";
    $("shop-bar").hidden = !n;
    $("shop-total").textContent = `${jars(n)}, ${pesos(cost())}`;
    const free = freeJars();
    const freeNow = free.map(f => f.p.id + f.n).join();
    if ($("free-jars").shown !== freeNow) $("free-jars").replaceChildren(...free.map(({ p, n }) => {
      const button = make("button", `Complete your Merienda bundle: add ${n} free Small ${n === 1 ? "jar" : "jars"} of ${p.name.toLowerCase()}`);
      button.type = "button";
      button.addEventListener("click", () => {
        $(smallId(p)).value = count({ id: smallId(p) }) + n;
        undo = null;
        update();
        ($("free-jars").querySelector("button") || cart.querySelector(".summary .go-checkout")).focus({ preventScroll: true });
      });
      return button;
    }));
    $("free-jars").shown = freeNow;
    $("unpaid").hidden = !(last && accountOf(last.pay) && !last.reference);
    if (last) $("unpaid").querySelector("b").textContent = last.number;

    // Checkout
    $("pickup-note").hidden = way() !== "Pick-up";
    $("delivery-fields").hidden = way() !== "Delivery";
    $("address-fields").hidden = !radio("area");
    $("address-fields").classList.toggle("outside", outside());
    $("day-field").hidden = way() !== "Pick-up";
    const when = whenNote();
    if ($("when-note").textContent !== when) $("when-note").textContent = when;
    $("when-note").hidden = !when;
    // Cash is only for orders that the customer picks up
    const cash = $("pay-cash-choice");
    cash.disabled = way() === "Delivery";
    if (cash.disabled) cash.checked = false;
    $("pay-note").textContent = cash.disabled ? "Cash is only for pick-up. For delivery, please pay with an e-wallet." : "";
    cash.parentElement.querySelector("small").textContent = way() === "Pick-up" ? "When you pick it up" : "Only for pick-up";
    // The chosen way to pay says what happens after the button
    $("pay-list").querySelectorAll("input").forEach(b => {
      const text = b.closest("div").querySelector("p"), app = accountOf(b.value);
      text.hidden = !b.checked;
      text.textContent = app
        ? `After you press “${COMPLETE}”, we show you the ${app.name} ${app.qr ? "QR code and " : ""}number for paying ${pesos(due())}.`
        : `Please prepare ${pesos(due())}, the exact amount if you can.`;
    });
    if (n) fillSide($("checkout-side"), orderNow());
    $("checkout-total").replaceChildren(make("span", "Total"), make("span", pesos(due())));
    if (!$("text-way").hidden) fillText();
    save();
  };

  // From the first page: open the cart at one product, or with a bundle in it.
  // A bundle that is already in it is not added twice. Its number can be changed there.
  let wanted = null;
  // The list that the customer came for is on top: the single jars or the bundles
  const putFirst = id => $("part-jars").prepend($(id));
  openAt = product => {
    putFirst("jar-part");
    wanted = $("order-list").children[PRODUCTS.findIndex(p => p.id === product)];
  };
  orderSet = id => {
    const set = SETS.find(s => s.id === id);
    if (!setsIn(amounts())[id] && !changeSet(set, 1)) {
      $("shop-status").textContent = `There are not enough jars left to add ${set.title}.`;
      return;
    }
    $("shop-status").textContent = "";
    putFirst("bundle-part");
    wanted = $(`set-${id}`).closest(".order-set");
    location.hash = "order";
  };

  // The minus and plus buttons
  document.addEventListener("click", e => {
    const button = e.target.closest("[data-step]");
    if (!button) return;
    const box = button.parentElement.querySelector("input");
    box.value = Number(box.value) + Number(button.dataset.step);
    box.dispatchEvent(new Event("change", { bubbles: true }));
  });
  document.addEventListener("change", e => {
    const box = e.target;
    if (box.closest?.(".stepper")) box.value = Math.min(box.max, Math.max(box.min, Math.round(box.value) || 0));
    const set = SETS.find(s => box.id === `set-${s.id}`);
    if (set) return void changeSet(set, box.value - setsIn(amounts())[set.id]);
    if (!cart.contains(box) && !form.contains(box)) return;
    if (cart.contains(box)) undo = null;
    update();
    if (checked) check();
  }, true);
  cart.addEventListener("input", e => {
    // A typed number counts right away. Otherwise the page would move when the customer
    // presses the next button, and that press would miss.
    if (!choices.some(c => c.id === e.target.id) || !count(e.target)) return;
    undo = null;
    update();
  });
  // A message goes away while the customer types, and not when the box loses the cursor.
  // Otherwise the page would move under the next press.
  form.addEventListener("input", () => {
    if (checked) check();
    if (!$("text-way").hidden) fillText();
    save();
  });

  /* ---- 2. Checkout ---- */

  // What is still missing: [where the message goes, what to focus, message]
  const problems = () => {
    const empty = id => !typed(id);
    const list = [];
    if (empty("customer")) list.push(["customer", "customer", "Enter your name."]);
    if (!/^(09|\+?639)\d{9}$/.test($("mobile").value.replace(/[\s()-]/g, "")))
      list.push(["mobile", "mobile", "Enter an 11-digit mobile number that starts with 09."]);
    if (!way()) list.push(["way", "way-delivery", "Choose delivery or pick-up."]);
    if (way() === "Delivery") {
      if (!radio("area")) list.push(["area", "area-butuan", "Choose where we deliver."]);
      else {
        if (outside() && empty("province")) list.push(["province", "province", "Choose the province."]);
        if (outside() && empty("city")) list.push(["city", "city", "Enter the city or town."]);
        if (empty("street")) list.push(["street", "street", "Enter the house number and street."]);
        if (!outside() && empty("barangay")) list.push(["barangay", "barangay", "Choose the barangay."]);
        if (outside() && empty("far-barangay")) list.push(["far-barangay", "far-barangay", "Enter the barangay."]);
      }
    }
    if (way() === "Pick-up" && (empty("day") || $("day").value < dateIn(DAYS.first))) list.push(["day", "day", "Choose a day from the list."]);
    if (!radio("pay")) list.push(["pay", "pay-" + online[0].toLowerCase(), "Choose how you will pay."]);
    return list;
  };

  // After the first press of the button, the messages follow every change
  let checked = false;
  const check = () => {
    clearErrors();
    const list = problems();
    list.forEach(([place, focus, message]) => {
      $(place + "-error").textContent = message;
      $(focus).setAttribute("aria-invalid", "true");
    });
    $("place-status").textContent = !list.length ? "" : `${list.length} ${list.length === 1 ? "thing is" : "things are"} still missing. Look for the red text.`;
    return list;
  };
  const clearErrors = () => {
    form.querySelectorAll(".error").forEach(e => e.textContent = "");
    form.querySelectorAll("[aria-invalid]").forEach(e => e.removeAttribute("aria-invalid"));
  };

  const address = () => (outside() ? ["street", "far-barangay", "city", "province"] : ["street", "barangay"])
    .map(typed).concat(outside() ? [] : "Butuan City").join(", ");

  // The days in words that stay true when the page is read later: "Wed, Dec 30 or Thu, Dec 31"
  const cityDates = () => {
    const { from, to } = expectIn(dateIn(0));
    return [...new Set([from, to])].map(day => dayText(day).replace(/, \d{4}$/, "")).join(" or ");
  };

  // [name, value] pairs for the "Thank you" page and the text
  const details = short => [
    ["Name", typed("customer")],
    ["Mobile", typed("mobile")],
    [way(), way() === "Pick-up" ? dayText(typed("day"), !short)
      : outside() ? `By ${mainCourier().name}. We text you the date to expect it`
      : `Within Butuan City, ${cityDates()}, while stock lasts`],
    way() === "Delivery" ? ["Address", address()] : ["Pick up at", "Doongan, Butuan City"],
    ["Payment", account() ? account().name : "Cash at pick-up"],
    ...(typed("notes") ? [["Notes", typed("notes")]] : [])
  ];

  let sending = false;
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (sending) return;
    if (cartProblem()) {
      location.hash = "order";
      return void setTimeout(showCartProblem, 50);
    }
    checked = true;
    const list = check();
    const status = $("place-status");
    if (list.length) {
      const [, focus] = list[0];
      $(focus).focus({ preventScroll: true });
      $(focus).closest("div, section").scrollIntoView({ block: "center" });
      return;
    }
    sending = true;
    $("complete").textContent = "Sending your order…";
    const now = new Date();
    // Letters at the end, because two customers can get the same number
    if (!attempt) {
      const number = newNumber(now);
      attempt = { number, key: `${number}-${Math.random().toString(36).slice(2, 8)}` };
      save();
    }
    const items = chosen().map(c => [c.stock, count(c)]);
    const { lines, total: price, jars: n, weight: grams } = priceOf(items);
    const order = {
      number: attempt.number, placed: now.getTime(), changed: 0,
      name: typed("customer"), mobile: typed("mobile"), way: way(), day: way() === "Pick-up" ? typed("day") : "",
      outside: outside(), address: way() === "Delivery" ? address() : "",
      ...(outside() ? { province: typed("province"), courier: mainCourier().name, weight: grams, fee: fee() } : {}),
      pay: radio("pay"), reference: "", notes: typed("notes"),
      items, lines, total: price, jars: n
    };
    try {
      if (!(await store.ready).canOrder) {
        showTextWay("We can't take orders on this page right now. Please text yours to us.");
      } else {
        await store.placeOrder(attempt.key, order);
        finish(true);
      }
    } catch (error) {
      // The order reached the shop the first time, and only the answer got lost
      if (error?.code === "started") finish(true);
      // The prices, stock or open days changed after the page was opened
      else if (error?.code === "changed") status.textContent = `${error.message}, so your order is not sent yet. Check the new total and press “${COMPLETE}” again.`;
      else showTextWay(!["order", "many", "key", "nodatabase"].includes(error?.code)
        ? "We could not reach the shop, so your order is not sent. Check your internet and press the button again, or text the order."
        : "We could not take your order here. Please text it to us instead.");
    }
    sending = false;
    $("complete").textContent = COMPLETE;
  });

  // The order was sent. It moves to the "Thank you" page, and the cart is empty again.
  const finish = placed => {
    last = {
      ...orderNow(), number: attempt.number, key: attempt.key, placed, time: Date.now(), reference: "",
      name: typed("customer"), mobile: typed("mobile"), pay: radio("pay"), way: way(), details: details(),
      arrives: way() !== "Delivery" ? "" : outside() ? `That text also says when ${mainCourier().name} should bring it.` : `Expect it ${cityDates()}, while stock lasts.`
    };
    attempt = null;
    undo = null;
    checked = false;
    form.reset();
    clearErrors();
    setAmounts({});
    $("text-way").hidden = true;
    $("reference").value = "";
    $("reference-error").textContent = $("reference-status").textContent = "";
    putFirst("jar-part");
    update();
    fillThanks();
    // The Back button goes to the empty cart and not to the finished checkout
    try { history.replaceState(null, "", "#order"); } catch {}
    location.hash = "thank-you";
  };

  /* ---- If the order can't be sent from this page, the customer can text it ---- */

  // Only plain letters, because a peso sign makes a text message cost more
  const orderText = () => [
    `ITANG order ${attempt.number}`,
    ...orderLines().flatMap(l => [`${l.n} x ${l.name}: ${pesos(l.price)}`, ...l.contents.map(c => `- ${c}`)]),
    ...(fee() ? [`Delivery fee: ${pesos(fee())}`] : []),
    `Total: ${pesos(due())} for ${jars(total())}${fee() ? " with delivery" : ""}`,
    ...details(true).map(([name, text]) => `${name}: ${text}${name === "Payment" && account() ? ", not paid yet" : ""}`)
  ].join("\n").replaceAll("₱", "P");

  // iPhones and iPads want "&" before the message, other devices want "?"
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const international = number => "+63" + number.slice(1);
  const textLink = (number, text) => `sms:${international(number)}${apple ? "&" : "?"}body=${encodeURIComponent(text)}`;

  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  const fillText = () => {
    if (!attempt) return;
    const text = orderText();
    if ($("order-text").value !== text) {
      $("order-text").value = text;
      $("order-text").rows = text.split("\n").length + 2;
      $("copy-status").textContent = "";
    }
    const [number, backup] = TEXT_NUMBERS;
    $("text-order").href = textLink(number, text);
    $("text-first").textContent = number;
    $("text-second").href = textLink(backup, text);
    $("text-second").textContent = `Use ${backup} instead`;
    const code = qrcode(0, "L");
    // Some cameras misread letters such as ñ, so the code has plain letters only
    code.addData(`SMSTO:${international(number)}:${text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`);
    code.make();
    $("text-qr").innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  };
  const showTextWay = why => {
    $("place-status").textContent = why;
    $("text-way").hidden = false;
    fillText();
    $("place-status").scrollIntoView({ block: "center" });
  };
  $("sent-yes").addEventListener("click", () => {
    if (problems().length || cartProblem()) return void form.requestSubmit();
    finish(false);
  });

  const copy = async (text, status, done, byHand) => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = done;
    } catch {
      status.textContent = byHand();
    }
  };
  $("copy-order").addEventListener("click", () => copy($("order-text").value, $("copy-status"),
    `Copied. Paste it in a text message to ${TEXT_NUMBERS[0]}.`, () => {
      $("text-details").open = true;
      $("order-text").select();
      return "Copying is blocked here. The text is selected below, so copy it by hand.";
    }));
  $("copy-number").addEventListener("click", () => copy($("pay-number").textContent, $("number-status"),
    "Number copied.", () => {
      getSelection().selectAllChildren($("pay-number"));
      return "Copying is blocked here. The number is selected, so copy it by hand.";
    }));

  /* ---- 3. "Thank you", with the payment ---- */

  const fillThanks = () => {
    if (!last) return;
    const app = accountOf(last.pay);
    $("thanks-number").textContent = `Order ${last.number}`;
    $("thanks-title").textContent = `Thank you, ${last.name}!`;
    $("thanks-lead").textContent = `${last.placed ? "Your order is placed." : "Your order is sent."} We will text ${last.mobile} to confirm it. ${last.arrives}`.trim();
    fillSide($("thanks-side"), Object.fromEntries(["lines", "jars", "cost", "total", "delivery"].map(k => [k, last[k]])));
    fillDetails($("thanks-details"), last.details.map(([name, text]) =>
      [name, name === "Payment" && app ? `${text}, ${last.reference ? `reference ${last.reference}` : "not paid yet"}` : text]));

    const amount = pesos(last.total), done = Boolean(last.reference);
    $("pay-title").textContent = !app ? `Pay ${amount} in cash` : done ? "Payment sent" : `Pay ${amount} with ${app.name}`;
    $("pay-account").hidden = !app || done;
    $("reference-field").hidden = !app || done || !last.placed;
    $("pay-text").textContent = !app
      ? `Pay when you pick up your order at 📍 Doongan, Butuan City. Show order number ${last.number}.`
      : done ? `We have your reference number, ${last.reference}, and will check the payment.`
      : last.placed ? "" : `After you pay, text us the reference number and your order number, ${last.number}.`;
    if (!app) return;
    $("thank-you").querySelectorAll(".app").forEach(e => { e.textContent = app.name; });
    $("pay-amount").textContent = amount;
    $("pay-number").textContent = app.number;
    // The account name and the QR code show once the business has added them
    $("pay-owner").textContent = app.owner;
    $("pay-owner").hidden = $("pay-owner-label").hidden = !app.owner;
    $("pay-qr").hidden = $("pay-scan").hidden = !app.qr;
    $("pay-copy").classList.toggle("for-touch", Boolean(app.qr));
    if (app.qr) Object.assign($("pay-qr"), { src: app.qr, alt: `QR code for ${app.name} ${app.number}` });
    $("reference").inputMode = app.digits ? "numeric" : "text";
    $("reference-hint").textContent = `${app.name} shows it after you pay. ${app.digits ? "It has numbers only." : "It has letters or numbers."}`;
  };

  const showReferenceError = text => {
    $("reference-error").textContent = text;
    if (text) $("reference").setAttribute("aria-invalid", "true");
    else $("reference").removeAttribute("aria-invalid");
  };
  $("reference").addEventListener("input", () => showReferenceError(""));
  $("reference").addEventListener("keydown", e => { if (e.key === "Enter") $("send-reference").click(); });
  $("send-reference").addEventListener("click", async () => {
    if (sending) return;
    const app = accountOf(last.pay), number = $("reference").value.replace(/\s/g, "");
    const ok = app.digits ? /^\d{6,}$/.test(number) : /^(?=.*\d)[a-z\d]{6,}$/i.test(number);
    showReferenceError(ok ? "" : !number ? `Type the number that ${app.name} shows after you pay.`
      : `Check the number in ${app.name} and type it again. ${app.digits ? "It has numbers only, 6 or more." : "It has 6 or more letters and numbers."}`);
    if (!ok) return $("reference").focus();
    sending = true;
    $("reference-status").textContent = "Sending the reference number…";
    try {
      await store.sendReference(last.key, number);
      last.reference = number;
      $("reference-status").textContent = "";
      update();
      fillThanks();
      $("pay-box").scrollIntoView({ block: "center" });
    } catch {
      $("reference-status").textContent = "That was not sent. Check your internet and try again, or text us the number.";
    }
    sending = false;
  });

  /* ---- Which page shows. Any address that is not in the list shows the shop. ---- */

  const PAGES = { "#order": "order", "#checkout": "checkout", "#thank-you": "thank-you" };
  const VIEWS = ["shop", "order", "checkout", "thank-you"];
  const route = () => {
    // No checkout without jars, and no thanks without an order
    if ((location.hash === "#checkout" && cartProblem()) || (location.hash === "#thank-you" && !last)) {
      try { history.replaceState(null, "", "#order"); } catch {}
    }
    const view = PAGES[location.hash] || "shop";
    if ($(view).hidden || !document.body.dataset.view) {
      document.body.dataset.view = view;
      VIEWS.forEach(id => { $(id).hidden = id !== view; });
      const target = location.hash.length > 1 && $(location.hash.slice(1));
      if (view === "shop" && target) target.scrollIntoView({ behavior: "instant" });
      else scrollTo({ top: 0, behavior: "instant" });
      if (view === "thank-you") $("thanks-title").focus({ preventScroll: true });
    }
    if (view === "order" && wanted) {
      const row = wanted;
      // The page starts at the top, and moves only if the product would be below the screen
      const below = () => row.getBoundingClientRect().bottom > innerHeight - 90;
      if (below()) $("part-jars").scrollIntoView({ behavior: "instant" });
      if (below()) row.scrollIntoView({ behavior: "instant" });
      row.classList.add("wanted");
      setTimeout(() => row.classList.remove("wanted"), 2500);
    }
    wanted = null;
  };
  addEventListener("hashchange", route);

  // The summary stays in view. When it is taller than the window, its bottom with the button stays in view.
  const summary = cart.querySelector(".summary");
  const stick = () => summary.style.setProperty("--stick", `${Math.min(126, innerHeight - summary.offsetHeight - 16)}px`);
  new ResizeObserver(stick).observe(summary);
  addEventListener("resize", stick);

  // The bar on small screens steps aside once the button of the summary is reached
  new IntersectionObserver(([entry]) => cart.classList.toggle("summary-seen", entry.isIntersecting), { root: document, rootMargin: "99999px 0px 0px" })
    .observe(cart.querySelector(".summary .go-checkout"));

  // The lists of provinces, barangays and pick-up days. Each day has the form 2026-12-30 as its value.
  const dateAfter = days => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  };
  const isoOf = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const dateIn = days => isoOf(dateAfter(days));
  $("province").append(new Option("Choose a province", ""), ...PROVINCES.map(p => new Option(p, p)));
  $("barangay").append(new Option("Choose a barangay", ""), ...BARANGAYS.map(b => new Option(b, b)));
  const fillDays = () => {
    const days = [];
    for (let i = DAYS.first; i <= DAYS.last; i++) if (!DAYS.closed.includes(dateAfter(i).getDay())) days.push(i);
    const now = days.map(dateIn).join();
    if ($("day").shown === now) return;
    $("day").shown = now;
    const old = $("day").value;
    $("day").replaceChildren(new Option("Choose a day", ""), ...days.map(i =>
      new Option(dateAfter(i).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" }), dateIn(i))));
    $("day").value = days.map(dateIn).includes(old) ? old : "";
    $("day-rule").textContent = `Choose from ${["today", "tomorrow"][DAYS.first] || `${DAYS.first} days from now`} up to ${DAYS.last} days ahead.`;
  };
  fillDays();

  // What the team sets on the admin page: prices, stock, delivery fee, days, and whether the shop is open
  showShop = () => {
    PRODUCTS.forEach(p => p.sizes.forEach((s, i) => {
      const id = `${p.id}-${i}`;
      const left = shop.left(id);
      document.querySelectorAll(`[data-price="${id}"]`).forEach(e => { e.textContent = pesos(s.price); });
      document.querySelectorAll(`[data-stock="${id}"]`).forEach(e => {
        e.textContent = left === 0 ? "Sold out" : left <= 5 ? `Only ${left} left` : "";
      });
    }));
    $("shop-notice").hidden = shop.open && !shop.notice;
    $("shop-notice").textContent = `${shop.open ? "" : "We are not taking orders right now. "}${shop.notice}`;
    fillDays();
    document.querySelectorAll("[data-courier]").forEach(e => { e.textContent = mainCourier().name; });
    document.querySelectorAll("[data-fee]").forEach(e => { e.textContent = pesos(deliveryFee()); });
    update();
    fillThanks();
  };
  shop.onChange.push(() => showShop());

  // The order is kept on this device, so a refresh or a trip to the e-wallet app loses
  // nothing. After three days only the jars come back, not the name and address.
  const TYPED = ["street", "barangay", "far-barangay", "city", "day", "customer", "mobile", "notes", "province"];
  const state = () => ({
    jars: amounts(),
    radios: ["way", "area", "pay"].map(radio),
    fields: Object.fromEntries(TYPED.map(id => [id, $(id).value])),
    attempt, last, time: Date.now()
  });
  let restored = false;
  const save = () => {
    if (!restored) return;
    try { localStorage.setItem("itang-my-order", JSON.stringify(state())); } catch {}
  };
  const restore = old => {
    // An order that an older version of this page already sent does not come back
    if (old?.jars && !old.after?.sent) choices.forEach(c => { $(c.id).value = Math.min(99, Math.max(0, Math.round(old.jars[c.id]) || 0)); });
    const recent = time => Date.now() - time < 3 * 24 * 3600 * 1000;
    if (old && recent(old.time)) {
      ["way", "area", "pay"].forEach((name, i) => form.querySelectorAll(`[name=${name}]`).forEach(r => { r.checked = r.value === old.radios?.[i]; }));
      TYPED.forEach(id => { $(id).value = old.fields?.[id] ?? ""; });
      attempt = old.attempt || null;
    }
    last = old?.last && recent(old.last.time) ? old.last : null;
    restored = true;
    if (Object.values(setsIn(amounts())).some(Boolean)) putFirst("bundle-part");
    update();
    fillThanks();
  };
  let old = null;
  try {
    // Tablea was spelled tablia before
    old = JSON.parse((localStorage.getItem("itang-my-order") || "null").replaceAll("tablia", "tablea"));
    // Left by older versions of this page
    ["itang-order", "itang-order-page"].forEach(name => localStorage.removeItem(name));
  } catch {}
  restore(old);
  addEventListener("DOMContentLoaded", route);
}
