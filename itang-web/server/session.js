// The login of the admin site: one password, written in config.js. A website host
// can also keep it out of the code, in a setting with the name ADMIN_PASSWORD.
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { ADMIN_PASSWORD } from "./config.js";
import { cookie, hash, problem } from "./http.js";

const NAME = "__Host-itang_admin", HOURS = 12;
const password = () => {
  const p = process.env.ADMIN_PASSWORD || ADMIN_PASSWORD;
  if (p.length < 8) throw problem(503, "setup", "The password is missing or shorter than 8 characters");
  return p;
};
// Made from the password, so a new password signs everyone out
let secret, from;
const sign = text => {
  if (from !== password()) { from = password(); secret = scryptSync(from, "itang-admin", 32); }
  return createHmac("sha256", secret).update(text).digest("base64url");
};
const same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

export const isPassword = text => same(String(text), password());
export const open = () => {
  const end = String(Date.now() + HOURS * 3600000);
  return `${NAME}=${end}.${sign(end)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HOURS * 3600}`;
};
export const close = () => `${NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
export const needLogin = request => {
  const [end, code] = cookie(request, NAME).split(".");
  if (!code || !same(code, sign(end)) || Number(end) < Date.now()) throw problem(401, "login", "Please sign in");
};
