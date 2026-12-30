// Checks an order on the server. A page can be changed by whoever opened it, so nothing
// that it sends is trusted: the prices and the total are worked out again here.
import { problem } from "./http.js";
import { CHOICES, priceOf, shop } from "../shared/common.js";
import { areaOf, courierFee, mainCourier } from "../shared/delivery.js";
import { DAYS, PAYMENTS } from "../shared/products.js";

const line = (value, length) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, length) : "";
// Butuan City is 8 hours ahead of UTC all year
export const today = (plus = 0) => new Date(Date.now() + (8 + plus * 24) * 3600000).toISOString().slice(0, 10);

export const isKey = key => typeof key === "string" && /^[\w-]{5,60}$/.test(key);
export const isReference = (pay, reference) => {
  const app = PAYMENTS.find(p => p.name === pay);
  return Boolean(app) && (app.digits ? /^\d{6,30}$/ : /^(?=.*\d)[a-z\d]{6,30}$/i).test(reference);
};

// Set the shop settings with shop.use() right before this, without waiting in between.
// The team may skip the rules about days and stock, because it knows better.
export const checkOrder = (o, team) => {
  const wrong = message => { throw problem(400, "order", message); };
  if (!o || typeof o !== "object") wrong("There is no order");
  const items = CHOICES.map(({ stock }) => [stock, (Array.isArray(o.items) ? o.items : [])
    .reduce((sum, i) => sum + (Array.isArray(i) && i[0] === stock && Number.isInteger(i[1]) && i[1] > 0 ? i[1] : 0), 0)]).filter(([, n]) => n);
  if (!items.length) wrong("Add at least one jar");
  if (items.some(([, n]) => n > 99)) wrong("Too many jars of one size");
  const { lines, total, jars, weight } = priceOf(items);

  const order = {
    number: /^IT-\d{4}-\d{4}$/.test(o.number) ? o.number : wrong("The order number is wrong"),
    name: line(o.name, 60), mobile: line(o.mobile, 20), way: o.way,
    // Only pick-ups have a day that the customer chose
    day: o.way === "Pick-up" ? line(o.day, 10) : "",
    outside: o.way === "Delivery" && o.outside === true, address: o.way === "Delivery" ? line(o.address, 250) : "",
    pay: o.pay, reference: line(o.reference, 30).replace(/\s/g, ""), notes: line(o.notes, 200),
    items, lines, total, jars
  };
  if (order.outside) {
    const area = areaOf(o.province);
    if (!area) wrong("Choose the province");
    Object.assign(order, { province: o.province, courier: mainCourier().name, weight, fee: courierFee(weight, area) });
  }
  if (!order.name) wrong("The name is missing");
  if (!/^(09|\+?639)\d{9}$/.test(order.mobile.replace(/[\s()-]/g, ""))) wrong("The mobile number is wrong");
  if (!["Delivery", "Pick-up"].includes(order.way)) wrong("Choose delivery or pick-up");
  if (order.way === "Delivery" && order.address.length < 5) wrong("The address is missing");
  if (![...PAYMENTS.map(p => p.name), "Cash"].includes(order.pay)) wrong("Choose how to pay");
  if (order.way === "Pick-up" && (!/^\d{4}-\d\d-\d\d$/.test(order.day) || isNaN(new Date(order.day)))) wrong("The day is wrong");
  if (team) return order;

  if (order.pay === "Cash" && order.outside) wrong("Cash is only for orders within Butuan City");
  if (order.reference && !isReference(order.pay, order.reference)) wrong("The reference number is wrong");
  if (!shop.open) throw problem(409, "changed", "The shop is closed");
  if (order.way === "Pick-up" && (order.day < today(DAYS.first) || order.day > today(DAYS.last) || DAYS.closed.includes(new Date(order.day).getUTCDay())))
    throw problem(409, "changed", "That day is not open");
  if (items.some(([id, n]) => n > shop.left(id))) throw problem(409, "changed", "Not enough jars");
  if (o.total !== total) throw problem(409, "changed", "The prices changed");
  if ((o.fee || 0) !== (order.fee || 0)) throw problem(409, "changed", "The delivery fee changed");
  return order;
};
