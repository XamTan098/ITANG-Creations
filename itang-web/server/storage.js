// Keeps the orders and the settings of the shop in two text files, without a database:
//
//   saved/orders.txt     every order, the newest at the end
//   saved/settings.txt   prices, stock, courier fees, days and notice, empty until the team changes them
//
// They can also be changed by hand. The sites read them again for every request.
// To use a database one day, only this file has to change: load() gives both, and
// change() lets some work edit them and then saves the result.
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { problem } from "./http.js";

// Vercel can't keep files that change, so the sites only read them there
export const readOnly = Boolean(process.env.VERCEL);

const ORDERS = new URL("../saved/orders.txt", import.meta.url), SETTINGS = new URL("../saved/settings.txt", import.meta.url);

const read = (file, name, empty) => {
  let text;
  try { text = file().replace(/^\uFEFF/, "").trim(); } catch (error) { if (error.code === "ENOENT") return empty; throw error; }
  if (!text) return empty;
  let value;
  try { value = JSON.parse(text); } catch (error) { throw new Error(`${name} has a typing mistake: ${error.message}`); }
  if (Array.isArray(value) !== Array.isArray(empty) || !value || typeof value !== "object") throw new Error(`${name} has a typing mistake at the start or the end`);
  return value;
};
// An order that was typed by hand may leave out what is still the same for every new order
const full = o => ({ key: String(o.details?.number || ""), customer: "", details: {}, status: "new", paid: false, fee: Number(o.details?.fee) || 0, took: false, times: {}, note: "", ...o });

export const load = () => ({
  orders: read(() => readFileSync(new URL("../saved/orders.txt", import.meta.url), "utf8"), "saved/orders.txt", []).map(full),
  settings: read(() => readFileSync(new URL("../saved/settings.txt", import.meta.url), "utf8"), "saved/settings.txt", {})
});

// The new file takes the place of the old one in one step, so a crash never leaves half a file
const write = (file, value) => {
  const text = JSON.stringify(value, null, 2) + "\n", next = new URL(file.href + ".new");
  writeFileSync(next, text);
  try { renameSync(next, file); } catch { writeFileSync(file, text); }
};

// Runs work on { orders, settings } and saves what it changed, or nothing if it fails.
// Work may not wait for anything, so two changes never mix.
export const change = work => {
  if (readOnly) throw problem(503, "readonly", "This site only shows what is saved in the code");
  const all = load(), before = JSON.stringify(all.orders), was = JSON.stringify(all.settings);
  const result = work(all);
  if (JSON.stringify(all.orders) !== before) write(ORDERS, all.orders.map(full));
  if (JSON.stringify(all.settings) !== was) write(SETTINGS, all.settings);
  return result;
};
