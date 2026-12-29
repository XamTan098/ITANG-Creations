// Small helpers for the requests of both sites
import { createHash } from "node:crypto";

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

export const problem = (status, code, message, more = {}) => Object.assign(new Error(message), { status, code, more });

export const hash = text => createHash("sha256").update(text).digest("hex");
// Who sends a request, only to slow down someone who sends too many
export const senderOf = request => hash((request.headers.get("x-forwarded-for") || "local").split(",")[0].trim()).slice(0, 24);

export const cookie = (request, name) =>
  (request.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith(name + "="))?.slice(name.length + 1) || "";

export const handle = work => async request => {
  try {
    if (request.method !== "GET") {
      // Another website may not send anything in the name of a visitor
      const origin = request.headers.get("origin");
      if (!origin || new URL(origin).host !== request.headers.get("host")) throw problem(403, "origin", "Not allowed");
      if (!(request.headers.get("content-type") || "").startsWith("application/json")) throw problem(415, "type", "Send JSON");
    }
    return await work(request);
  } catch (error) {
    if (!error.status || error.status >= 500) console.error(error.message);
    return error.code && error.status ? json({ code: error.code, message: error.message, ...error.more }, error.status)
      : json({ code: "unavailable", message: "The shop can't be reached right now" }, 503);
  }
};

export const readBody = async request => {
  const text = await request.text();
  if (text.length > 20000) throw problem(413, "size", "Too long");
  try {
    const body = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  throw problem(400, "body", "Not readable");
};
