import { large, pesos, shop, small } from "./common.js";
import { addBundle, addToOrder, showShop, stepper } from "./order.js";
import { BUNDLES, PRODUCTS } from "./products.js";

{
  // A pressed "Add to order" button says so for a moment
  const flash = button => {
    clearTimeout(button.timer);
    button.textContent = "✓ Added";
    button.timer = setTimeout(() => { button.textContent = "Add to order"; }, 2500);
  };

  const list = document.getElementById("product-list");

  list.innerHTML = PRODUCTS.map(p => `
    <article class="product" id="${p.id}">
      <div class="stage"><img src="${p.image}" alt="${p.alt}" width="1100" height="1100"></div>
      <div class="about">
        <h3>${p.name}</h3>
        <p>${p.text}</p>
        <fieldset>
          <legend>Choose a size</legend>
          ${p.sizes.map((s, i) => `
            <label>
              <input type="radio" name="${p.id}-size" id="${p.id}-size-${i}" value="${i}">
              <span><b>${s.label}</b> ${s.amount} <strong data-price="${p.id}-${i}"></strong><small data-stock="${p.id}-${i}"></small></span>
            </label>`).join("")}
        </fieldset>
        <p class="chosen" aria-live="polite"></p>
        <div class="buy">
          ${stepper(`${p.id}-quantity`, p.name, 1, 1)}
          <button type="button" class="button">Add to order</button>
        </div>
      </div>
    </article>`).join("");

  const showSizes = PRODUCTS.map(p => {
    const card = document.getElementById(p.id);
    const jar = card.querySelector("img");
    const note = card.querySelector(".chosen");
    const quantity = document.getElementById(`${p.id}-quantity`);
    const picked = () => card.querySelector("input:checked");

    const showSize = () => {
      const size = picked() && p.sizes[picked().value];
      jar.style.setProperty("--size", size ? size.scale : .9);
      note.textContent = size
        ? `${quantity.value} ${size.label.toLowerCase()} ${p.unit}${quantity.value > 1 ? "s" : ""}: ${pesos(size.price * quantity.value)}`
        : "No size picked yet";
      note.classList.remove("error");
    };
    card.addEventListener("change", showSize);
    showSize();

    card.querySelector(".button").addEventListener("click", () => {
      if (!picked()) {
        note.textContent = "Pick a size first.";
        note.classList.add("error");
        return card.querySelector("input").focus();
      }
      const button = card.querySelector(".button");
      const added = `✓ Added: ${quantity.value} ${p.sizes[picked().value].label.toLowerCase()} ${p.unit}${quantity.value > 1 ? "s" : ""}`;
      if (!addToOrder(p.id, Number(picked().value), Number(quantity.value))) {
        note.textContent = `Only ${shop.left(`${p.id}-${picked().value}`)} left, counting what is in your order.`;
        note.classList.add("error");
        return;
      }
      picked().checked = false;
      quantity.value = 1;
      showSize();
      note.textContent = added;
      flash(button);
    });
    return showSize;
  });

  // The bundles: 2 Large jars with a free Small one, for each product, and the Large trio
  const pairList = document.getElementById("pair-list");
  pairList.innerHTML = PRODUCTS.map(p => `
    <article>
      <img src="images/bundles/${p.id}.jpg" alt="Two large jars and one small jar of ${p.name.toLowerCase()} side by side" width="1200" height="800">
      <h4>${p.name}</h4>
      <p class="price"></p>
      <button type="button" class="button" aria-label="Add to order: 2 large and 1 small ${p.name.toLowerCase()}">Add to order</button>
    </article>`).join("");
  pairList.querySelectorAll("button").forEach((button, i) => {
    const p = PRODUCTS[i];
    button.addEventListener("click", () => {
      if (addBundle([[p, p.sizes.length - 1, 2], [p, 0, 1]])) flash(button);
    });
  });

  document.getElementById("trio-order").addEventListener("click", e => {
    if (addBundle(PRODUCTS.map(p => [p, p.sizes.length - 1, 1]))) flash(e.currentTarget);
  });

  // The prices that are made from other prices. The team can change them on the admin page.
  const price = (box, now, full) => {
    box.innerHTML = `<strong>${pesos(now)}</strong> <s>${pesos(full)}</s> <span>You save ${pesos(full - now)}</span>`;
  };
  // A button for something that ran out can't be pressed
  const soldOut = (button, gone) => {
    button.disabled = gone;
    if (gone) button.textContent = "Sold out";
    else if (button.textContent === "Sold out") button.textContent = "Add to order";
  };
  const showPrices = () => {
    document.querySelectorAll("[data-from]").forEach(e => {
      const p = PRODUCTS.find(p => p.id === e.dataset.from);
      e.textContent = `From ${pesos(Math.min(...p.sizes.map(s => s.price)))}`;
    });
    const last = p => `${p.id}-${p.sizes.length - 1}`;
    PRODUCTS.forEach((p, i) => {
      const card = pairList.children[i];
      price(card.querySelector(".price"), large(p).price * 2, large(p).price * 2 + small(p).price);
      soldOut(card.querySelector("button"), shop.left(last(p)) < 2 || shop.left(`${p.id}-0`) < 1);
      soldOut(document.querySelector(`#${p.id} .buy .button`), p.sizes.every((s, i) => !shop.left(`${p.id}-${i}`)));
      showSizes[i]();
    });
    const full = PRODUCTS.reduce((sum, p) => sum + large(p).price, 0);
    price(document.getElementById("trio-price"), full - BUNDLES.trio.off, full);
    soldOut(document.getElementById("trio-order"), PRODUCTS.some(p => !shop.left(last(p))));
  };

  // What you can make: one section per product, with a small carousel of ideas
  const ideaList = document.getElementById("idea-list");

  ideaList.innerHTML = PRODUCTS.map(p => `
    <article class="idea" id="make-${p.id}">
      <div class="shot"><img src="${p.image}" alt="${p.alt}" width="1100" height="1100"></div>
      <div class="pitch">
        <p class="product-name">${p.name}</p>
        <h3>${p.ideas.title}</h3>
        <p>${p.ideas.text}</p>
        <div class="controls">
          <h4>Ways to use it</h4>
          <button type="button" class="prev" aria-label="Previous idea for ${p.name}">&#8592;</button>
          <button type="button" class="next" aria-label="Next idea for ${p.name}">&#8594;</button>
        </div>
        <ul class="slides" tabindex="0" aria-label="Ways to use ${p.name}">
          ${[0, 1, 2].map(copy => p.ideas.list.map(i => `
            <li${copy === 1 ? "" : ' aria-hidden="true"'}>
              <img src="${i.image}" alt="${i.alt}" width="1000" height="750">
              <div><h5>${i.name}</h5><p>${i.how}</p></div>
            </li>`).join("")).join("")}
        </ul>
        <a class="button" href="#${p.id}">Choose a size</a>
      </div>
    </article>`).join("");

  // The carousel never ends: every idea is drawn three times, and the track
  // quietly returns to the middle copy whenever it leaves it.
  ideaList.querySelectorAll(".idea").forEach(section => {
    const track = section.querySelector(".slides");
    const slides = track.children;
    const count = slides.length / 3;
    let at = count;
    let settled;

    const width = () => slides[1].getBoundingClientRect().left - slides[0].getBoundingClientRect().left;
    const recentre = () => {
      const shift = at < count ? count : at >= count * 2 ? -count : 0;
      if (!shift) return;
      at += shift;
      track.scrollBy({ left: shift * width(), behavior: "instant" });
    };
    const step = by => {
      recentre();
      at += by;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: at * width(), behavior: calm ? "instant" : "smooth" });
    };

    section.querySelector(".prev").addEventListener("click", () => step(-1));
    section.querySelector(".next").addEventListener("click", () => step(1));
    track.addEventListener("keydown", e => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (by) { e.preventDefault(); step(by); }
    });
    // Once a swipe or a step comes to rest, note where it stopped
    track.addEventListener("scroll", () => {
      clearTimeout(settled);
      settled = setTimeout(() => {
        at = Math.round(track.scrollLeft / width());
        recentre();
      }, 150);
    });
    new ResizeObserver(() => track.scrollTo({ left: at * width(), behavior: "instant" })).observe(track);
  });

  // The menu marks the section in the top third of the screen, or the last one at the very end
  const menu = [...document.querySelectorAll("#shop-nav a")];
  const orderLink = menu.pop();
  const mark = () => {
    const atEnd = innerHeight + scrollY > document.documentElement.scrollHeight - 5;
    const here = !document.getElementById("order").hidden ? orderLink
      : atEnd ? menu.at(-1)
      : menu.findLast(a => document.querySelector(a.hash).getBoundingClientRect().top < innerHeight / 3);
    [...menu, orderLink].forEach(a => a === here ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  };
  addEventListener("scroll", mark, { passive: true });
  addEventListener("hashchange", mark);
  mark();

  showShop();
  showPrices();
  shop.onChange.push(showPrices);
}
