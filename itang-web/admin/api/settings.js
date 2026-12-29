// Prices, stock, days, notice and account names, for the team only
import { everything } from "../../server/everything.js";
import { handle, json, problem, readBody } from "../../server/http.js";
import { needLogin } from "../../server/session.js";
import { change } from "../../server/storage.js";
import { CHOICES } from "../../shared/common.js";
import { PAYMENTS } from "../../shared/products.js";

const whole = (min, max) => v => Number.isInteger(v) && v >= min && v <= max;
const sizes = good => v => v && typeof v === "object" && Object.entries(v).every(([id, n]) => CHOICES.some(c => c.stock === id) && good(n));
const rules = {
  prices: sizes(whole(1, 99999)), stock: sizes(n => n === null || whole(-9999, 9999)(n)), off: whole(0, 99999),
  first: whole(0, 30), last: whole(0, 60), open: v => typeof v === "boolean", notice: v => typeof v === "string" && v.length <= 200,
  closed: v => Array.isArray(v) && v.length < 7 && v.every(whole(0, 6)),
  owners: v => v && typeof v === "object" && Object.entries(v).every(([name, owner]) => PAYMENTS.some(p => p.name === name) && typeof owner === "string" && owner.length <= 60)
};

export const PATCH = handle(async request => {
  needLogin(request);
  const wanted = await readBody(request);
  if (Object.entries(wanted).some(([name, value]) => !rules[name]?.(value))) throw problem(400, "settings", "A setting is wrong");
  change(all => {
    const next = { ...all.settings, ...wanted };
    ["prices", "stock", "owners"].forEach(name => { if (wanted[name]) next[name] = { ...all.settings[name], ...wanted[name] }; });
    if ((next.last ?? 14) < (next.first ?? 1)) throw problem(400, "settings", "The latest day is before the earliest");
    all.settings = next;
  });
  return json(everything());
});
