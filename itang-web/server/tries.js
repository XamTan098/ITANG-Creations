// Slows down guessing. Each try counts until it turns out to be right, so sending many
// guesses at the same moment does not help either.
import { problem } from "./http.js";

const tries = new Map();
// Runs work, but only if who did not try too often: at most this many tries in so many minutes
export const guard = async (who, most, minutes, work) => {
  const now = Date.now();
  for (const [name, times] of tries) if (times.every(t => t < now - 3600000)) tries.delete(name);
  const mine = (tries.get(who) || []).filter(t => t > now - minutes * 60000);
  // A refused try does not count, so the wait does not get longer
  if (mine.length >= most) throw problem(429, "many", "Too many tries");
  tries.set(who, [...mine, now]);
  const result = await work();
  tries.set(who, tries.get(who).filter(t => t !== now));
  return result;
};
