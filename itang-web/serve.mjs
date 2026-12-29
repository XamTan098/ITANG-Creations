// Serves the shop or the admin site on this computer the way Vercel does. start.mjs uses this.
import { createServer as http } from "node:http";
import { createServer as https } from "node:https";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };

// tls is { cert, key }, only to test browsers that need https to keep the sign-in cookie
export const serve = (site, port, tls) => new Promise((done, failed) => {
  const root = fileURLToPath(new URL(`./${site}/`, import.meta.url));
  const headers = Object.fromEntries(JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")).headers[0].headers.map(h => [h.key, h.value]));

  const answer = async (req, res) => {
    // normalize takes out any "..", so only files of the site can be read
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replaceAll("\\", "/");
    if (path.startsWith("/api/")) {
      const file = join(root, path + ".js");
      const work = existsSync(file) && (await import(pathToFileURL(file)))[req.method];
      if (!work) return res.writeHead(404).end();
      const parts = [];
      for await (const part of req) parts.push(part);
      const reply = await work(new Request(`${tls ? "https" : "http"}://${req.headers.host}${req.url}`,
        { method: req.method, headers: req.headers, body: parts.length ? Buffer.concat(parts) : undefined }));
      return res.writeHead(reply.status, { ...headers, ...Object.fromEntries(reply.headers) }).end(Buffer.from(await reply.arrayBuffer()));
    }
    const file = join(root, "public", path === "/" ? "index.html" : path);
    const type = TYPES[extname(file)];
    if (!type || !existsSync(file)) return res.writeHead(404).end("Not found");
    res.writeHead(200, { ...headers, "content-type": type }).end(readFileSync(file));
  };
  const run = (req, res) => answer(req, res).catch(error => { console.error(error); res.writeHead(500).end(); });
  (tls ? https(tls, run) : http(run)).once("error", failed).listen(port, "localhost", done);
});
