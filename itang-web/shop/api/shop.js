// The prices, stock, days and notice that the team set
import { query } from "../../server/db.js";
import { handle, json } from "../../server/http.js";

export const GET = handle(async () => {
  const [{ data }] = await query("select data from settings");
  // Many visitors share one answer for ten seconds, so a busy day stays cheap
  return json(data, 200, { "cache-control": "public, max-age=0, s-maxage=10, stale-while-revalidate=30" });
});
