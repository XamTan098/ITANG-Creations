// The order: how many jars of each product and size, plus the order page itself.
// Steps 1 to 4 are the form. Steps 5 and 6, paying and sending the order, are in the panel.
// script.js uses pesos(), small(), large(), stepper(), addToOrder(), addBundle() and showShop().
// Prices come from common.js, and orders are sent with store.js.
import { bundlesOf, CHOICES, costOf, dayText, linesOf, newNumber, pesos, priceOf, shop, smallId } from "./common.js";
import { areaOf, courierFee, expectIn, kilos, mainCourier, PROVINCES, whenText } from "./delivery.js";
import { BARANGAYS, BUNDLES, DAYS, PAYMENTS, PRODUCTS, TEXT_NUMBERS } from "./products.js";
import { store } from "./store.js";

// A minus button, a number and a plus button
export const stepper = (id, label, value, min) => `
  <div class="stepper">
    <button type="button" data-step="-1" aria-label="One less, ${label}">&minus;</button>
    <input id="${id}" type="number" inputmode="numeric" min="${min}" max="99" value="${value}" aria-label="Quantity, ${label}">
    <button type="button" data-step="1" aria-label="One more, ${label}">+</button>
  </div>`;

export let addToOrder, addBundle, showShop;

{
  const $ = id => document.getElementById(id);
  const form = $("order-form");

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
          </div>`).join("")}
      </div>
    </div>`).join("");

  const online = PAYMENTS.map(p => p.name);
  $("pay-list").innerHTML = [...PAYMENTS, { name: "Cash", type: "" }].map(p => `
    <label><input type="radio" name="pay" id="pay-${p.name.toLowerCase()}${p.type ? "" : "-choice"}" value="${p.name}"><span><b>${p.name}</b> <small>${p.type}</small></span></label>`).join("");
  document.querySelectorAll(".accepts").forEach(e => {
    e.textContent = `Accepts ${new Intl.ListFormat("en-GB").format([...online, "cash"])}`;
  });

  const count = c => Math.min(99, Math.max(0, Math.round($(c.id).value) || 0));
  const chosen = () => choices.filter(c => count(c) > 0);
  const jars = n => `${n} ${n === 1 ? "jar" : "jars"}`;
  const inWords = jars;
  const total = () => choices.reduce((sum, c) => sum + count(c), 0);

  // How many of each jar are in the order, by the id of its box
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
  const way = () => radio("way");
  const account = () => PAYMENTS.find(p => p.name === radio("pay"));

  // Delivery is free in Butuan City. Anywhere else a courier brings it, and the customer
  // pays the fee of the courier together with the jars.
  const outside = () => way() === "Delivery" && radio("area") === "Outside";
  const weight = () => priceOf(chosen().map(c => [c.stock, count(c)])).weight;
  const fee = () => outside() ? courierFee(weight(), areaOf($("province").value)) : 0;
  const due = () => cost() + fee();
  const feeNote = () => way() !== "Delivery" || !radio("area") ? ""
    : !outside() ? "Delivery is free within Butuan City."
    : fee() ? "" : "Choose your province to see the delivery fee.";
  // Within the city: today or tomorrow. If one of them is a closed day, the next open day.
  const cityDays = () => whenText(expectIn(dateIn(0)), dateIn(0));
  const whenNote = () => !radio("area") ? "" : outside()
    ? `We ship with ${mainCourier().name}. After we confirm your order, we text you the date to expect it.`
    : `Expect it ${cityDays()}, while stock lasts. If it takes longer, we text you the new day.`;

  // What happens after the form: the number of the order, whether it was sent (placed here,
  // or texted), whether the customer pays later, and whether the order changed after it was sent
  let after = {};

  // With an e-wallet the customer pays first and sends the reference number with the
  // order. With cash the order comes first.
  const payFirst = () => !radio("pay") || Boolean(account());
  const reference = () => $("reference").value.replace(/\s/g, "");
  const referenceOk = () => account()?.digits ? /^\d{6,}$/.test(reference()) : /^(?=.*\d)[a-z\d]{6,}$/i.test(reference());
  const paid = () => Boolean(account()) && referenceOk();

  // "3 jars" on the left, the price on the right. With a delivery fee, the jars and the
  // fee are above the total.
  const fillTotal = (line, fees) => {
    const row = (name, price) => make("p", make("span", name), make("span", pesos(price)));
    line.replaceChildren(make("span", fee() ? "Total" : jars(total())), make("span", pesos(due())));
    fees.hidden = !fee();
    fees.replaceChildren(...(fee() ? [row(jars(total()), cost()),
      row(`${mainCourier().name} to ${$("province").value}, ${kilos(weight())}`, fee())] : []));
  };

  const make = (tag, ...inside) => {
    const e = document.createElement(tag);
    e.append(...inside);
    return e;
  };
  const fillList = (list, removable) => {
    // An unchanged list stays as it is, so that a press on "Remove" is never lost
    const now = JSON.stringify(orderLines());
    if (list.shown === now) return;
    list.shown = now;
    const tidy = text => text.replace(/ g\b/, "\u00a0g");
    list.replaceChildren(...orderLines().map(l => {
      const row = make("li", make("b", `${l.n} x`), make("span", tidy(l.name)), make("span", pesos(l.price)));
      if (l.contents.length) {
        row.className = "set";
        row.append(make("ul", ...l.contents.map(c => make("li", tidy(c)))));
      }
      if (removable) {
        const button = make("button", "Remove");
        button.type = "button";
        button.className = "link";
        button.setAttribute("aria-label", `Remove ${l.n} x ${l.name}`);
        button.addEventListener("click", () => {
          const have = amounts();
          takeOut(`Removed ${l.n} x ${l.name}.`, Object.fromEntries(choices.map(c => [c.id, have[c.id] - (l.jars[c.id] || 0)])));
        });
        row.append(button);
      }
      return row;
    }));
  };

  const setAmounts = have => choices.forEach(c => { $(c.id).value = have[c.id] || 0; });

  // What was taken out last. "Undo" brings it back until the next jar is added.
  let undo = null;
  let last = {};
  const takeOut = (text, have) => {
    undo = { text, have: amounts() };
    setAmounts(have);
    orderChanged();
    [...form.querySelectorAll(".undo-note button")].find(b => b.offsetParent)?.focus({ preventScroll: true });
  };
  form.querySelectorAll(".undo-note button").forEach(b => b.addEventListener("click", () => {
    setAmounts(undo.have);
    undo = null;
    orderChanged();
    $("part-jars").querySelector("input:not([hidden] *)")?.focus({ preventScroll: true });
  }));

  // Step 1 lists only the jars in the order. While picking, it lists every jar.
  let picking = false;
  $("add-jar").addEventListener("click", () => {
    picking = !picking;
    update();
    $("part-jars").scrollIntoView();
  });

  // The steps of the form, and the places where their errors show
  const steps = [
    { id: "jars", name: "Jars", places: ["order-list"] },
    { id: "way", name: "Delivery or pick-up", places: ["way", "area", "province", "city", "far-barangay", "street", "barangay", "day"] },
    { id: "pay", name: "Payment choice", places: ["pay"] },
    { id: "details", name: "Your details", places: ["customer", "mobile"] }
  ];
  $("checklist").innerHTML = steps.map((s, i) => `
    <li><button type="button" data-step-id="${s.id}"><span class="mark" aria-hidden="true">${i + 1}</span> <span>${s.name}<span class="hidden-text"></span></span></button></li>`).join("")
    + [5, 6].map(n => `
    <li class="later"><span class="mark" aria-hidden="true">${n}</span> <span></span></li>`).join("");
  $("checklist").addEventListener("click", e => {
    const button = e.target.closest("button");
    if (button) goTo(button.dataset.stepId);
  });

  // Bring a step to the top of the screen and put the cursor on what it still needs
  const goTo = id => {
    const step = steps.find(s => s.id === id);
    const missing = problems().find(([place]) => step.places.includes(place));
    if (id === "jars" && missing) picking = true;
    $(`part-${id}`).scrollIntoView();
    (missing ? $(missing[1]) : $(`part-${id}`).querySelector("input:not([hidden] *)")).focus({ preventScroll: true });
  };

  // Tick the finished steps, here, in the summary and in the bar on small screens
  const showProgress = () => {
    const missing = problems().map(([place]) => place);
    const left = steps.filter((s, i) => {
      const ready = !s.places.some(place => missing.includes(place));
      $(`part-${s.id}`).querySelector(".done-mark").hidden = !ready;
      const button = $("checklist").children[i].firstElementChild;
      button.classList.toggle("ready", ready);
      button.querySelector(".mark").textContent = ready ? "✓" : i + 1;
      button.querySelector(".hidden-text").textContent = ready ? ", done" : ", not done yet";
      return !ready;
    });
    const app = account();
    const payStep = { name: app ? `Pay with ${app.name}` : radio("pay") ? "Pay in cash" : "Pay", done: paid() };
    const textStep = { name: "Send us your order", done: Boolean(after.sent) };
    const lastSteps = payFirst() ? [payStep, textStep] : [textStep, payStep];
    lastSteps.forEach((s, i) => {
      const row = $("checklist").children[steps.length + i];
      row.classList.toggle("ready", s.done);
      row.firstElementChild.textContent = s.done ? "✓" : steps.length + i + 1;
      row.lastElementChild.textContent = s.name;
    });
    const done = steps.length - left.length + lastSteps.filter(s => s.done).length;
    form.classList.toggle("ready", !left.length);
    $("bar-total").textContent = total() ? `${jars(total())}, ${pesos(due())}` : "No jars yet";
    $("bar-steps").textContent = `${done} of ${steps.length + 2} steps done`;
    $("finalize-status").textContent = "";
    // Safari drops a press when the text under the finger is replaced, so replace it only if it differs
    const label = after.sent ? "See my receipt" : "Finalize order";
    form.querySelectorAll(".finalize").forEach(b => { if (b.textContent !== label) b.textContent = label; });
  };

  // Redraw everything that depends on the quantities or on a choice
  const update = () => {
    const n = total();
    if (!n) picking = true;
    fillList($("summary-list"), true);
    if (n) fillTotal($("summary-total"), $("summary-fees"));
    else {
      $("summary-total").textContent = "No jars yet.";
      $("summary-fees").hidden = true;
    }
    form.querySelectorAll(".undo-note").forEach(note => {
      note.hidden = !undo;
      note.firstElementChild.textContent = undo?.text || "";
    });
    choices.forEach(c => { $(c.id).closest(".order-size").hidden = !picking && !count(c); });
    $("order-list").querySelectorAll(".order-product").forEach(row => {
      row.hidden = !row.querySelector(".order-size:not([hidden])");
    });
    $("add-jar").hidden = !n;
    $("add-jar").textContent = picking ? "Done choosing jars" : "Add another jar";
    $("clear-order").hidden = !n;
    $("order-count").textContent = n || "";
    $("shop-bar").hidden = !n;
    $("shop-total").textContent = `${jars(n)}, ${pesos(due())}`;
    const { off } = bundlesOf(amounts());
    const free = freeJars();
    $("bundle-note").textContent = free.length
      ? `Your Merienda bundle comes with ${free.map(f => `${f.n} free Small ${f.n === 1 ? "jar" : "jars"} of ${f.p.name.toLowerCase()}`).join(" and ")}. Add ${free.length === 1 && free[0].n === 1 ? "it" : "them"} in the order summary, if you like.`
      : off
      ? `Your Merienda bundles save you ${pesos(off)}. It is already taken off your total.`
      : `Merienda bundles: buy 2 Large jars of one product and get 1 Small jar of it free, or order 1 Large jar of every product and save ${pesos(BUNDLES.trio.off)}.`;
    const freeNow = free.map(f => f.p.id + f.n).join();
    if ($("free-jars").shown !== freeNow) $("free-jars").replaceChildren(...free.map(({ p, n }) => {
      const button = make("button", `Complete your Merienda bundle: add ${n} free Small ${n === 1 ? "jar" : "jars"} of ${p.name.toLowerCase()}`);
      button.type = "button";
      button.addEventListener("click", () => {
        $(smallId(p)).value = count({ id: smallId(p) }) + n;
        undo = null;
        orderChanged();
        ($("free-jars").querySelector("button") || form.querySelector(".summary .finalize")).focus({ preventScroll: true });
      });
      return button;
    }));

    $("free-jars").shown = freeNow;
    $("fee-note").textContent = feeNote();
    $("fee-note").hidden = !n || !feeNote();
    $("pickup-note").hidden = way() !== "Pick-up";
    $("delivery-fields").hidden = way() !== "Delivery";
    $("address-fields").hidden = !radio("area");
    $("address-fields").classList.toggle("outside", outside());
    $("day-field").hidden = way() !== "Pick-up";
    const when = whenNote();
    if ($("when-note").textContent !== when) $("when-note").textContent = when;
    $("when-note").hidden = !when;
    $("province-fee").textContent = fee() ? `Delivery fee: ${pesos(fee())} for about ${kilos(weight())}, added to your total.`
      : $("province").value ? "Add a jar to see the delivery fee." : "The delivery fee depends on the province and the weight.";

    // An order that travels outside Butuan City is paid before it leaves, so no cash there
    const cash = $("pay-cash-choice");
    cash.disabled = outside();
    if (cash.disabled) cash.checked = false;
    $("pay-note").textContent = outside() ? "Cash is only for orders within Butuan City. Please use an e-wallet." : "";
    cash.parentElement.querySelector("small").textContent = cash.disabled ? "Only within Butuan City"
      : way() === "Delivery" ? "When we deliver"
      : way() === "Pick-up" ? "When you pick it up"
      : "On delivery or pick-up";
    last = amounts();
    showProgress();
    save();
  };

  // The customer changed something: an order that was already sent has to be sent again
  const orderChanged = () => {
    if (after.sent) after = { ...after, sent: false, changed: true };
    update();
    if (form.classList.contains("checked")) check();
  };

  // jars is a list of [product, size number, how many]. The customer stays on the page.
  let statusTimer;
  addBundle = jars => {
    // Not more than there is
    const short = jars.find(([p, size, n]) => count({ id: `order-${p.id}-${size}` }) + n > shop.left(`${p.id}-${size}`));
    if (short) {
      const [p, size] = short;
      $("shop-status").textContent = `Not added. Only ${inWords(shop.left(`${p.id}-${size}`))} of ${p.name}, ${p.sizes[size].label.toLowerCase()} left.`;
      return false;
    }
    jars.forEach(([p, size, n]) => {
      const box = $(`order-${p.id}-${size}`);
      box.value = Math.min(99, Number(box.value) + n);
    });
    undo = null;
    picking = false;
    orderChanged();
    const names = jars.map(([p, size, n]) => `${n} x ${p.name}, ${p.sizes[size].label.toLowerCase()}`);
    $("shop-status").textContent = `✓ Added ${names.join("; ")}`;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { $("shop-status").textContent = ""; }, 6000);
    return true;
  };
  addToOrder = (product, size, n) => addBundle([[PRODUCTS.find(p => p.id === product), size, n]]);

  // Every stepper on the site, also the ones on the product cards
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
    if (!form.contains(box)) return;
    const jar = choices.find(c => c.id === box.id);
    if (jar) undo = last[jar.id] && !count(jar) ? { text: `Removed ${last[jar.id]} x ${jar.name}.`, have: last } : null;
    orderChanged();
    // A jar that reached zero leaves the list, so the cursor moves to "Undo"
    if (jar && undo && !picking) form.querySelector(".undo-note button").focus({ preventScroll: true });
  }, true);
  form.addEventListener("input", e => {
    // A typed number counts right away. Otherwise the page would move when the customer
    // presses the next button, and that press would miss.
    if (e.target.type === "number" && count(e.target)) {
      undo = null;
      orderChanged();
    }
    if (!e.target.matches(".fields input, .fields textarea")) return;
    showProgress();
    save();
  });

  // What is still missing: [where the message goes, what to focus, message]
  const problems = () => {
    const empty = id => !$(id).value.trim();
    const list = [];
    if (!total()) list.push(["order-list", choices[0].id, "Add at least one jar."]);
    const over = chosen().filter(c => count(c) > shop.left(c.stock));
    if (over.length) list.push(["order-list", over[0].id, over.map(c => shop.left(c.stock)
      ? `Only ${jars(shop.left(c.stock))} of ${c.name.replace(/ jar$/, "")} left.`
      : `${c.name.replace(/ jar$/, "")} is sold out. Please take it out.`).join(" ")]);
    if (!way()) list.push(["way", "way-delivery", "Choose delivery or pick-up."]);
    if (way() === "Delivery") {
      if (!radio("area")) list.push(["area", "area-butuan", "Choose where we deliver."]);
      else {
        if (outside() && empty("province")) list.push(["province", "province", "Choose the province."]);
        if (outside() && empty("city")) list.push(["city", "city", "Enter the city or town."]);
        if (outside() && empty("far-barangay")) list.push(["far-barangay", "far-barangay", "Enter the barangay."]);
        if (!outside() && empty("barangay")) list.push(["barangay", "barangay", "Choose the barangay."]);
        if (empty("street")) list.push(["street", "street", "Enter the house number and street."]);
      }
    }
    if (way() === "Pick-up" && (empty("day") || $("day").value < dateIn(DAYS.first))) list.push(["day", "day", "Choose a day from the list."]);
    if (!radio("pay")) list.push(["pay", "pay-" + online[0].toLowerCase(), "Choose how you will pay."]);
    if (empty("customer")) list.push(["customer", "customer", "Enter your name."]);
    if (!/^(09|\+?639)\d{9}$/.test($("mobile").value.replace(/[\s()-]/g, "")))
      list.push(["mobile", "mobile", "Enter an 11-digit mobile number that starts with 09."]);
    return list;
  };

  const check = () => {
    clearErrors();
    const list = problems();
    list.forEach(([place, focus, message]) => {
      $(place + "-error").textContent = message;
      $(focus).setAttribute("aria-invalid", "true");
    });
    return list;
  };
  const clearErrors = () => {
    form.querySelectorAll(".error").forEach(e => e.textContent = "");
    form.querySelectorAll("[aria-invalid]").forEach(e => e.removeAttribute("aria-invalid"));
  };

  form.addEventListener("submit", e => {
    e.preventDefault();
    if (!shop.open && !after.sent) {
      $("finalize-status").textContent = `We are not taking orders right now. ${shop.notice}`;
      $("bar-steps").textContent = "We are not taking orders right now";
      return;
    }
    form.classList.add("checked");
    const list = check();
    if (list.length) {
      goTo(steps.find(s => s.places.includes(list[0][0])).id);
      const text = `${list.length} ${list.length === 1 ? "thing is" : "things are"} still missing.`;
      $("finalize-status").textContent = `${text} Look for the red text.`;
      $("bar-steps").textContent = text;
      return;
    }
    if (!after.number) {
      const now = new Date();
      after.number = newNumber(now);
      after.time = now.getTime();
      save();
    }
    // The panel has its own address, so the Back button of any device closes it
    location.hash = "send-order";
    try { history.replaceState({ panel: true }, ""); } catch {}
    route();
  });

  /* ---- The panel with steps 5 and 6 ---- */

  const final = $("final");

  // The orders this customer placed, and what the team set for each one


  const address = () => (outside() ? ["street", "far-barangay", "city", "province"] : ["street", "barangay"])
    .map(id => $(id).value.trim()).concat(outside() ? [] : "Butuan City").join(", ");

  // The days in words that stay true when the receipt is read later: "Wed, Dec 30 or Thu, Dec 31"
  const cityDates = () => {
    const { from, to } = expectIn(isoOf(new Date(after.first || Date.now())));
    return [...new Set([from, to])].map(day => dayText(day).replace(/, \d{4}$/, "")).join(" or ");
  };

  // [name, value] pairs for the receipt and the text
  const details = short => {
    const value = id => $(id).value.trim();
    const app = account();
    const method = app ? app.name : way() === "Delivery" ? "Cash on delivery" : "Cash at pick-up";
    return [
      ["Name", value("customer")],
      ["Mobile", value("mobile")],
      [way(), way() === "Pick-up" ? dayText(value("day"), !short)
        : outside() ? `By ${mainCourier().name}. We text you the date to expect it`
        : `Within Butuan City, ${cityDates()}, while stock lasts`],
      way() === "Delivery"
        ? ["Address", address()]
        : ["Pick up at", "Doongan, Butuan City"],
      ["Payment", paid() ? `${method}, reference ${reference()}` : `${method}, not paid yet`],
      ...(value("notes") ? [["Notes", value("notes")]] : [])
    ];
  };

  // Only plain letters, because a peso sign makes a text message cost more
  const orderText = () => [
    `ITANG order ${after.number}${after.changed ? " (changed)" : ""}`,
    ...orderLines().flatMap(l => [`${l.n} x ${l.name}: ${pesos(l.price)}`, ...l.contents.map(c => `- ${c}`)]),
    ...(fee() ? [`Delivery fee to ${$("province").value}: ${pesos(fee())}`] : []),
    `Total: ${pesos(due())} for ${jars(total())}${fee() ? " with delivery" : ""}`,
    ...details(true).map(([name, text]) => `${name}: ${text}`)
  ].join("\n").replaceAll("₱", "P");

  const fillDetails = (list, details) => list.replaceChildren(...details.flatMap(([name, text]) => [make("dt", name), make("dd", text)]));

  // iPhones and iPads want "&" before the message, other devices want "?"
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const international = number => "+63" + number.slice(1);
  const textLink = number => `sms:${international(number)}${apple ? "&" : "?"}body=${encodeURIComponent(orderText())}`;

  // Draws the whole panel. It runs again after everything that changes it.
  const fillPanel = () => {
    const app = account();
    const first = payFirst();
    const asking = first && !paid() && !after.payLater && !after.sent;

    $("final-title").textContent = after.placed && after.sent ? "Order placed" : after.sent ? "Order sent" : "Almost done: send us your order";
    $("final-lead").textContent = after.sent
      ? `Thank you, ${$("customer").value.trim()}! ${after.placed ? "We have your order. " : ""}We will text ${$("mobile").value.trim()} to confirm your order.${way() !== "Delivery" ? "" : outside() ? ` That text also says when ${mainCourier().name} should bring it.` : ` Expect it ${cityDays()}, while stock lasts.`} Take a screenshot of the receipt to keep it. ${after.placed ? "To cancel it, text us the order number." : ""}`.trim()
        + (first && !paid() ? " You still need to pay." : "")
      : after.changed ? "You changed your order after sending it, so please send it to us again."
      : "We do not have your order yet. Finish steps 5 and 6.";

    const order = first ? [$("step-pay"), $("step-text")] : [$("step-text"), $("step-pay")];
    if ($("final-steps").firstElementChild !== order[0]) $("final-steps").append(...order);
    order.forEach((step, i) => { step.querySelector(".step-number").textContent = steps.length + 1 + i; });
    $("step-pay").querySelector(".done-mark").hidden = !(paid() && (!after.sent || after.told));
    $("step-text").querySelector(".done-mark").hidden = !after.sent;

    // Paying. The amount has the delivery fee in it.
    $("pay-title").textContent = app ? `Pay with ${app.name}` : `Pay ${pesos(due())} in cash`;
    // A paid and sent order needs no more instructions
    const finished = Boolean(after.sent && after.told);
    $("pay-text").textContent = finished ? `Reference number ${reference()}. We will check it.` : app
      ? (after.sent && !after.placed ? `After you pay, text us the reference number and your order number, ${after.number}.` : "")
      : way() === "Delivery" ? "Pay our rider when your order arrives. Please prepare the exact amount."
      : `Pay when you pick up your order at 📍 Doongan, Butuan City. Show order number ${after.number}.`;
    $("pay-text").hidden = !$("pay-text").textContent;
    $("pay-account").hidden = !app || finished;
    $("reference-field").hidden = !(app && first) || finished || Boolean(after.sent && !after.placed);
    $("send-reference").hidden = !(after.sent && after.placed);
    if (app) {
      final.querySelectorAll(".app").forEach(e => { e.textContent = app.name; });
      $("pay-amount").textContent = pesos(due()) + (fee() ? ", with the delivery fee" : "");
      $("pay-number").textContent = app.number;
      // The account name and the QR code show once the business has added them
      $("pay-owner").textContent = app.owner;
      $("pay-owner").hidden = $("pay-owner-label").hidden = !app.owner;
      $("pay-qr").hidden = $("pay-scan").hidden = !app.qr;
      $("pay-copy").classList.toggle("for-touch", Boolean(app.qr));
      if (app.qr) Object.assign($("pay-qr"), { src: app.qr, alt: `QR code for ${app.name} ${app.number}` });
      $("reference").inputMode = app.digits ? "numeric" : "text";
      $("reference-hint").textContent = `${app.name} shows it after you pay. ${app.digits ? "It has numbers only." : "It has letters or numbers."}`;
      if (!reference() || paid()) showReferenceError(false);
    }

    // Sending: placing the order here, or texting it
    $("place-way").hidden = !direct;
    $("no-place").hidden = direct;
    $("text-title").textContent = direct ? "Text your order instead" : "Text your order";
    if (!direct) $("text-way").open = true;
    $("place-order").textContent = after.changed && after.placed ? "Send the changes" : "Place order";
    // An order that is being made can't change here anymore
    const locked = after.locked && !after.sent;
    $("place-locked").hidden = !locked;
    $("place-order").hidden = locked;
    $("place-hint").hidden = locked;
    if (locked) $("text-way").open = true;
    $("pay-ask").hidden = !asking;
    $("send-tools").hidden = asking || Boolean(after.sent);
    $("send-again").hidden = !after.sent || Boolean(after.placed);
    const text = orderText();
    if ($("order-text").value !== text) {
      $("order-text").value = text;
      $("order-text").rows = text.split("\n").length + 2;
      $("copy-status").textContent = "";
    }
    const [number, backup] = TEXT_NUMBERS;
    $("text-order").href = textLink(number);
    $("text-first").textContent = number;
    $("text-second").href = textLink(backup);
    $("text-second").textContent = `Use ${backup} instead`;
    const code = qrcode(0, "L");
    // Some cameras misread letters such as ñ, so the code has plain letters only
    code.addData(`SMSTO:${international(number)}:${text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`);
    code.make();
    $("text-qr").innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });

    // The receipt
    fillDetails($("receipt-order"), [
      ["Order number", after.number],
      ["Date", new Date(after.time).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })]
    ]);
    fillList($("receipt-list"));
    fillTotal($("receipt-total"), $("receipt-fees"));
    $("receipt-fee").textContent = feeNote();
    fillDetails($("receipt-details"), details());
  };
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

  const showReferenceError = show => {
    const app = account();
    $("reference-error").textContent = show
      ? `Check the number in ${app.name} and type it again. ${app.digits ? "It has numbers only, 6 or more." : "It has 6 or more letters and numbers."}` : "";
    if (show) $("reference").setAttribute("aria-invalid", "true");
    else $("reference").removeAttribute("aria-invalid");
  };

  // Something changed inside the panel
  const refresh = () => {
    $("finish-status").textContent = "";
    fillPanel();
    showProgress();
    save();
  };
  const openPanel = () => {
    $("number-status").textContent = "";
    $("finish-status").textContent = "";
    $("text-details").open = false;
    $("text-way").open = false;
    $("place-status").textContent = "";
    fillPanel();
    final.showModal();
    final.scrollTop = 0;
    $("final-title").focus({ preventScroll: true });
  };

  $("reference").addEventListener("input", refresh);
  $("reference").addEventListener("change", () => showReferenceError(Boolean(reference()) && !referenceOk()));
  $("pay-later").addEventListener("click", () => {
    after.payLater = true;
    refresh();
    $("step-text").scrollIntoView({ block: "nearest" });
    [...$("send-tools").querySelectorAll("a, button, summary")].find(e => e.offsetParent)?.focus({ preventScroll: true });
  });
  $("sent-yes").addEventListener("click", () => {
    after = { ...after, sent: true, placed: false, changed: false, told: paid() };
    refresh();
    final.scrollTop = 0;
    $("final-title").focus({ preventScroll: true });
  });
  /* ---- Placing the order ---- */

  // Whether orders can be placed right now. True until the page knows better, so that the
  // button does not appear late. Pressing it waits for the answer.
  let direct = true;
  store.ready.then(who => {
    direct = Boolean(who.canOrder);
    if (final.open) fillPanel();
  });

  let placing = false;
  $("place-order").addEventListener("click", async () => {
    if (placing) return;
    placing = true;
    const status = $("place-status");
    status.textContent = "Sending your order…";
    const value = id => $(id).value.trim();
    const now = Date.now();
    // Letters at the end, because two customers can get the same number
    after.key ||= `${after.number}-${Math.random().toString(36).slice(2, 8)}`;
    const items = chosen().map(c => [c.stock, count(c)]);
    const { lines, total: price, jars: n, weight: grams } = priceOf(items);
    const order = {
      number: after.number, placed: after.first ||= now, changed: after.placed ? now : 0,
      name: value("customer"), mobile: value("mobile"), way: way(), day: way() === "Pick-up" ? value("day") : "",
      outside: outside(), address: way() === "Delivery" ? address() : "",
      ...(outside() ? { province: value("province"), courier: mainCourier().name, weight: grams, fee: fee() } : {}),
      pay: radio("pay"), reference: paid() ? reference() : "", notes: value("notes"),
      items, lines, total: price, jars: n
    };
    save();
    try {
      if (!(await store.ready).canOrder) {
        direct = false;
        placing = false;
        fillPanel();
        return;
      }
      await store.placeOrder(after.key, order);
      after = { ...after, sent: true, placed: true, changed: false, told: Boolean(order.reference) };
      status.textContent = "";
      refresh();
      final.scrollTop = 0;
      $("final-title").focus({ preventScroll: true });
    } catch (error) {
      // The team confirmed the order already, so it can't change here anymore
      if (error?.code === "started") { after.locked = true; refresh(); }
      // The prices, stock or open days changed after the page was opened
      const changed = error?.code === "changed";
      status.textContent = after.locked ? "" : changed
        ? `${error.message}, so your order is not sent. Press “Change this order”, check it, and finalize it again.`
        : ["order", "many", "key"].includes(error?.code)
        ? `We could not take your order here. ${error.message}. You can text it to us instead.`
        : "We could not reach the shop, so your order is not sent. Check your internet and press the button again, or text the order.";
      if (!changed) $("text-way").open = true;
    }
    placing = false;
  });

  // Someone who pays after placing the order sends the reference number by itself
  $("send-reference").addEventListener("click", async () => {
    if (placing) return;
    showReferenceError(!paid());
    if (!paid()) return $("reference").focus();
    placing = true;
    $("reference-status").textContent = "Sending the reference number…";
    try {
      await store.sendReference(after.key, reference());
      after.told = true;
      $("reference-status").textContent = "";
      refresh();
      $("final-title").focus();
    } catch {
      $("reference-status").textContent = "That was not sent. Check your internet and try again, or text us the number.";
    }
    placing = false;
  });

  $("send-again").addEventListener("click", () => {
    after.sent = false;
    refresh();
  });

  // Closing by any button or key goes back to the order, just like the Back button
  $("close-final").addEventListener("click", () => final.close());
  $("change-order").addEventListener("click", () => final.close());
  final.addEventListener("close", () => {
    if (location.hash !== "#send-order") return;
    if (history.state?.panel) history.back();
    else location.hash = "order";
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

  let sure = false;
  $("finish").addEventListener("click", () => {
    // Starting over erases this order, so ask once if it was never sent
    if (!after.sent && !sure) {
      sure = true;
      $("finish-status").textContent = "You have not sent this order yet, so we will not receive it. Press \"Start a new order\" again to erase it.";
      return;
    }
    sure = false;
    after = {};
    undo = null;
    picking = false;
    $("reference").value = "";
    form.reset();
    form.classList.remove("checked");
    clearErrors();
    update();
    location.hash = "products";
    route();
  });

  // Clearing empties the jars only. The name, address and other details stay.
  $("clear-order").addEventListener("click", () => takeOut("Order cleared.", {}));

  // #order shows the order page, #send-order also opens the panel, any other link shows the shop
  const route = () => {
    const sending = location.hash === "#send-order" && after.number && !problems().length;
    if (location.hash === "#send-order" && !sending) {
      try { history.replaceState(null, "", "#order"); } catch {}
    }
    const view = ["#order", "#send-order"].includes(location.hash) ? "order" : "shop";
    if (!sending && final.open) final.close();
    if ($(view).hidden) {
      ["shop", "order"].forEach(id => { $(id).hidden = id !== view; });
      const target = location.hash.length > 1 && $(location.hash.slice(1));
      if (target && target !== $("order")) target.scrollIntoView({ behavior: "instant" });
      else scrollTo({ top: 0, behavior: "instant" });
    }
    if (sending && !final.open) openPanel();
  };
  addEventListener("hashchange", route);

  // The summary stays in view. When it is taller than the window, its bottom with the button stays in view.
  const summary = form.querySelector(".summary");
  const stick = () => summary.style.setProperty("--stick", `${Math.min(92, innerHeight - summary.offsetHeight - 16)}px`);
  new ResizeObserver(stick).observe(summary);
  addEventListener("resize", stick);

  // The bar on small screens steps aside once the button of the summary is reached
  new IntersectionObserver(([entry]) => form.classList.toggle("summary-seen", entry.isIntersecting), { root: document, rootMargin: "99999px 0px 0px" })
    .observe(form.querySelector(".summary .finalize"));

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

  // What the team sets on the admin page: prices, stock, courier fees, days, and whether the shop is open
  showShop = () => {
    PRODUCTS.forEach(p => p.sizes.forEach((s, i) => {
      const id = `${p.id}-${i}`;
      const left = shop.left(id);
      document.querySelectorAll(`[data-price="${id}"]`).forEach(e => { e.textContent = pesos(s.price); });
      document.querySelectorAll(`[data-stock="${id}"]`).forEach(e => {
        e.textContent = left === 0 ? "Sold out" : left <= 5 ? `Only ${left} left` : "";
      });
      const size = $(`${p.id}-size-${i}`);
      if (size) size.disabled = !left;
      if (size?.disabled) size.checked = false;
    }));
    $("shop-notice").hidden = shop.open && !shop.notice;
    $("shop-notice").textContent = `${shop.open ? "" : "We are not taking orders right now. "}${shop.notice}`;
    fillDays();
    document.querySelectorAll("[data-courier]").forEach(e => { e.textContent = mainCourier().name; });
    update();
  };
  shop.onChange.push(() => showShop());

  // The order is kept on this device, so a refresh or a trip to the e-wallet app loses
  // nothing. After three days only the jars come back, not the name and address.
  const TYPED = ["street", "barangay", "far-barangay", "city", "day", "customer", "mobile", "notes", "reference", "province"];
  const state = () => ({
    jars: amounts(),
    radios: ["way", "area", "pay"].map(radio),
    typed: TYPED.map(id => $(id).value),
    after, time: Date.now()
  });
  let restored = false;
  const save = () => {
    if (!restored) return;
    try { localStorage.setItem("itang-my-order", JSON.stringify(state())); } catch {}
  };
  const restore = old => {
    if (old?.jars) choices.forEach(c => { $(c.id).value = Math.min(99, Math.max(0, Math.round(old.jars[c.id]) || 0)); });
    if (old && Date.now() - old.time < 3 * 24 * 3600 * 1000) {
      ["way", "area", "pay"].forEach((name, i) => form.querySelectorAll(`[name=${name}]`).forEach(r => { r.checked = r.value === old.radios[i]; }));
      TYPED.forEach((id, i) => { $(id).value = old.typed[i] ?? ""; });
      after = old.after || {};
    }
    restored = true;
    update();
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
