// All orders, for the team only
import { everything } from "../../server/everything.js";
import { handle, json, problem, readBody } from "../../server/http.js";
import { checkOrder, isKey, today } from "../../server/order.js";
import { needLogin } from "../../server/session.js";
import { change } from "../../server/storage.js";
import { shop, STATUSES } from "../../shared/common.js";
import { areaOf, courierOf, expectBy, firstExpected, mainCourier } from "../../shared/delivery.js";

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
    if (!orders.some(o => o.key === key)) orders.push({ key, customer: "", details, fee: details.fee || 0, created: Date.now() });
  });
});

export const PATCH = team(async request => {
  const { key, status, paid, fee, note, expected, tracking, courier, told } = await readBody(request);
  change(all => {
    const o = all.orders.find(o => o.key === key);
    if (!isKey(key) || !o) throw problem(404, "order", "No such order");
    if (typeof paid === "boolean") o.paid = paid;
    if (Number.isInteger(fee) && fee >= 0 && fee <= 9999) o.fee = fee;
    if (typeof note === "string") o.note = note.slice(0, 500);
    if (typeof tracking === "string") o.tracking = tracking.replace(/[^\w-]/g, "").slice(0, 40);
    // What the customer was texted last, so that the page can say when a new text is due
    if (typeof told === "string") o.told = told.slice(0, 80);
    if (courierOf(courier) && o.details.outside) {
      o.details.courier = courier;
      // Another courier needs other days
      if (o.expected) {
        o.expected = firstExpected(o.details, today());
        o.promised = o.expected.to;
      }
    }
    if (expected !== undefined) {
      if (![expected?.from, expected?.to].every(d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d))) || expected.from > expected.to)
        throw problem(400, "order", "The expected days are wrong");
      // The first day that the customer was told stays, so that a later one counts as a delay
      o.promised ||= o.expected?.to || o.details.day || expected.to;
      o.expected = { from: expected.from, to: expected.to };
    }
    if (!isStatus(status)) return;
    shop.use(all.settings);
    // Confirming a delivery sets when it should arrive. For a courier the days start
    // again on the day that the parcel leaves.
    if (status === "new") { delete o.expected; delete o.promised; delete o.told; }
    else if (o.details.way === "Delivery" && status !== "cancelled" && status !== "done") {
      if (!o.expected) {
        o.expected = firstExpected(o.details, today());
        o.promised = o.expected.to;
      }
      if (status === "ready" && o.details.outside && o.status !== "ready") {
        o.expected = expectBy(courierOf(o.details.courier) || mainCourier(), areaOf(o.details.province), today());
        o.promised = o.expected.to;
      }
    }
    // Confirming an order takes its jars off the stock, and cancelling it puts them back
    const take = !["new", "cancelled"].includes(status);
    if (take !== o.took) {
      const stock = { ...all.settings.stock };
      o.details.items.forEach(([id, n]) => { if (shop.stock[id] !== null) stock[id] = shop.stock[id] + (take ? -n : n); });
      if (all.settings.stock) all.settings.stock = stock;
    }
    Object.assign(o, { status, took: take, times: { ...o.times, [status]: Date.now() } });
  });
});
