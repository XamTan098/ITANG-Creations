// Slows down guessing. Each try counts until it turns out to be right, so sending many
// guesses at the same moment does not help either.
import { randomUUID } from "node:crypto";
import { query } from "./db.js";
import { problem } from "./http.js";

// Runs work, but only if none of the limits is reached: [who, how many tries, in how many minutes]
export const guard = async (limits, work) => {
  const id = randomUUID();
  await query("delete from tries where at < now() - interval '1 day'");
  await query("insert into tries (id, who) select $1, unnest($2::text[])", [id, limits.map(([who]) => who)]);
  for (const [who, most, minutes] of limits) {
    const [{ n }] = await query("select count(*)::int n from tries where who = $1 and at > now() - $2 * interval '1 minute'", [who, minutes]);
    // A refused try does not count, so the wait does not get longer
    if (n > most) { await query("delete from tries where id = $1", [id]); throw problem(429, "many", "Too many tries"); }
  }
  const result = await work();
  await query("delete from tries where id = $1", [id]);
  return result;
};
