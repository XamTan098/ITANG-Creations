// Puts the pages of a site and the shared files together in shop/public or admin/public,
// which is what visitors get. Vercel runs this for each site, and npm start runs it for both.
import { cpSync, mkdirSync, rmSync } from "node:fs";

for (const site of process.argv[2] ? [process.argv[2]] : ["shop", "admin"]) {
  const out = new URL(`./${site}/public/`, import.meta.url);
  const add = (from, to) => cpSync(new URL(from, import.meta.url), new URL(to, out), { recursive: true });
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  add(`./${site}/pages/`, "./");
  for (const file of ["products.js", "delivery.js", "common.js", "styles.css"]) add(`./shared/${file}`, file);
  if (site === "shop") add("./shared/images/", "images/");
  else for (const image of ["logo.png", "peanut-butter.webp", "tablea-discs.webp", "tablea-powder.webp", "bundles/"]) add(`./shared/images/${image}`, `images/${image}`);
}
