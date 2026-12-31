import { large, pesos, shop, small } from "./common.js";
import { openAt, orderSet, showShop } from "./order.js";
import { BUNDLES, COMMENTS, PRODUCTS } from "./products.js";

{
  // The bundles: 2 Large jars with a free Small one, for each product, and the Large Trio.
  // "Order" puts the bundle in the order and opens the order page.
  const pairList = document.getElementById("pair-list");
  pairList.innerHTML = PRODUCTS.map(p => `
    <article>
      <img src="images/bundles/${p.id}.webp" alt="Two large jars and one small jar of ${p.name.toLowerCase()} side by side" width="1200" height="800">
      <h4>${p.name}</h4>
      <p class="price"></p>
      <button type="button" class="button" aria-label="Order 2 large and 1 small ${p.name.toLowerCase()}">Order</button>
    </article>`).join("");
  pairList.querySelectorAll("button").forEach((button, i) => button.addEventListener("click", () => orderSet(PRODUCTS[i].id)));
  document.getElementById("trio-order").addEventListener("click", () => orderSet("large-trio"));

  // The prices that are made from other prices. The team can change them on the admin page.
  const price = (box, now, full) => {
    box.innerHTML = `<strong>${pesos(now)}</strong> <s>${pesos(full)}</s> <span>You save ${pesos(full - now)}</span>`;
  };
  // A button for something that ran out can't be pressed
  const soldOut = (button, gone) => {
    button.disabled = gone;
    if (gone) button.textContent = "Sold out";
    else if (button.textContent === "Sold out") button.textContent = "Order";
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
    });
    const full = PRODUCTS.reduce((sum, p) => sum + large(p).price, 0);
    price(document.getElementById("trio-price"), full - BUNDLES.trio.off, full);
    soldOut(document.getElementById("trio-order"), PRODUCTS.some(p => !shop.left(last(p))));
  };

  // A carousel that never ends: everything in it is drawn three times, and the track quietly
  // returns to the middle copy whenever it leaves it. after gets the number of the first one shown.
  const three = (list, draw) => [0, 1, 2].map(copy => list.map(i => draw(i, copy === 1 ? "" : ' aria-hidden="true"')).join("")).join("");
  const carousel = (track, prev, next, after = () => {}) => {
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
      after(at % count);
    };

    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    track.addEventListener("keydown", e => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (by) { e.preventDefault(); step(by); }
    });
    // Once a swipe or a step comes to rest, note where it stopped
    track.addEventListener("scroll", () => {
      clearTimeout(settled);
      settled = setTimeout(() => {
        if (!width()) return;
        at = Math.round(track.scrollLeft / width());
        recentre();
        after(at % count);
      }, 150);
    });
    new ResizeObserver(() => track.scrollTo({ left: at * width(), behavior: "instant" })).observe(track);
    after(0);
  };

  // What customers say, one comment at a time
  const comments = document.getElementById("comments"), commentList = document.getElementById("comment-list");
  commentList.innerHTML = three(COMMENTS, (c, copy) => `
    <li class="comment"${copy}>
      <img src="${c.image}" alt="" width="1400" height="933">
      <figure>
        <div class="stars" role="img" aria-label="${c.stars} out of 5 stars">${"★".repeat(c.stars)}</div>
        <blockquote>“${c.text}”</blockquote>
        <figcaption><b>${c.name}</b><br>${c.product}</figcaption>
      </figure>
    </li>`);
  carousel(commentList, comments.querySelector(".prev"), comments.querySelector(".next"), n => {
    const words = `${n + 1} of ${COMMENTS.length}`, box = document.getElementById("comment-at");
    if (box.textContent !== words) box.textContent = words;
  });

  // What you can make: the product that is picked, with a small carousel of ideas
  const ideaList = document.getElementById("idea-list"), ideaTabs = document.getElementById("idea-tabs");
  ideaTabs.innerHTML = PRODUCTS.map(p => `<button type="button" aria-controls="make-${p.id}">${p.name}</button>`).join("");
  ideaList.innerHTML = PRODUCTS.map(p => `
    <article class="idea" id="make-${p.id}">
      <div class="shot"><img src="${p.image}" alt="${p.alt}" width="900" height="900"></div>
      <div class="pitch">
        <h3>${p.ideas.title}</h3>
        <p>${p.ideas.text}</p>
        <div class="controls">
          <h4>Ways to use it</h4>
          <button type="button" class="round prev" aria-label="Previous idea for ${p.name}">&#8592;</button>
          <button type="button" class="round next" aria-label="Next idea for ${p.name}">&#8594;</button>
        </div>
        <ul class="track slides" tabindex="0" aria-label="Ways to use ${p.name}">
          ${three(p.ideas.list, (i, copy) => `
            <li${copy}>
              <img src="${i.image}" alt="${i.alt}" width="1000" height="750">
              <div><h5>${i.name}</h5><p>${i.how}</p></div>
            </li>`)}
        </ul>
        <a class="link" href="#order" data-product="${p.id}">Order ${p.name.toLowerCase()}</a>
      </div>
    </article>`).join("");
  ideaList.querySelectorAll(".idea").forEach(section =>
    carousel(section.querySelector(".slides"), section.querySelector(".prev"), section.querySelector(".next")));
  const showIdea = n => {
    [...ideaTabs.children].forEach((b, i) => b.setAttribute("aria-pressed", i === n));
    [...ideaList.children].forEach((a, i) => { a.hidden = i !== n; });
  };
  [...ideaTabs.children].forEach((b, i) => b.addEventListener("click", () => showIdea(i)));
  showIdea(0);

  // A jar on the first page, or the link below its ideas, opens the order page at that product
  document.querySelectorAll("[data-product]").forEach(a => a.addEventListener("click", () => openAt(a.dataset.product)));

  // The delivery messages on top move from right to left without an end: the line holds two equal
  // halves and starts over when the first one has left. The button stops them, and so does a pointer.
  {
    const line = document.querySelector(".news-line"), button = document.getElementById("news-pause");
    const first = line.firstElementChild;
    for (let i = 0; i < 7; i++) {
      const copy = first.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      line.append(copy);
    }
    button.addEventListener("click", () => {
      const stopped = line.classList.toggle("stopped");
      button.setAttribute("aria-label", stopped ? "Move the messages again" : "Pause the messages");
      button.querySelector("path").setAttribute("d", stopped ? "M3 1l11 7-11 7z" : "M3 2h4v12H3zM9 2h4v12H9z");
    });
  }

  // Home or the cart is marked, whichever page is open
  const mark = () => {
    for (const [link, page] of [[".home", "shop"], [".order-link", "order"]]) {
      const a = document.querySelector(link);
      if (document.getElementById(page).hidden) a.removeAttribute("aria-current");
      else a.setAttribute("aria-current", "page");
    }
  };
  ["hashchange", "load"].forEach(when => addEventListener(when, mark));
  mark();

  // The bar gets a line below it once the row with the sections has gone under it
  const bars = document.querySelector(".top-bars");
  const line = () => bars.classList.toggle("scrolled", scrollY > 0);
  addEventListener("scroll", line, { passive: true });
  line();

  showShop();
  showPrices();
  shop.onChange.push(showPrices);
}
