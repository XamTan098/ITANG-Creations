// The orders of one device. Only the device that placed an order can change it.
import { codeOf, customerCookie, newCode } from "../../server/customer.js";
import { handle, hash, json, problem, readBody } from "../../server/http.js";
import { checkOrder, isKey, isReference } from "../../server/order.js";
import { change, load, readOnly } from "../../server/storage.js";
import { shop } from "../../shared/common.js";

// Tells the page whether orders can be placed right now. If not, customers text them.
export const GET = handle(async () => {
  if (readOnly) throw problem(503, "readonly", "Orders can't be saved here");
  load();
  return json({});
});

// Place an order, or change one that the team did not confirm yet
export const POST = handle(async request => {
  const { key, order } = await readBody(request);
  if (!isKey(key)) throw problem(400, "order", "The order has no key");
  const code = codeOf(request) || newCode(), customer = hash(code);
  change(({ orders, settings }) => {
    const old = orders.find(o => o.key === key);
    if (old && old.customer !== customer) throw problem(409, "key", "This order belongs to someone else");
    if (old && old.status !== "new") throw problem(409, "started", "The team already works on this order");
    shop.use(settings);
    let details;
    try { details = checkOrder(order); } catch (error) {
      if (error.code === "changed") error.more = { settings };
      throw error;
    }
    // The fee is also kept outside the details, because the team can correct it
    if (old) Object.assign(old, { details: { ...details, changed: Date.now() }, fee: details.fee || 0 });
    else orders.push({ key, customer, details, fee: details.fee || 0, created: Date.now() });
  });
  return json({}, 200, { "set-cookie": customerCookie(code) });
});

// Someone who pays after placing the order sends the reference number by itself
export const PATCH = handle(async request => {
  const { key, reference } = await readBody(request);
  const customer = codeOf(request) && hash(codeOf(request));
  if (!customer || !isKey(key)) throw problem(404, "order", "No such order");
  change(({ orders }) => {
    const o = orders.find(o => o.key === key && o.customer === customer);
    if (!o) throw problem(404, "order", "No such order");
    if (typeof reference !== "string" || !isReference(o.details.pay, reference)) throw problem(400, "order", "The reference number is wrong");
    o.details.reference = reference;
  });
  return json({});
});
