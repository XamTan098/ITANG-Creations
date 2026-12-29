// Talks to the server of the shop: the settings that the team made, and the orders that
// this device placed. The server checks everything again, see server/order.js.
import { shop } from "./common.js";

export const store = (() => {
  const call = async (method, path, body) => {
    const response = await fetch(path, {
      method, signal: AbortSignal.timeout?.(20000),
      ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    });
    const answer = await response.json();
    if (!response.ok) throw answer;
    return answer;
  };

  // The last known settings show at once, so prices do not jump when the page opens
  const use = settings => {
    shop.use(settings);
    try { localStorage.setItem("itang-shop", JSON.stringify(settings)); } catch {}
  };
  try { shop.use(JSON.parse(localStorage.getItem("itang-shop")) || {}); } catch {}
  call("GET", "/api/shop").then(use, () => {});

  // Whether the server answers. If not, the page offers to text the order instead.
  const ready = call("GET", "/api/orders").then(() => ({ canOrder: true }), () => ({ canOrder: false }));

  const send = async (method, body) => {
    try { await call(method, "/api/orders", body); }
    catch (error) {
      if (error.settings) use(error.settings);
      throw error;
    }
  };
  return {
    ready,
    placeOrder: (key, order) => send("POST", { key, order }),
    sendReference: (key, reference) => send("PATCH", { key, reference })
  };
})();
