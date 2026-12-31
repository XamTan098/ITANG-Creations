// Shared by the shop site, the admin site and the server of both, so that all three
// always agree on prices, statuses and settings. It must not touch the page itself.

import { useDelivery, weigh } from "./delivery.js";
import { BUNDLES, DAYS, PAYMENTS, PRODUCTS, STOCK } from "./products.js";

export const pesos = n => "₱" + n.toLocaleString("en-PH");

export const two = n => String(n).padStart(2, "0");
export const newNumber = now => `IT-${two(now.getMonth() + 1)}${two(now.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
// "2026-12-30" as "Wed, Dec 30, 2026"
export const dayText = (day, long) => {
  const d = new Date(day + "T00:00");
  return isNaN(d) ? "No day" : d.toLocaleDateString("en-PH", long
    ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
    : { weekday: "short", month: "short", day: "numeric", year: "numeric" });
};

// The bundles are made of the first (Small) and the last (Large) size of a product
export const small = p => p.sizes[0];
export const large = p => p.sizes.at(-1);

// The five steps of an order, in the words that customers and the team both see
export const STATUSES = ["new", "confirmed", "preparing", "ready", "done"];
export const statusName = (status, way, outside) => ({
  new: "New", confirmed: "Confirmed", preparing: "Preparing", ready: outside ? "Shipped" : "Ready",
  done: way === "Delivery" ? "Delivered" : way === "Pick-up" ? "Picked up" : "Completed", cancelled: "Cancelled"
})[status];

export const shop = { open: true, notice: "", stock: {}, onChange: [] };

// What products.js says is used until the team changes it on the admin page
const starting = {
  prices: Object.fromEntries(PRODUCTS.flatMap(p => p.sizes.map((s, i) => [`${p.id}-${i}`, s.price]))),
  off: BUNDLES.trio.off, days: { ...DAYS }, owners: Object.fromEntries(PAYMENTS.map(p => [p.name, p.owner]))
};
const whole = (value, min, max, other) => Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : other;

shop.use = (saved = {}) => {
  PRODUCTS.forEach(p => p.sizes.forEach((s, i) => {
    const id = `${p.id}-${i}`;
    s.price = whole(saved.prices?.[id], 1, 99999, starting.prices[id]);
    // A size that the team left empty is not counted, so it is always available
    shop.stock[id] = saved.stock?.[id] === null ? null : whole(saved.stock?.[id], -9999, 9999, STOCK);
  }));
  BUNDLES.trio.off = whole(saved.off, 0, 99999, starting.off);
  DAYS.first = whole(saved.first, 0, 30, starting.days.first);
  DAYS.last = Math.max(DAYS.first, whole(saved.last, 0, 60, starting.days.last));
  DAYS.closed = Array.isArray(saved.closed) ? saved.closed : starting.days.closed;
  PAYMENTS.forEach(p => { p.owner = String(saved.owners?.[p.name] || starting.owners[p.name]); });
  useDelivery(saved);
  shop.open = saved.open !== false;
  shop.notice = String(saved.notice || "").slice(0, 200);
  shop.onChange.forEach(run => run());
};
// How many jars of a size a customer can still order
shop.left = id => shop.stock[id] === null ? 99 : Math.min(99, Math.max(0, shop.stock[id]));
shop.use();

// One entry for every product and size that can be ordered
export const CHOICES = PRODUCTS.flatMap(p => p.sizes.map((s, i) => ({
  id: `order-${p.id}-${i}`,
  product: p.id,
  name: `${p.name}, ${s.label.toLowerCase()} ${p.unit}`,
  amount: s.amount,
  stock: `${p.id}-${i}`,
  // The team can change the price while the page is open
  get price() { return s.price; }
})));

export const smallId = p => `order-${p.id}-0`;
export const largeId = p => `order-${p.id}-${p.sizes.length - 1}`;

// Find the bundles that take the most off the price. Every possible number of
// trios is tried, and the Large jars that are left over form the 2 + 1 bundles.
export const bundlesOf = have => {
  let best;
  for (let trios = 0; trios <= Math.min(...PRODUCTS.map(p => have[largeId(p)])); trios++) {
    const pairs = PRODUCTS.map(p => Math.min(Math.floor((have[largeId(p)] - trios) / 2), have[smallId(p)]));
    const off = pairs.reduce((sum, n, i) => sum + n * small(PRODUCTS[i]).price, trios * BUNDLES.trio.off);
    if (!best || off > best.off) best = { trios, pairs, off };
  }
  return best;
};
export const costOf = have => CHOICES.reduce((sum, c) => sum + have[c.id] * c.price, 0) - bundlesOf(have).off;

// The lines of the order: bundles first with their contents, then single jars.
// jars says how many of each box a line stands for, so that "Remove" can take them out.
export const linesOf = have => {
  const left = { ...have };
  const { trios, pairs } = bundlesOf(left);
  const lines = [];
  const jar = id => {
    const c = CHOICES.find(c => c.id === id);
    return `${c.name}, ${c.amount}`;
  };
  PRODUCTS.forEach((p, i) => {
    const n = pairs[i];
    left[largeId(p)] -= n * 2 + trios;
    left[smallId(p)] -= n;
    if (n) lines.push({
      n, name: BUNDLES.pair.name, price: n * 2 * large(p).price,
      contents: [`${n * 2} x ${jar(largeId(p))}`, `${n} x ${jar(smallId(p))} (free)`],
      jars: { [largeId(p)]: n * 2, [smallId(p)]: n }
    });
  });
  if (trios) lines.push({
    n: trios, name: BUNDLES.trio.name,
    price: trios * (PRODUCTS.reduce((sum, p) => sum + large(p).price, 0) - BUNDLES.trio.off),
    contents: PRODUCTS.map(p => `${trios} x ${jar(largeId(p))}`),
    jars: Object.fromEntries(PRODUCTS.map(p => [largeId(p), trios]))
  });
  CHOICES.filter(c => left[c.id]).forEach(c =>
    lines.push({ n: left[c.id], name: jar(c.id), price: left[c.id] * c.price, contents: [], jars: { [c.id]: left[c.id] } }));
  return lines;
};

const sizeOf = Object.fromEntries(PRODUCTS.flatMap(p => p.sizes.map((s, i) => [`${p.id}-${i}`, s])));
// Prices any list of jars, such as [["peanut-butter-0", 2]], the same way as the order page
export const priceOf = items => {
  const have = Object.fromEntries(CHOICES.map(c => [c.id, 0]));
  items.forEach(([id, n]) => { if (`order-${id}` in have) have[`order-${id}`] += n; });
  return {
    lines: linesOf(have).map(({ n, name, price, contents }) => ({ n, name, price, contents })),
    total: costOf(have),
    weight: weigh(items, id => sizeOf[id]),
    jars: Object.values(have).reduce((sum, n) => sum + n, 0)
  };
};

