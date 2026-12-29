import { SHOP_URL } from "./config.js";
import { load, readOnly } from "./storage.js";
import { priceOf, shop } from "../shared/common.js";

// What the admin page shows. Each change answers with this too, so the page is never behind.
export const everything = () => {
  const { orders, settings } = load();
  shop.use(settings);
  return {
    settings, readOnly, shopUrl: process.env.SHOP_URL || SHOP_URL,
    orders: orders.map(({ customer, created, details, ...o }) => ({
      // An order that was typed into the file by hand may leave out what can be worked out
      ...o, manual: !customer, details: { ...priceOf(details.items || []), ...details }, placed: details.placed || created || 0
    })).sort((a, b) => b.placed - a.placed)
  };
};
