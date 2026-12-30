// The orders of one device. Only the device that placed an order can change it.
import { codeOf, customerCookie, newCode } from "../../server/customer.js";
import { query, together } from "../../server/db.js";
import { handle, hash, json, problem, readBody, senderOf } from "../../server/http.js";
import { checkOrder, isKey, isReference } from "../../server/order.js";
import { shop } from "../../shared/common.js";

// Tells the page that orders can be placed right now
export const GET = handle(async () => {
  await query("select 1");
  return json({});
});

// Place an order, or change one that the team did not confirm yet
export const POST = handle(async request => {
  const { key, order } = await readBody(request);
  if (!isKey(key)) throw problem(400, "order", "The order has no key");
  const code = codeOf(request) || newCode();
  const customer = hash(code), sender = senderOf(request);
  await together(async db => {
    const [settings] = (await db.query("select data from settings for share")).rows;
    const [old] = (await db.query("select customer, status, details from orders where key = $1 for update", [key])).rows;
    if (old && old.customer !== customer) throw problem(409, "key", "This order belongs to someone else");
    if (old && old.status !== "new") throw problem(409, "started", "The team already works on this order");
    if (!old) {
      const [{ n }] = (await db.query("select count(*)::int n from orders where sender = $1 and created > now() - interval '1 hour'", [sender])).rows;
      if (n >= 20) throw problem(429, "many", "Too many orders from one place");
    }
    shop.use(settings.data);
    let clean;
    try { clean = checkOrder(order); } catch (error) {
      if (error.code === "changed") error.more = { settings: settings.data };
      throw error;
    }
    if (old) clean.changed = Date.now();
    // The fee is also kept outside the details, because the team can correct it
    await db.query(`insert into orders (key, customer, details, fee, sender) values ($1, $2, $3, $4, $5)
      on conflict (key) do update set details = excluded.details, fee = excluded.fee`, [key, customer, clean, clean.fee || 0, sender]);
  });
  return json({}, 200, { "set-cookie": customerCookie(code) });
});

// Someone who pays after placing the order sends the reference number by itself
export const PATCH = handle(async request => {
  const { key, reference } = await readBody(request);
  const customer = codeOf(request) && hash(codeOf(request));
  if (!customer || !isKey(key)) throw problem(404, "order", "No such order");
  await together(async db => {
    const [o] = (await db.query("select details from orders where key = $1 and customer = $2 for update", [key, customer])).rows;
    if (!o) throw problem(404, "order", "No such order");
    if (typeof reference !== "string" || !isReference(o.details.pay, reference)) throw problem(400, "order", "The reference number is wrong");
    await db.query("update orders set details = details || $2 where key = $1", [key, { reference }]);
  });
  return json({});
});
