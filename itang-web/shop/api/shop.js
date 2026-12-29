// The prices, stock, days and notice that the team set
import { handle, json } from "../../server/http.js";
import { load } from "../../server/storage.js";

export const GET = handle(async () =>
  // Many visitors share one answer for ten seconds
  json(load().settings, 200, { "cache-control": "public, max-age=0, s-maxage=10, stale-while-revalidate=30" }));
