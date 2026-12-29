// All orders, for the team only
import { everything } from "../../server/everything.js";
import { handle, json, problem, readBody } from "../../server/http.js";
import { checkOrder, isKey } from "../../server/order.js";
import { needLogin } from "../../server/session.js";
import { change } from "../../server/storage.js";
import { shop, STATUSES } from "../../shared/common.js";

const team = work => handle(async request => {
  needLogin(request);
  await work(request);
  return json(everything());
});
const isStatus = s => STATUSES.includes(s) || s === "cancelled";

export const GET = team(async () => {});

// Add an order that came by text
export const POST = team(async request => {
  const { key, order } = await readBody(request);
  if (!isKey(key)) throw problem(400, "order", "The order has no key");
  change(({ orders, settings }) => {
    shop.use(settings);
    const details = checkOrder(order, true);
    if (!orders.some(o => o.key === key)) orders.push({ key, customer: "", details, created: Date.now() });
  });
});

export const PATCH = team(async request => {
  const { key, status, paid, fee, note } = await readBody(request);
  change(all => {
    const o = all.orders.find(o => o.key === key);
    if (!isKey(key) || !o) throw problem(404, "order", "No such order");
    if (typeof paid === "boolean") o.paid = paid;
    if (Number.isInteger(fee) && fee >= 0 && fee <= 9999) o.fee = fee;
    if (typeof note === "string") o.note = note.slice(0, 500);
    if (!isStatus(status)) return;
    // Confirming an order takes its jars off the stock, and cancelling it puts them back
    const take = !["new", "cancelled"].includes(status);
    if (take !== o.took) {
      shop.use(all.settings);
      const stock = { ...all.settings.stock };
      o.details.items.forEach(([id, n]) => { if (shop.stock[id] !== null) stock[id] = shop.stock[id] + (take ? -n : n); });
      if (all.settings.stock) all.settings.stock = stock;
    }
    Object.assign(o, { status, took: take, times: { ...o.times, [status]: Date.now() } });
  });
});
