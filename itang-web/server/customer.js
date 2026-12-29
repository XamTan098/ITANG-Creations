// There are no customer accounts: the device keeps a long random code in a cookie that
// page code can't read, so only that device can change an order it placed.
import { randomBytes } from "node:crypto";
import { cookie } from "./http.js";

const NAME = "itang_customer";
export const newCode = () => randomBytes(32).toString("base64url");
export const codeOf = request => /^[\w-]{40,50}$/.test(cookie(request, NAME)) ? cookie(request, NAME) : "";
export const customerCookie = code => `${NAME}=${code}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`;
