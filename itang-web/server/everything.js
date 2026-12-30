import { SHOP_URL } from "./config.js";
import { query } from "./db.js";

// What the admin page shows. Each change answers with this too, so the page is never behind.
export const everything = async () => {
  const [settings, orders] = await Promise.all([
    query("select data from settings"),
    query(`select key, customer is null as manual, details, status, paid, fee, took, times, note, delivery, created
      from orders order by created desc limit 3000`)
  ]);
  return {
    settings: settings[0].data, shopUrl: process.env.SHOP_URL || SHOP_URL,
    orders: orders.map(({ created, delivery, ...o }) => ({ ...o, ...delivery, placed: o.details.placed || created.getTime() }))
  };
};
